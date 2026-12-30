/**
 * frontend logging service for CineXplorer.
 *
 * provides centralized logging with configurable levels and environment-based behavior.
 * integrates with existing API client for backend error reporting.
 *
 * environment-based configuration:
 *
 * development:
 *   - log level: DEBUG (all messages)
 *   - console: enabled with detailed formatting and styling
 *   - storage: 1000 entries maximum
 *   - backend reporting: ERROR+ levels
 *   - styling: full color coding and timestamps
 *
 * production:
 *   - log level: ERROR (errors and critical messages)
 *   - console: disabled for security
 *   - storage: 50 entries maximum  
 *   - backend reporting: ERROR+ levels
 *   - styling: simple formatting when console enabled
 *
 * test:
 *   - log level: WARN (reduce noise in tests)
 *   - console: enabled for debugging tests
 *   - storage: 100 entries maximum
 *   - backend reporting: disabled
 *   - styling: minimal formatting
 *
 * staging:
 *   - log level: ERROR (errors and critical messages)
 *   - console: enabled for debugging
 *   - storage: 50 entries maximum
 *   - backend reporting: ERROR+ levels
 *   - styling: simplified formatting.
 */
import { apiBaseUrl, siteOrigin } from "@/config/baseUrls";
import { getAuthTokens } from "@/utilities/tokenUtils";
import apiClient from "./apiClient";

export enum LogLevel {
    DEBUG = 0,
    INFO = 1,
    WARN = 2,
    ERROR = 3,
    CRITICAL = 4,
}

export interface LogEntry {
    level: LogLevel;
    message: string;
    timestamp: Date;
    data?: unknown;
    correlation_id?: string;
    user_agent: string;
    url: string;
    user_id?: string | number;
    session_id: string;
}

export interface LoggerConfig {
    level: LogLevel;
    enableConsole: boolean;
    enableStorage: boolean;
    maxStorageEntries: number;
    enableBackendReporting: boolean;
    backendReportingThreshold: LogLevel;
}

type StoredCriticalReport = Omit<
    LogEntry,
    "timestamp" | "user_id" | "level"
> & {
    id: string;
    level: LogLevel.CRITICAL;
    timestamp: string;
};

type ReportFields = Omit<StoredCriticalReport, "id" | "level" | "timestamp">;

const isRecord = (value: unknown): value is Record<string, unknown> =>
    value !== null && typeof value === "object" && !Array.isArray(value);

const REQUEST_CONTENT_FIELDS = new Set([
    "config",
    "request",
    "headers",
    "body",
    "requestdata",
]);

const REPORT_URL_FIELDS = new Set([
    "url",
    "href",
    "previous",
    "referer",
    "referrer",
    "action",
    "endpoint",
]);

// these caps leave room under the API's 50 KiB limit after JSON escaping
// and UTF-8 encoding, including both copies of the browser's user agent
const REPORT_LIMITS = {
    data: 10000,
    message: 1000,
    url: 1000,
    userAgent: 256,
    id: 128,
    browserField: 64,
};

const REPORT_TRUNCATION_MARKER = "…[truncated]";

function clipReportText(text: string, limit: number): string {
    if (text.length <= limit) return text;

    // keep the UTF-16 budget without splitting a surrogate pair
    const last = text.charCodeAt(limit - 1);
    const next = text.charCodeAt(limit);
    const splitsPair =
        last >= 0xd800 && last <= 0xdbff && next >= 0xdc00 && next <= 0xdfff;
    return text.slice(0, splitsPair ? limit - 1 : limit);
}

// these excerpts fit the report limit even when each character needs escaping
const REPORT_EXCERPT_LENGTHS = {
    name: 80,
    code: 80,
    errorId: 80,
    message: 80,
    status: 80,
    stack: 600,
    componentStack: 600,
};

interface FailedReport {
    id: string;
    entry: LogEntry;
    error: string;
    timestamp: Date;
    retryCount: number;
}

interface UserInteraction {
    type:
        | "click"
        | "navigation"
        | "form_submit"
        | "input_change"
        | "scroll"
        | "resize"
        | "focus"
        | "blur"
        | "key_press"
        | "custom";
    timestamp: Date;
    target?: string; // element selector or description
    data?: Record<string, unknown>; // additional context
    url: string;
    session_id: string;
}

class Logger {
    private config: LoggerConfig;
    private sessionId: string;
    private logStorage: LogEntry[] = [];
    private failedReports: FailedReport[] = [];
    private recoveryPromise?: Promise<void>;
    private userInteractions: UserInteraction[] = [];
    private readonly maxInteractions = 50; // keep last 50 interactions
    private interactionTrackingEnabled = false;
    private interactionListeners: (() => void)[] = [];

