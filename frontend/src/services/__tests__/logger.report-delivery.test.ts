import {
    afterAll,
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";
import { createElement } from "react";
import { act, render, screen, waitFor } from "@tests/helpers/test-renderer";
import {
    Toaster,
    toaster,
    priorityToaster,
} from "@/components/core/chakra/toaster";
import { http, HttpResponse } from "msw/http";
import { server } from "@tests/mocks/server";
import { gate } from "@tests/helpers/web-locks";
import { apiBaseUrl } from "@/config/baseUrls";
import appLogger, { Logger, LogLevel } from "@/services/logger";
import {
    clearTokens,
    legacyReport,
    messageOf,
    reportingLogger,
    succeeded,
} from "./logger-test-fixtures";

describe("browser report delivery and replay", () => {
    afterAll(() => {
        document.cookie = "csrftoken=; Max-Age=0; Path=/";
    });

    beforeEach(() => {
        clearTokens();
        document.cookie = "csrftoken=synthetic-csrf; Path=/";
    });
    afterEach(clearTokens);

    it("delivers one report when the CSRF endpoint is unavailable", async () => {
        document.cookie = "csrftoken=; Max-Age=0; Path=/";
        let csrfReads = 0;
        const messages: unknown[] = [];
        server.use(
            http.get(`${apiBaseUrl}/csrf/`, () => {
                csrfReads++;
                if (csrfReads === 1) {
                    return HttpResponse.json({}, { status: 503 });
                }

                // allow a second read to finish so a recursive report is observable and bounded
                document.cookie = "csrftoken=synthetic-csrf; Path=/";
                return HttpResponse.json({});
            }),
            http.post(`${apiBaseUrl}/logs/`, async ({ request }) => {
                const message = messageOf(await request.json());
                messages.push(message);
                return message === "Primary incident"
                    ? succeeded()
                    : HttpResponse.json({}, { status: 503 });
            }),
        );

        appLogger.updateConfig({ enableBackendReporting: true });
        try {
            const delivered =
                await appLogger.reportCriticalError("Primary incident");
            if (csrfReads > 0) {
                await waitFor(() =>
                    expect(messages).toContain(
                        "Failed to initialize CSRF token:",
                    ),
                );
            }
            expect({ delivered, csrfReads, messages }).toEqual({
                delivered: true,
                csrfReads: 0,
                messages: ["Primary incident"],
            });
        } finally {
            appLogger.updateConfig({ enableBackendReporting: false });
        }
    });

    it("keeps a failed log delivery quiet", async () => {
        const clearNotices = () => {
            toaster.remove();
            priorityToaster.remove();
        };
        act(clearNotices);
        render(createElement(Toaster));
        const messages: unknown[] = [];
        server.use(
            http.post(`${apiBaseUrl}/logs/`, async ({ request }) => {
                messages.push(messageOf(await request.json()));
                return HttpResponse.json({}, { status: 503 });
            }),
        );
        try {
            await act(async () => {
                await expect(
                    reportingLogger().reportCriticalError("Quiet failure"),
                ).resolves.toBe(false);
            });

            expect(messages).toEqual(["Quiet failure"]);
            expect(
                screen.queryByText("Something went wrong."),
            ).not.toBeInTheDocument();
        } finally {
            act(clearNotices);
        }
    });

    it("removes only acknowledged reports when replay partly fails", async () => {
        localStorage.setItem(
            "cinexplorer_critical_logs",
            JSON.stringify([
                legacyReport("First stored"),
                legacyReport("Second stored"),
            ]),
        );
        const received: unknown[] = [];
        server.use(
            http.post(`${apiBaseUrl}/logs/`, async ({ request }) => {
                const payload: unknown = await request.json();
                received.push(payload);
                return messageOf(payload) === "Second stored"
                    ? HttpResponse.json(
                          {
                              success: false,
                              error: "Failed to process log entry",
                          },
                          { status: 500 },
                      )
                    : succeeded();
            }),
        );
        const logger = reportingLogger();

        logger.error("Service recovered");

        await waitFor(() =>
            expect(logger.getCriticalLogsFromStorage()).toEqual([
                expect.objectContaining({ message: "Second stored" }),
            ]),
        );
        await waitFor(() =>
            expect(received.map(messageOf)).toEqual([
                "Service recovered",
                "First stored",
                "Second stored",
            ]),
        );
        expect(logger.getCriticalLogsFromStorage()).toHaveLength(1);
        expect(logger.getFailedReports()).toHaveLength(0);
    });

    it("preserves a new failure during replay and shares concurrent recovery triggers", async () => {
        localStorage.setItem(
            "cinexplorer_critical_logs",
            JSON.stringify([legacyReport("Older stored")]),
        );
        let release = () => {};
        const held = new Promise<void>((resolve) => {
            release = resolve;
        });
        const received: unknown[] = [];
        server.use(
            http.post(`${apiBaseUrl}/logs/`, async ({ request }) => {
                const payload: unknown = await request.json();
                received.push(payload);
                if (messageOf(payload) === "Older stored") await held;
                return messageOf(payload) === "New failure"
                    ? HttpResponse.error()
                    : succeeded();
            }),
        );
        const logger = reportingLogger();
        try {
            logger.error("First recovery trigger");
            await waitFor(() =>
                expect(received.map(messageOf)).toContain("Older stored"),
            );
            logger.critical("New failure");
            await waitFor(() =>
                expect(logger.getCriticalLogsFromStorage()).toHaveLength(2),
            );
            logger.error("Second recovery trigger");
            await waitFor(() =>
                expect(received.map(messageOf)).toContain(
                    "Second recovery trigger",
                ),
            );
            release();
            await waitFor(() =>
                expect(logger.getCriticalLogsFromStorage()).toEqual([
                    expect.objectContaining({ message: "New failure" }),
                ]),
            );
            expect(
                received
                    .map(messageOf)
                    .filter((message) => message === "Older stored"),
            ).toHaveLength(1);
        } finally {
            release();
        }
    });

    it("sends manual critical reports once and returns their actual outcome", async () => {
        const received: unknown[] = [];
        let available = true;
        server.use(
            http.post(`${apiBaseUrl}/logs/`, async ({ request }) => {
                const payload: unknown = await request.json();
                received.push(payload);
                return available ? succeeded() : HttpResponse.error();
            }),
        );
        const logger = reportingLogger();

        await expect(
            logger.reportCriticalError("Manual success"),
        ).resolves.toBe(true);
        available = false;
        await expect(
            logger.reportCriticalError("Manual failure"),
        ).resolves.toBe(false);

        expect(received.map(messageOf)).toEqual([
            "Manual success",
            "Manual failure",
        ]);
        expect(logger.getCriticalLogsFromStorage()).toEqual([
            expect.objectContaining({ message: "Manual failure" }),
        ]);
    });

    it("keeps failed explicit retries and reports the failed outcome", async () => {
        server.use(
            http.post(`${apiBaseUrl}/logs/`, () => HttpResponse.error()),
        );
        const logger = reportingLogger();
        logger.critical("Still offline");
        await waitFor(() => expect(logger.getFailedReports()).toHaveLength(1));

        await expect(logger.retryFailedReports()).resolves.toEqual({
            success: 0,
            failed: 1,
        });

        expect(logger.getFailedReports()).toHaveLength(1);
        expect(logger.getCriticalLogsFromStorage()).toHaveLength(1);
    });

    it("continues local logging when persistent storage cannot be read", () => {
        const existing = JSON.stringify([legacyReport("Unread report")]);
        localStorage.setItem("cinexplorer_critical_logs", existing);
        const original = Storage.prototype.getItem;
        const unavailable = vi
            .spyOn(Storage.prototype, "getItem")
            .mockImplementation(function (this: Storage, key: string) {
                if (key === "cinexplorer_critical_logs")
                    throw new DOMException(
                        "Storage unavailable",
                        "SecurityError",
                    );
                return original.call(this, key);
            });
        try {
            const logger = new Logger({
                enableConsole: false,
                enableBackendReporting: false,
            });
            logger.warn("Local logging still works");
            expect(logger.getLogs()).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        message: "Local logging still works",
                    }),
                ]),
            );
            expect(logger.getCriticalLogsFromStorage()).toEqual([]);
        } finally {
            unavailable.mockRestore();
        }
        expect(localStorage.getItem("cinexplorer_critical_logs")).toBe(
            existing,
        );
    });

    it("keeps local and in-memory failure evidence when persistent storage is full", async () => {
        const original = Storage.prototype.setItem;
        const full = vi
            .spyOn(Storage.prototype, "setItem")
            .mockImplementation(function (
                this: Storage,
                key: string,
                value: string,
            ) {
                if (key === "cinexplorer_critical_logs")
                    throw new DOMException(
                        "Storage full",
                        "QuotaExceededError",
                    );
                original.call(this, key, value);
            });
        server.use(
            http.post(`${apiBaseUrl}/logs/`, () => HttpResponse.error()),
        );
        try {
            const logger = reportingLogger();
            await expect(
                logger.reportCriticalError("Quota incident"),
            ).resolves.toBe(false);
            expect(logger.getLogs()).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        message: "Quota incident",
                        level: LogLevel.CRITICAL,
                    }),
                ]),
            );
            expect(logger.getFailedReports()).toHaveLength(1);
            expect(
                localStorage.getItem("cinexplorer_critical_logs"),
            ).toBeNull();
        } finally {
            full.mockRestore();
        }
    });

    it("preserves queued reports when acknowledgment cannot read storage", async () => {
        localStorage.setItem(
            "cinexplorer_critical_logs",
            JSON.stringify([
                legacyReport("Acknowledged older"),
                legacyReport("Unacknowledged later"),
            ]),
        );
        let release = () => {};
        const held = new Promise<void>((resolve) => {
            release = resolve;
        });
        const received: unknown[] = [];
        server.use(
            http.post(`${apiBaseUrl}/logs/`, async ({ request }) => {
                const payload: unknown = await request.json();
                received.push(payload);
                if (messageOf(payload) === "Acknowledged older") await held;
                return messageOf(payload) === "Unacknowledged later"
                    ? HttpResponse.error()
                    : succeeded();
            }),
        );
        const logger = reportingLogger();
        const pending = logger.reportCriticalError("Successful current");
        await waitFor(() =>
            expect(received.map(messageOf)).toContain("Acknowledged older"),
        );
        const existing = localStorage.getItem("cinexplorer_critical_logs");
        const original = Storage.prototype.getItem;
        const unavailable = vi
            .spyOn(Storage.prototype, "getItem")
            .mockImplementation(function (this: Storage, key: string) {
                if (key === "cinexplorer_critical_logs")
                    throw new DOMException(
                        "Storage unavailable",
                        "SecurityError",
                    );
                return original.call(this, key);
            });
        try {
            release();
            await expect(pending).resolves.toBe(true);
        } finally {
            release();
            unavailable.mockRestore();
        }
        expect(localStorage.getItem("cinexplorer_critical_logs")).toBe(
            existing,
        );
        expect(logger.getCriticalLogsFromStorage()).toEqual([
            expect.objectContaining({ message: "Acknowledged older" }),
            expect.objectContaining({ message: "Unacknowledged later" }),
        ]);
    });

    it("aborts a stalled log delivery and keeps the report for recovery", async () => {
        const messages: unknown[] = [];
        const started = gate();
        const held = gate();
        let signal: AbortSignal | undefined;
        server.use(
            http.post(`${apiBaseUrl}/logs/`, async ({ request }) => {
                const message = messageOf(await request.json());
                messages.push(message);
                if (message === "Stalled incident") {
                    signal = request.signal;
                    started.release();
                    await held.wait;
                }
                return succeeded();
            }),
        );
        const logger = reportingLogger();
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

        try {
            await expect(
                logger.reportCriticalError("Healthy deadline"),
            ).resolves.toBe(true);
            const pending = logger.reportCriticalError("Stalled incident");
            await started.wait;
            await vi.advanceTimersByTimeAsync(5000);
            await expect(pending).resolves.toBe(false);

            expect(signal?.aborted).toBe(true);
            expect(logger.getCriticalLogsFromStorage()).toEqual([
                expect.objectContaining({ message: "Stalled incident" }),
            ]);
            expect(messages).toEqual(["Healthy deadline", "Stalled incident"]);
        } finally {
            held.release();
            vi.useRealTimers();
        }
    });
});
