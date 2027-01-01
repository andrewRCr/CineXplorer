import type { components } from "./api";

type UserProfile = components["schemas"]["UserProfileSchema"];

/**
 * auth error - structured error type for authentication failures
 */
export interface AuthError {
    status: number;
    message: string;
    code?: string;
    /** masked email from backend (e.g., "t***@example.com") for email verification errors */
    email?: string;
    /** opaque token for resending verification email (works with any login method) */
    resend_token?: string;
}

/**
 * auth result - discriminated union for consistent auth operation outcomes
 * @template T - the operation’s success data type
 */
export type AuthResult<T> =
    { success: true; data: T } | { success: false; error: AuthError };

/**
 * sign-in status: `resolving` while a sign-in check is in flight, so a signed-in user never
 * renders as signed out, then `authenticated` or `anonymous`
 */
export type AuthStatus = "resolving" | "authenticated" | "anonymous";

export interface AuthStateProps {
    login: (
        username: string,
        password: string,
        rememberMe?: boolean,
    ) => Promise<AuthResult<void>>;
    /** make a demo account and sign this browser in to it, keeping what is on screen while it is read again */
    startDemo: () => Promise<AuthResult<void>>;
    /** whether a demo is being made, on whichever page it was asked for */
    isDemoStarting: boolean;
    status: AuthStatus;
    /** true only when `status` is `authenticated` */
    isAuthenticated: boolean;
    user: UserProfile | null;
    /** retry the first session read once repeated failures leave it unresolved */
    retryUnresolvedSession?: () => void;
    /**
     * sign out, then load the page afresh with the result. repeating one that failed keeps the page if it fails again,
     * since a page can't load without a connection.
     *
     * @returns whether the server confirmed it
     */
    logout: (options?: { repeated?: boolean }) => Promise<boolean>;
    register: (
        username: string,
        email: string,
        password: string,
    ) => Promise<AuthResult<void>>;
}