    constructor(config?: Partial<LoggerConfig>) {
        // generate unique session ID for this browser session
        this.sessionId = this.generateSessionId();

        // enhanced environment detection
        const environment = this.detectEnvironment();
        const isDevelopment = environment === "development";
        const isProduction = environment === "production";
        const isTest = environment === "test";

        // environment-specific default configurations
        this.config = {
            // development: verbose logging for debugging
            level: isDevelopment
                ? LogLevel.DEBUG
                : isTest
                  ? LogLevel.WARN
                  : LogLevel.ERROR,
            enableConsole: !isProduction, // console disabled in production
            enableStorage: true, // always enable storage for debugging
            maxStorageEntries: isDevelopment ? 1000 : isTest ? 100 : 50,
            enableBackendReporting: !isTest, // disable backend reporting in tests
            backendReportingThreshold: isDevelopment
                ? LogLevel.ERROR
                : LogLevel.WARN,
            ...config, // allow override of defaults
        };

        // interaction tracking disabled by default (too verbose for console).
        // can be manually enabled via logger.enableInteractionTracking() if needed.
        // if (environment === 'development') {
        //  this.enableInteractionTracking();
        // }

        // remove legacy sensitive metadata before reports remain in browser storage
        this.readStoredCriticalReports();

        // initialize logger with environment context
        this.info("Frontend Logger initialized", {
            environment,
            viteMode: import.meta.env.MODE,
            sessionId: this.sessionId,
            config: this.config,
            interactionTrackingEnabled: this.interactionTrackingEnabled,
            userAgent: navigator.userAgent,
            timestamp: new Date().toISOString(),
        });
    }

    /**
     * log debug information (development only)
     */
    debug(message: string, data?: unknown): void {
        this.log(LogLevel.DEBUG, message, data);
    }

    /**
     * log general information
     */
    info(message: string, data?: unknown): void {
        this.log(LogLevel.INFO, message, data);
    }

    /**
     * log warning messages
     */
    warn(message: string, data?: unknown): void {
        this.log(LogLevel.WARN, message, data);
    }

    /**
     * log error messages
     */
    error(message: string, data?: unknown): void {
        this.log(LogLevel.ERROR, message, data);
    }

    /**
     * log critical errors that require immediate attention
     */
    critical(message: string, data?: unknown): void {
        this.log(LogLevel.CRITICAL, message, data);
    }

    /**
     * log JavaScript errors with enhanced context
     */
    logError(error: Error, context?: string, additionalData?: unknown): void {
        const errorData = {
            name: error.name,
            message: error.message,
            stack: error.stack,
            context,
            additionalData,
            // include recent user interactions for debugging context
            ...(this.interactionTrackingEnabled && {
                recentInteractions: this.getRecentInteractions(3),
            }),
        };

        this.error(
            `JavaScript Error: ${context ? `[${context}] ` : ""}${error.message}`,
            errorData,
        );
    }

    /**
     * log API errors with request/response context
     */
    logApiError(
        endpoint: string,
        method: string,
        status?: number,
        error?: unknown,
        requestData?: unknown,
    ): void {
        const reportEndpoint = this.sanitizeReportUrl(endpoint);
        const httpMethod = method.toUpperCase();
        const apiErrorData = {
            endpoint: reportEndpoint,
            method: httpMethod,
            status,
            error,
            requestData,
            timestamp: new Date().toISOString(),
        };

        this.error(
            `API Error: ${httpMethod} ${reportEndpoint}${status ? ` (${status})` : ""}`,
            apiErrorData,
        );
    }

    /**
     * set correlation ID for request tracking (integrates with backend correlation)
     */
    setCorrelationId(correlation_id: string): void {
        // store correlation ID for subsequent logs in this context
        this.logStorage.forEach((entry) => {
            if (!entry.correlation_id) {
                entry.correlation_id = correlation_id;
            }
        });
    }

    /**
     * core logging method
     */
    private log(
        level: LogLevel,
        message: string,
        data?: unknown,
        sendToBackend = true,
    ): void {
        // check if this log level should be processed
        if (level < this.config.level) {
            return;
        }

        // create log entry
        const logEntry: LogEntry = {
            level,
            message,
            timestamp: new Date(),
            data,
            user_agent:
                typeof navigator !== "undefined"
                    ? navigator.userAgent
                    : "test-environment",
            url:
                typeof window !== "undefined"
                    ? window.location.href
                    : "test-environment",
            user_id: this.getCurrentUserId(),
            session_id: this.sessionId,
        };

        // console logging
        if (this.config.enableConsole) {
            this.logToConsole(logEntry);
        }

        // storage logging
        if (this.config.enableStorage) {
            this.logToStorage(logEntry);
        }

        // file logging for development (AI debugging)
        if (this.detectEnvironment() === "development") {
            this.logToFile(logEntry);
        }

        // backend reporting for critical errors
        if (
            sendToBackend &&
            this.config.enableBackendReporting &&
            level >= this.config.backendReportingThreshold
        ) {
            void this.reportToBackend(logEntry);
        }
    }

