import "./browser-storage";
import "@testing-library/jest-dom/vitest";
import { configure } from "@testing-library/react";
import { server } from "./mocks/server";

// global test setup - runs before each test file

// the default wait is one second. a page's first visit loads its code, which on a busy machine takes longer, and the
// log form holds Save for as long as that after a review was changed elsewhere.
configure({ asyncUtilTimeout: 3000 });

// mock window.matchMedia since it's not available in jsdom
Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(), // deprecated
        removeListener: vi.fn(), // deprecated
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
    })),
});

// mock IntersectionObserver since it's not available in jsdom
global.IntersectionObserver = vi.fn().mockImplementation(function () {
    return {
        observe: vi.fn(),
        disconnect: vi.fn(),
        unobserve: vi.fn(),
        takeRecords: () => [],
    };
});

// mock ResizeObserver since it's not available in jsdom.
// this is needed for @floating-ui/dom which is used by Chakra UI Select.
class ResizeObserverMock {
    constructor(_callback: ResizeObserverCallback) {
        // callback parameter kept for interface compatibility but not used in mock
    }

    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
}

global.ResizeObserver = ResizeObserverMock as typeof ResizeObserver;

// also ensure window.ResizeObserver is available
if (typeof window !== "undefined") {
    window.ResizeObserver = ResizeObserverMock as typeof ResizeObserver;
}

// draw animation frames on a real clock of their own, as a screen does. jsdom times them with setTimeout, which a test's
// fake clock takes over: the frame that is waiting then never comes, and neither does any later one. jsdom also stamps
// them with the time since its window was created, while performance.now() counts from the worker's start. Zag's timers
// start on one clock and tick on the other, so each delay (a dismissed toast's removal, for one) would run long by the
// worker's startup time.
const waitingFrames = new Map<number, FrameRequestCallback>();
let lastFrame = 0;
const stopFrames = clearInterval;
const frames = setInterval(() => {
    const now = performance.now();
    // a frame asked for while these run waits for the next draw
    for (const [frame, callback] of [...waitingFrames])
        if (waitingFrames.delete(frame)) callback(now);
}, 1000 / 60);
window.requestAnimationFrame = (callback) => {
    waitingFrames.set(++lastFrame, callback);
    return lastFrame;
};
window.cancelAnimationFrame = (frame) => void waitingFrames.delete(frame);
globalThis.requestAnimationFrame = window.requestAnimationFrame;
globalThis.cancelAnimationFrame = window.cancelAnimationFrame;
// the page goes after a file's last test, and its frames go with it
afterAll(() => {
    stopFrames(frames);
    globalThis.requestAnimationFrame = () => 0;
});

// mock scrollIntoView since it's not implemented in jsdom
Element.prototype.scrollIntoView = vi.fn();

// mock scrolling APIs that jsdom does not implement
window.scrollTo = vi.fn();
Element.prototype.scrollTo = vi.fn();
HTMLElement.prototype.scrollTo = vi.fn();

// mock window.location methods
Object.defineProperty(window, "location", {
    value: {
        assign: vi.fn(),
        replace: vi.fn(),
        reload: vi.fn(),
        href: "http://localhost:3000",
        origin: "http://localhost:3000",
        protocol: "http:",
        host: "localhost:3000",
        hostname: "localhost",
        port: "3000",
        pathname: "/",
        search: "",
        hash: "",
    },
    writable: true,
});

// disable CSS animations/transitions in tests for faster, more deterministic tests
const style = document.createElement("style");
style.textContent = `
	*, *::before, *::after {
		animation-duration: 0s !important;
		animation-delay: 0s !important;
		transition-duration: 0s !important;
		transition-delay: 0s !important;
	}
`;
document.head.appendChild(style);

// mock next-themes since it's not available in test environment
vi.mock("next-themes", () => ({
    useTheme: () => ({
        theme: "light",
        setTheme: vi.fn(),
        resolvedTheme: "light",
    }),
    ThemeProvider: ({ children }: { children: React.ReactNode }) => children,
}));

beforeAll(() => {
    server.listen({ onUnhandledFrame: "error" });
});

// restore shared defaults after every test; runtime handlers never leak
afterEach(() => {
    server.resetHandlers();
    vi.clearAllMocks();
});

// closing a dialog sets a 0 ms timer that hands focus back, and the last test's page is cleared just before this. the
// timer must run while the page is still there: on a slow machine it can otherwise fail a run whose tests all passed.
afterAll(async () => {
    server.close();
    await new Promise((resolve) => setTimeout(resolve, 0));
});