    /**
     * log to browser console with appropriate styling and environment-specific formatting
     */
    private logToConsole(entry: LogEntry): void {
        const environment = this.detectEnvironment();
        const isDevelopment = environment === "development";

        // different formatting for development vs other environments
        if (isDevelopment) {
            // detailed formatting for development
            const timestamp = entry.timestamp.toISOString();
            const prefix = `[${timestamp}] [${LogLevel[entry.level]}] [CineXplorer]`;

            switch (entry.level) {
                case LogLevel.DEBUG:
                    console.debug(
                        `%c${prefix}%c ${entry.message}`,
                        "color: #888; font-size: 11px",
                        "color: inherit",
                        entry.data,
                    );
                    break;
                case LogLevel.INFO:
                    console.info(
                        `%c${prefix}%c ${entry.message}`,
                        "color: #0066cc; font-weight: bold",
                        "color: inherit",
                        entry.data,
                    );
                    break;
                case LogLevel.WARN:
                    console.warn(
                        `%c${prefix}%c ${entry.message}`,
                        "color: #ff8800; font-weight: bold",
                        "color: inherit",
                        entry.data,
                    );
                    break;
                case LogLevel.ERROR:
                    console.error(
                        `%c${prefix}%c ${entry.message}`,
                        "color: #cc0000; font-weight: bold",
                        "color: inherit",
                        entry.data,
                    );
                    break;
                case LogLevel.CRITICAL:
                    console.error(
                        `%c${prefix}%c ${entry.message}`,
                        "color: #ffffff; background-color: #cc0000; padding: 2px 4px; font-weight: bold",
                        "color: inherit",
                        entry.data,
                    );
                    break;
            }
        } else {
            // simplified formatting for non-development environments
            const timestamp = entry.timestamp.toTimeString().split(" ")[0]; // HH:MM:SS format
            const prefix = `[${timestamp}] ${LogLevel[entry.level]}`;

            // only show important logs in production console (if enabled)
            switch (entry.level) {
                case LogLevel.WARN:
                    console.warn(`${prefix}: ${entry.message}`);
                    break;
                case LogLevel.ERROR:
                    console.error(`${prefix}: ${entry.message}`);
                    break;
                case LogLevel.CRITICAL:
                    console.error(`${prefix}: ${entry.message}`);
                    break;
                // DEBUG and INFO are suppressed in non-development
            }
        }
    }

    /**
     * store logs in memory for debugging and reporting
     */
    private logToStorage(entry: LogEntry): void {
        this.logStorage.push(entry);

        // maintain storage size limit
        if (this.logStorage.length > this.config.maxStorageEntries) {
            this.logStorage.shift(); // remove oldest entry
        }
    }

    /**
     * write logs to file for AI debugging (development only).
     *
     * sends formatted log lines to Django endpoint which writes to backend/logs/frontend.log.
     * this allows AI assistants to read browser console logs without manual copy/paste.
     */
    private logToFile(entry: LogEntry): void {
        // format log entry for file output
        const timestamp = entry.timestamp.toISOString();
        const level = LogLevel[entry.level];
        const message = entry.message;

        // include data if present (formatted for readability)
        let dataStr = "";
        if (entry.data) {
            try {
                const serializedData: unknown = JSON.parse(
                    JSON.stringify(entry.data),
                );
                const jsonData = JSON.stringify(
                    this.removeSensitiveFields(serializedData),
                    null,
                    2,
                );
                // indent each line of the JSON for nice formatting
                const indentedData = jsonData
                    .split("\n")
                    .map((line) => "  " + line)
                    .join("\n");
                dataStr = `\n  Data:\n${indentedData}`;
            } catch {
                dataStr = `\n  Data: [Could not serialize]`;
            }
        }

        const logLine = `[${timestamp}] ${level}: ${message}${dataStr}\n`;

        // send to Django backend endpoint (fire-and-forget).
        // use configured API base URL to route through proxy (avoid CORS issues).
        fetch(`${apiBaseUrl}/dev-logs/write/`, {
            method: "POST",
            referrerPolicy: "no-referrer",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ log_line: logLine }),
        }).catch(() => {
            // silent fail if endpoint not available.
            // don't pollute console with file logging errors.
        });
    }

    /**
     * send critical logs to backend for centralized monitoring with enhanced error handling
     */
    private async reportToBackend(entry: LogEntry): Promise<boolean> {
        try {
            await this.sendReport(entry);
        } catch (error) {
            this.handleBackendReportingError(error, entry);
            return false;
        }
        await this.recoverStoredCriticalReports();
        return true;
    }

    /** send one report without enqueueing failures or starting another recovery */
    private async sendReport(entry: LogEntry): Promise<void> {
        const controller = new AbortController();
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
            await Promise.race([
                this.postReport(entry, controller.signal),
                new Promise<never>((_, reject) => {
                    timer = setTimeout(() => {
                        controller.abort();
                        reject(new Error("Backend logging timeout"));
                    }, 5000);
                }),
            ]);
        } finally {
            if (timer !== undefined) clearTimeout(timer);
        }
    }

    private async postReport(
        entry: LogEntry,
        signal: AbortSignal,
    ): Promise<void> {
        // let the caller arm the timeout before preparing the request
        await Promise.resolve();
        const payload = {
            level: LogLevel[entry.level],
            timestamp: entry.timestamp.toISOString(),
            ...this.prepareReportFields(entry),
            user_id:
                typeof entry.user_id === "string" &&
                entry.user_id.length > REPORT_LIMITS.id
                    ? undefined
                    : entry.user_id,
            source: "frontend",
            environment: this.detectEnvironment(),
            browser_info: this.getBrowserInfo(),
        };
        await apiClient.post("/logs/", payload, {
            adapter: "fetch",
            fetchOptions: { referrerPolicy: "no-referrer" },
            skipAuthRefresh: true,
            shouldReportServerError: () => false,
            signal,
            timeout: 5000,
        });
    }

    private prepareReportFields(entry: ReportFields): ReportFields {
        const { message, data, correlation_id, user_agent, url, session_id } =
            entry;
        return {
            message:
                message.length > REPORT_LIMITS.message
                    ? clipReportText(
                          message,
                          REPORT_LIMITS.message -
                              REPORT_TRUNCATION_MARKER.length,
                      ) + REPORT_TRUNCATION_MARKER
                    : message,
            data: this.sanitizeDataForBackend(data),
            correlation_id:
                correlation_id &&
                clipReportText(correlation_id, REPORT_LIMITS.id),
            user_agent: clipReportText(user_agent, REPORT_LIMITS.userAgent),
            url: this.sanitizeReportUrl(url),
            session_id: clipReportText(session_id, REPORT_LIMITS.id),
        };
    }

    private recoverStoredCriticalReports(): Promise<void> {
        if (!this.recoveryPromise) {
            this.recoveryPromise = this.replayStoredCriticalReports().finally(
                () => {
                    this.recoveryPromise = undefined;
                },
            );
        }
        return this.recoveryPromise;
    }

    private async replayStoredCriticalReports(): Promise<void> {
        const snapshot = this.readStoredCriticalReports();
        if (snapshot === null) return;
        for (const report of snapshot) {
            try {
                await this.sendReport({
                    ...report,
                    timestamp: new Date(report.timestamp),
                });
            } catch {
                // leave this and later reports for the next successful trigger
                break;
            }
            this.acknowledgeReport(report.id);
        }
    }

    private acknowledgeReport(id: string): void {
        this.failedReports = this.failedReports.filter(
            (report) => report.id !== id,
        );
        const reports = this.readStoredCriticalReports();
        if (reports === null) return;
        this.writeStoredCriticalReports(
            reports.filter((report) => report.id !== id),
        );
    }

    /**
     * handle backend reporting errors with fallback strategies
     */
    private handleBackendReportingError(error: unknown, entry: LogEntry): void {
        const errorMessage =
            error instanceof Error ? error.message : "Unknown error";

        const id = crypto.randomUUID();
        const fields = this.prepareReportFields(entry);
        // use the same identity in memory and persistent recovery
        this.storeFailedBackendReport(
            { ...entry, ...fields },
            errorMessage,
            id,
        );

        // log to console in development, suppress in production
        if (this.detectEnvironment() === "development") {
            console.warn("Failed to report log to backend:", {
                error: errorMessage,
                originalLog: {
                    level: LogLevel[entry.level],
                    message: entry.message,
                    timestamp: entry.timestamp,
                },
            });
        }

        if (entry.level === LogLevel.CRITICAL) {
            const reports = this.readStoredCriticalReports();
            if (reports === null) return;
            reports.push({
                id,
                level: LogLevel.CRITICAL,
                timestamp: entry.timestamp.toISOString(),
                ...fields,
            });
            this.writeStoredCriticalReports(reports);
        }
    }

    /**
     * store failed backend reports for potential retry
     */
    private storeFailedBackendReport(
        entry: LogEntry,
        error: string,
        id: string,
    ): void {
        if (!this.failedReports) {
            this.failedReports = [];
        }

        this.failedReports.push({
            id,
            entry,
            error,
            timestamp: new Date(),
            retryCount: 0,
        });

        // limit failed reports storage
        if (this.failedReports.length > 50) {
            this.failedReports.shift();
        }
    }

    /**
     * get stored logs for debugging or export
     */
    getLogs(level?: LogLevel): LogEntry[] {
        if (level !== undefined) {
            return this.logStorage.filter((entry) => entry.level >= level);
        }
        return [...this.logStorage];
    }

    /**
     * clear stored logs
     */
    clearLogs(): void {
        const previousCount = this.logStorage.length;
        this.logStorage = [];
        this.info(`Cleared ${previousCount} log entries from storage`);
    }

    /**
     * export logs as JSON for debugging
     */
    exportLogs(): string {
        return JSON.stringify(this.logStorage, null, 2);
    }

    /**
     * manually report a critical error to backend (public method)
     */
    async reportCriticalError(
        message: string,
        errorData?: unknown,
        context?: string,
    ): Promise<boolean> {
        try {
            // enhance error data with user interactions for debugging context
            const enhancedErrorData = {
                ...(errorData && typeof errorData === "object"
                    ? errorData
                    : { originalData: errorData }),
                // add recent user interactions if tracking is enabled
                ...(this.interactionTrackingEnabled && {
                    recentInteractions: this.getRecentInteractions(5),
                }),
            };

            // create a critical log entry
            const logEntry: LogEntry = {
                level: LogLevel.CRITICAL,
                message: context ? `[${context}] ${message}` : message,
                timestamp: new Date(),
                data: enhancedErrorData,
                user_agent:
                    typeof navigator !== "undefined"
                        ? navigator.userAgent
                        : "test-environment",
                url:
                    typeof window !== "undefined"
                        ? window.location.href
                        : "test-environment",
                user_id: this.getCurrentUserId(),
                session_id: this.sessionId,
            };

            // report to backend immediately
            const reported = await this.reportToBackend(logEntry);

            // store locally without sending the same incident a second time
            this.log(LogLevel.CRITICAL, message, enhancedErrorData, false);

            return reported;
        } catch (error) {
            this.error("Failed to report critical error manually", {
                originalMessage: message,
                errorData,
                reportError: error,
            });
            return false;
        }
    }

    /**
     * retry failed backend reports
     */
    async retryFailedReports(): Promise<{ success: number; failed: number }> {
        if (!this.failedReports || this.failedReports.length === 0) {
            return { success: 0, failed: 0 };
        }

        let successCount = 0;
        let failedCount = 0;
        const snapshot = [...this.failedReports];
        for (const failedReport of snapshot) {
            if (
                !this.failedReports.some(
                    (report) => report.id === failedReport.id,
                )
            )
                continue;
            if (failedReport.retryCount >= 3) {
                this.failedReports = this.failedReports.filter(
                    (report) => report.id !== failedReport.id,
                );
                failedCount++;
                continue;
            }
            try {
                await this.sendReport(failedReport.entry);
                this.acknowledgeReport(failedReport.id);
                successCount++;
            } catch {
                failedReport.retryCount++;
                failedCount++;
            }
            await new Promise((resolve) => setTimeout(resolve, 100));
        }
        if (successCount > 0) await this.recoverStoredCriticalReports();

        if (successCount > 0 || failedCount > 0) {
            this.info("Retry failed backend reports completed", {
                success: successCount,
                failed: failedCount,
                remaining: this.failedReports.length,
            });
        }

        return { success: successCount, failed: failedCount };
    }

    /**
     * get failed backend reports for inspection
     */
    getFailedReports(): FailedReport[] {
        return [...this.failedReports];
    }

    /**
     * get critical logs stored in localStorage (fallback storage)
     */
    getCriticalLogsFromStorage(): unknown[] {
        return this.readStoredCriticalReports() ?? [];
    }

    private sanitizeReportUrl(value: unknown): string {
        if (typeof value !== "string") return "unknown";

        const address = value.split(/[?#]/, 1)[0] ?? "";
        // eslint-disable-next-line no-control-regex -- These characters can change how URL parsing interprets an address.
        if (/[\x00-\x1f\x7f\\]/u.test(address)) return "unknown";
        const rootRelative =
            address.startsWith("/") && !address.startsWith("//");
        if (!rootRelative && !/^https?:\/\/[^/\s]/iu.test(address)) {
            return "unknown";
        }

        try {
            const { origin, pathname } = new URL(
                value,
                rootRelative ? siteOrigin : undefined,
            );
            // a normalized relative path must still be relative when replayed
            if (rootRelative && pathname.startsWith("//")) return "unknown";

            const site = rootRelative ? "" : origin;
            const pathLimit = REPORT_LIMITS.url - site.length;
            if (pathLimit < 1) return "unknown";
            if (pathname.length <= pathLimit) return site + pathname;

            // stop at a segment boundary so clipping cannot introduce a dot segment
            const boundary = pathname.lastIndexOf("/", pathLimit - 1);
            return site + pathname.slice(0, boundary + 1);
        } catch {
            return "unknown";
        }
    }

    /** null means unreadable storage, so callers must preserve the unknown queue */
    private readStoredCriticalReports(): StoredCriticalReport[] | null {
        let serialized: string | null;
        try {
            if (typeof localStorage === "undefined") return null;
            serialized = localStorage.getItem("cinexplorer_critical_logs");
        } catch {
            return null;
        }
        if (!serialized) return [];
        try {
            const parsed: unknown = JSON.parse(serialized);
            const reports: StoredCriticalReport[] = [];
            if (Array.isArray(parsed)) {
                for (const value of parsed.slice(-10)) {
                    if (
                        !isRecord(value) ||
                        value.level !== LogLevel.CRITICAL ||
                        typeof value.message !== "string" ||
                        typeof value.timestamp !== "string" ||
                        !Number.isFinite(Date.parse(value.timestamp)) ||
                        typeof value.user_agent !== "string" ||
                        typeof value.url !== "string" ||
                        typeof value.session_id !== "string"
                    )
                        continue;
                    reports.push({
                        id:
                            typeof value.id === "string" &&
                            value.id &&
                            value.id.length <= REPORT_LIMITS.id
                                ? value.id
                                : crypto.randomUUID(),
                        level: LogLevel.CRITICAL,
                        timestamp: new Date(value.timestamp).toISOString(),
                        ...this.prepareReportFields({
                            message: value.message,
                            data: value.data,
                            correlation_id:
                                typeof value.correlation_id === "string"
                                    ? value.correlation_id
                                    : undefined,
                            user_agent: value.user_agent,
                            url: value.url,
                            session_id: value.session_id,
                        }),
                    });
                }
            }
            this.writeStoredCriticalReports(reports);
            return reports;
        } catch {
            this.writeStoredCriticalReports([]);
            return [];
        }
    }

    private writeStoredCriticalReports(reports: StoredCriticalReport[]): void {
        try {
            if (typeof localStorage === "undefined") return;
            if (reports.length === 0) {
                localStorage.removeItem("cinexplorer_critical_logs");
            } else {
                localStorage.setItem(
                    "cinexplorer_critical_logs",
                    JSON.stringify(reports.slice(-10)),
                );
            }
        } catch {
            // reporting is best-effort when browser storage is unavailable or full
        }
    }

    /**
     * clear critical logs from localStorage
     */
    clearCriticalLogsFromStorage(): void {
        if (typeof localStorage === "undefined") {
            this.warn("localStorage not available (test environment)");
            return;
        }
        try {
            localStorage.removeItem("cinexplorer_critical_logs");
            this.info("Cleared critical logs from localStorage");
        } catch (error) {
            this.warn("Failed to clear critical logs from localStorage", {
                error,
            });
        }
    }

    /**
     * update logger configuration
     */
    updateConfig(newConfig: Partial<LoggerConfig>): void {
        this.config = { ...this.config, ...newConfig };
        this.info("Logger configuration updated", { newConfig: this.config });
    }

    // ============= USER INTERACTION TRACKING =============

    /**
     * enable user interaction tracking (development mode only)
     */
    public enableInteractionTracking(): void {
        if (typeof window === "undefined" || this.interactionTrackingEnabled) {
            return; // don't enable in SSR or if already enabled
        }

        this.interactionTrackingEnabled = true;

        // track clicks with element identification
        const clickListener = (event: Event) => {
            const target = event.target as Element;
            this.trackInteraction("click", {
                target: this.getElementIdentifier(target),
                coordinates:
                    event instanceof MouseEvent
                        ? { x: event.clientX, y: event.clientY }
                        : undefined,
                button: event instanceof MouseEvent ? event.button : undefined,
            });
        };

        // track form submissions
        const formSubmitListener = (event: Event) => {
            const form = event.target as HTMLFormElement;
            this.trackInteraction("form_submit", {
                target: this.getElementIdentifier(form),
                action: form.action || "none",
                method: form.method || "GET",
            });
        };

        // track key presses (limited to important keys)
        const keyListener = (event: KeyboardEvent) => {
            // only track important navigation/action keys
            const importantKeys = ["Enter", "Escape", "Tab", "F5"];
            if (importantKeys.includes(event.key)) {
                this.trackInteraction("key_press", {
                    key: event.key,
                    ctrlKey: event.ctrlKey,
                    altKey: event.altKey,
                    shiftKey: event.shiftKey,
                    target: this.getElementIdentifier(event.target as Element),
                });
            }
        };

        // track window resize for debugging responsive issues
        const resizeListener = () => {
            this.trackInteraction("resize", {
                viewport: {
                    width: window.innerWidth,
                    height: window.innerHeight,
                },
            });
        };

        // track navigation events
        const navigationListener = () => {
            this.trackInteraction("navigation", {
                url: window.location.href,
                previous:
                    typeof document !== "undefined"
                        ? document.referrer || "direct"
                        : "test-environment",
            });
        };

        // add event listeners
        document.addEventListener("click", clickListener, true);
        document.addEventListener("submit", formSubmitListener, true);
        document.addEventListener("keydown", keyListener);
        window.addEventListener("resize", resizeListener);
        window.addEventListener("popstate", navigationListener);

        // store listeners for cleanup
        this.interactionListeners = [
            () => document.removeEventListener("click", clickListener, true),
            () =>
                document.removeEventListener(
                    "submit",
                    formSubmitListener,
                    true,
                ),
            () => document.removeEventListener("keydown", keyListener),
            () => window.removeEventListener("resize", resizeListener),
            () => window.removeEventListener("popstate", navigationListener),
        ];

        this.debug(
            "User interaction tracking enabled for development debugging",
        );
    }

    /**
     * disable user interaction tracking and clean up listeners
     */
    public disableInteractionTracking(): void {
        if (!this.interactionTrackingEnabled) {
            return;
        }

        // remove all event listeners
        this.interactionListeners.forEach((cleanup) => cleanup());
        this.interactionListeners = [];

        this.interactionTrackingEnabled = false;
        this.debug("User interaction tracking disabled");
    }

    /**
     * track a user interaction (internal method)
     */
    private trackInteraction(
        type: UserInteraction["type"],
        data?: Record<string, unknown>,
    ): void {
        if (!this.interactionTrackingEnabled) {
            return;
        }

        const interaction: UserInteraction = {
            type,
            timestamp: new Date(),
            url:
                typeof window !== "undefined"
                    ? window.location.href
                    : "test-environment",
            session_id: this.sessionId,
            ...data,
        };

        // add to interactions array
        this.userInteractions.push(interaction);

        // keep only the last N interactions to prevent memory issues
        if (this.userInteractions.length > this.maxInteractions) {
            this.userInteractions.shift();
        }

        // log at debug level
        this.debug(`User interaction: ${type}`, interaction);
    }

    /**
     * manually track a custom interaction (public method)
     */
    public trackCustomInteraction(
        description: string,
        data?: Record<string, unknown>,
    ): void {
        this.trackInteraction("custom", {
            target: description,
            ...data,
        });
    }

    /**
     * get recent user interactions for debugging/error context
     */
    public getRecentInteractions(limit = 10): UserInteraction[] {
        return this.userInteractions.slice(-limit);
    }

    /**
     * clear interaction history
     */
    public clearInteractionHistory(): void {
        const count = this.userInteractions.length;
        this.userInteractions = [];
        this.debug(`Cleared ${count} interaction history entries`);
    }

    /**
     * get element identifier for interaction tracking
     */
    private getElementIdentifier(element: Element | null): string {
        if (!element) return "unknown";

        // try ID first
        if (element.id) {
            return `#${element.id}`;
        }

        // try data attributes for React components
        const testId = element.getAttribute("data-testid");
        if (testId) {
            return `[data-testid="${testId}"]`;
        }

        // try role attribute
        const role = element.getAttribute("role");
        if (role) {
            return `[role="${role}"]`;
        }

        // fallback to tag name + class
        let identifier = element.tagName.toLowerCase();
        if (element.className && typeof element.className === "string") {
            const classes = element.className
                .split(" ")
                .filter((c) => c.trim());
            if (classes.length > 0) {
                identifier += `.${classes[0]}`;
            }
        }

        return identifier;
    }

    /**
     * detect current environment with fallbacks
     */
    private detectEnvironment():
        "development" | "production" | "test" | "staging" {
        // primary detection via Vite environment
        const viteMode = import.meta.env.MODE;

        // check for explicit environment variables
        const nodeEnv = import.meta.env.VITE_NODE_ENV;
        const appEnv = import.meta.env.VITE_APP_ENV;

        // test environment detection
        if (
            viteMode === "test" ||
            nodeEnv === "test" ||
            (typeof window !== "undefined" &&
                (window as { __VITEST__?: boolean }).__VITEST__)
        ) {
            return "test";
        }

        // production environment detection
        if (
            viteMode === "production" ||
            nodeEnv === "production" ||
            appEnv === "production" ||
            !import.meta.env.DEV
        ) {
            return "production";
        }

        // staging environment detection
        if (
            viteMode === "staging" ||
            nodeEnv === "staging" ||
            appEnv === "staging"
        ) {
            return "staging";
        }

        // default to development
        return "development";
    }

    /**
     * get current environment information
     */
    getEnvironmentInfo(): {
        environment: string;
        viteMode: string;
        isProduction: boolean;
        isDevelopment: boolean;
        config: LoggerConfig;
    } {
        const environment = this.detectEnvironment();
        return {
            environment,
            viteMode: import.meta.env.MODE,
            isProduction: environment === "production",
            isDevelopment: environment === "development",
            config: { ...this.config },
        };
    }

    /**
     * generate unique session ID
     */
    private generateSessionId(): string {
        return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }

    private normalizeReportData(data: unknown): Record<string, unknown> | null {
        if (data == null) return null;
        return isRecord(data) ? data : { originalData: data };
    }

    /**
     * sanitize data for backend transmission (remove sensitive info, limit size)
     */
    private sanitizeDataForBackend(
        data: unknown,
    ): Record<string, unknown> | null {
        if (data == null) return null;

        try {
            // convert to string to check size and sanitize
            const serializedData: unknown = JSON.parse(JSON.stringify(data));

            // preserve the API's object-or-null shape after removing sensitive fields
            const sanitized = this.normalizeReportData(
                this.removeSensitiveFields(serializedData),
            );

            // limit size to prevent large payloads
            const serialized = JSON.stringify(sanitized);
            if (sanitized && serialized.length > REPORT_LIMITS.data) {
                const nestedError = isRecord(sanitized.error)
                    ? sanitized.error
                    : undefined;
                const additionalData = isRecord(sanitized.additionalData)
                    ? sanitized.additionalData
                    : undefined;
                const summary: Record<string, unknown> = {
                    _truncated: true,
                    _originalSize: serialized.length,
                };
                for (const [field, length] of Object.entries(
                    REPORT_EXCERPT_LENGTHS,
                )) {
                    const value =
                        sanitized[field] ??
                        nestedError?.[field] ??
                        additionalData?.[field];
                    if (typeof value === "string") {
                        summary[field] = clipReportText(value, length);
                    } else if (typeof value === "number") {
                        summary[field] = value;
                    }
                }
                return summary;
            }

            return sanitized;
        } catch {
            // if sanitization fails, return safe fallback
            return {
                _sanitizationError: true,
                _originalType: typeof data,
                message: "Data could not be sanitized for backend transmission",
            };
        }
    }

    /**
     * remove sensitive fields from object recursively
     */
    private removeSensitiveFields(obj: unknown): unknown {
        if (!obj || typeof obj !== "object") return obj;

        const sensitiveFields = [
            "password",
            "token",
            "api_key",
            "secret",
            "auth",
            "authorization",
            "csrf",
            "cookie",
            "session",
            "key",
            "private",
            "credential",
        ];

        if (Array.isArray(obj)) {
            return obj.map((item) => this.removeSensitiveFields(item));
        }

        const cleaned: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(obj)) {
            const lowerKey = key.toLowerCase();
            // serialized request bodies can hide credentials inside strings
            if (
                REQUEST_CONTENT_FIELDS.has(lowerKey) ||
                (lowerKey === "data" && typeof value === "string")
            ) {
                continue;
            }
            if (sensitiveFields.some((field) => lowerKey.includes(field))) {
                cleaned[key] = "[FILTERED]";
            } else if (REPORT_URL_FIELDS.has(lowerKey)) {
                cleaned[key] = this.sanitizeReportUrl(value);
            } else {
                cleaned[key] = this.removeSensitiveFields(value);
            }
        }

        return cleaned;
    }

    /**
     * get browser information for backend reporting
     */
    private getBrowserInfo(): {
        user_agent: string;
        language: string;
        platform: string;
        viewport: { width: number; height: number };
        timezone: string;
    } {
        return {
            user_agent:
                typeof navigator !== "undefined"
                    ? clipReportText(
                          navigator.userAgent,
                          REPORT_LIMITS.userAgent,
                      )
                    : "test-environment",
            language:
                typeof navigator !== "undefined"
                    ? clipReportText(
                          navigator.language,
                          REPORT_LIMITS.browserField,
                      )
                    : "en-US",
            platform:
                typeof navigator !== "undefined"
                    ? clipReportText(
                          navigator.platform,
                          REPORT_LIMITS.browserField,
                      )
                    : "test-environment",
            viewport: {
                width: typeof window !== "undefined" ? window.innerWidth : 1920,
                height:
                    typeof window !== "undefined" ? window.innerHeight : 1080,
            },
            timezone: "UTC",
        };
    }

    /**
     * get current user ID from authentication context
     */
    private getCurrentUserId(): string | number | undefined {
        try {
            const { access_token } = getAuthTokens();
            if (!access_token) return undefined;

            // decode identity for log context only; this does not verify the token
            const parts = access_token.split(".");
            const encodedPayload = parts[1];
            if (parts.length !== 3 || !encodedPayload) return undefined;

            const base64 = encodedPayload.replace(/-/g, "+").replace(/_/g, "/");
            const bytes = Uint8Array.from(atob(base64), (char) =>
                char.charCodeAt(0),
            );
            const payload: unknown = JSON.parse(
                new TextDecoder().decode(bytes),
            );
            if (typeof payload !== "object" || payload === null)
                return undefined;

            const userId = "user_id" in payload ? payload.user_id : undefined;
            const subject = "sub" in payload ? payload.sub : undefined;
            for (const id of [userId, subject]) {
                if (
                    (typeof id === "string" && id.length > 0) ||
                    (typeof id === "number" && Number.isFinite(id))
                ) {
                    return id;
                }
            }
        } catch {
            // silently fail if unable to get user ID
        }
        return undefined;
    }
}

// create singleton instance
const logger = new Logger();
// log the API configuration after the logger singleton is initialized
logger.debug("[apiClient] BASE_URL configured", { BASE_URL: apiBaseUrl });

export default logger;
export { Logger };
