import { isRecord } from "@/utilities/typeGuards";
import { apiBaseUrl as BASE_URL, siteOrigin } from "@/config/baseUrls";
import apiClient from "./apiClient";
import type { components } from "@/types/api";
import type { AxiosRequestConfig } from "axios";
import {
    getCsrfToken,
    ensureCsrfTokenCookie,
} from "@/utilities/csrfTokenFetcher";
import logger from "./logger";

// type aliases from generated API schema
type TokenObtainInput = components["schemas"]["TokenObtainInputSchema"];
type TokenResponse = components["schemas"]["TokenResponseSchema"];
type DemoStartInput = components["schemas"]["DemoStartSchema"];
type RegisterInput = components["schemas"]["RegisterInputSchema"];
type RegisterResponse = components["schemas"]["RegisterResponseSchema"];
type UserProfile = components["schemas"]["UserProfileSchema"];
type LogoutResponse = components["schemas"]["LogoutResponseSchema"];

/**
 * authentication service for all auth-related API calls.
 * uses generated types from Django Ninja OpenAPI schema.
 */

/**
 * authenticate user and obtain JWT tokens.
 * the backend returns the access token and sets the HttpOnly refresh cookie.
 *
 * @param username - username or email (backend accepts both via 'login' field)
 * @param password - user's password
 * @param rememberMe - keep the refresh cookie between browser sessions
 * @returns access token and user details; the refresh token is delivered in its HttpOnly cookie
 */
export async function login(
    username: string,
    password: string,
    rememberMe: boolean = false,
): Promise<TokenResponse> {
    await ensureCsrfTokenCookie(BASE_URL);
    const csrfToken = getCsrfToken();

    if (!csrfToken) {
        logger.warn("CSRF token not available for login request");
    }

    const payload: TokenObtainInput = {
        login: username, // backend accepts username or email
        password,
        remember_me: rememberMe,
    };

    const response = await apiClient.post<TokenResponse>(`/token/`, payload, {
        skipAuthRefresh: true,
        headers: {
            "Content-Type": "application/json",
            "X-CSRFToken": csrfToken || "",
        },
    });

    return response.data;
}

/**
 * make a demo account filled with sample films, and sign this browser in to it.
 * the server sets the refresh cookie, and ends any other sign-in the browser holds.
 *
 * @returns the demo's access token
 */
export async function startDemo(): Promise<TokenResponse> {
    await ensureCsrfTokenCookie(BASE_URL);
    const payload: DemoStartInput = {
        time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    };
    const response = await apiClient.post<TokenResponse>(`/demo/`, payload, {
        skipAuthRefresh: true,
        // the button that started it says when it fails
        shouldReportServerError: () => false,
        headers: {
            "Content-Type": "application/json",
            "X-CSRFToken": getCsrfToken() || "",
        },
    });
    return response.data;
}

/**
 * register a new user account.
 * triggers email verification via allauth CustomAccountAdapter.
 *
 * @param username - unique username
 * @param email - user's email address
 * @param password - account password
 * @param firstName - user's first name
 * @param lastName - user's last name
 * @returns registration confirmation with user_id, email, email_sent
 * and verification instructions
 */
export async function register(
    username: string,
    email: string,
    password: string,
    firstName: string = "",
    lastName: string = "",
): Promise<RegisterResponse> {
    await ensureCsrfTokenCookie(BASE_URL);
    const csrfToken = getCsrfToken();

    if (!csrfToken) {
        logger.warn("CSRF token not available for register request");
    }

    const payload: RegisterInput = {
        username,
        email,
        password,
        first_name: firstName,
        last_name: lastName,
    };

    const response = await apiClient.post<RegisterResponse>(
        `/register/`,
        payload,
        {
            skipAuthRefresh: true,
            handlesEmailDeliveryFailure: true,
            headers: {
                "Content-Type": "application/json",
                "X-CSRFToken": csrfToken || "",
            },
        },
    );

    return response.data;
}

/**
 * log out the current user.
 * the server ends the browser's session, and its refresh token and cookie.
 *
 * @returns logout confirmation message
 */
export async function logout(): Promise<LogoutResponse> {
    await ensureCsrfTokenCookie(BASE_URL);
    const csrfToken = getCsrfToken();

    if (!csrfToken) {
        logger.warn("CSRF token not available for logout request");
    }

    const response = await apiClient.post<LogoutResponse>(
        `/logout/`,
        {},
        {
            headers: {
                "Content-Type": "application/json",
                "X-CSRFToken": csrfToken || "",
            },
            // the sign-in page says when a sign-out fails
            shouldReportServerError: () => false,
        },
    );

    return response.data;
}

/**
 * get the current user's profile information.
 * includes email_verified status computed from allauth.
 *
 * @returns user profile with id, username, email, first_name, last_name, email_verified, full_name
 */
export async function getUserProfile(
    signal?: AbortSignal,
    options?: Pick<
        AxiosRequestConfig,
        "skipAuthRefresh" | "shouldReportServerError"
    >,
): Promise<UserProfile> {
    const response = await apiClient.get<UserProfile>(`/profile/`, {
        ...options,
        signal,
    });
    return response.data;
}

/**
 * verify user's email address using verification token.
 * called when user clicks email verification link.
 *
 * @param token - email verification token from URL
 * @returns verification result with message and email (for pre-filling login form)
 */
export async function verifyEmail(
    token: string,
): Promise<{ message: string; email: string }> {
    await ensureCsrfTokenCookie(BASE_URL);
    const csrfToken = getCsrfToken();

    if (!csrfToken) {
        logger.warn("CSRF token not available for verify-email request");
    }

    const response = await apiClient.post<{ message: string; email: string }>(
        `/verify-email/`,
        { key: token },
        {
            skipAuthRefresh: true,
            headers: {
                "Content-Type": "application/json",
                "X-CSRFToken": csrfToken || "",
            },
        },
    );

    return response.data;
}

/**
 * resend email verification using opaque token from login error.
 * token-based approach works for all login methods (email or username).
 *
 * @param resendToken - opaque token from login error response
 * @returns confirmation message
 */
export async function resendVerificationEmail(
    resendToken: string,
): Promise<{ message: string }> {
    await ensureCsrfTokenCookie(BASE_URL);
    const csrfToken = getCsrfToken();

    if (!csrfToken) {
        logger.warn("CSRF token not available for resend-verification request");
    }

    const response = await apiClient.post<{ message: string }>(
        `/resend-verification/`,
        { resend_token: resendToken },
        {
            skipAuthRefresh: true,
            handlesEmailDeliveryFailure: true,
            headers: {
                "Content-Type": "application/json",
                "X-CSRFToken": csrfToken || "",
            },
        },
    );

    return response.data;
}

/**
 * request password reset email.
 * uses allauth headless API for password reset flow.
 *
 * @param email - user's email address
 * @param isFormShown - whether the form that asked is still there to show a failure
 * @returns success status (allauth returns 200 OK on success)
 */
export async function requestPasswordReset(
    email: string,
    isFormShown: () => boolean,
): Promise<void> {
    await ensureCsrfTokenCookie(BASE_URL);
    const csrfToken = getCsrfToken();

    if (!csrfToken) {
        logger.warn("CSRF token not available for password reset request");
    }

    await apiClient.post(
        `${siteOrigin}/_allauth/browser/v1/auth/password/request`,
        { email },
        {
            skipAuthRefresh: true,
            // the form shows every failure itself, unless the visitor has left it
            shouldReportServerError: () => !isFormShown(),
            headers: {
                "Content-Type": "application/json",
                "X-CSRFToken": csrfToken || "",
            },
        },
    );
}

/** the server refused the new password itself, so the same reset link can be tried again with another */
export class PasswordRefusedError extends Error {}

/**
 * complete password reset with new password.
 * uses allauth headless API to submit the new password with the reset key.
 *
 * IMPORTANT: a 401 response means SUCCESS (password changed, user must login).
 * a 200 response means SUCCESS + user was auto-logged in.
 * this is allauth's non-standard behavior documented in their API.
 *
 * @param key - password reset key from email link
 * @param password - new password
 * @returns object with success status and whether user was auto-logged in
 * @throws PasswordRefusedError with every reason, when only the password was refused
 */
export async function resetPassword(
    key: string,
    password: string,
): Promise<{ success: boolean; autoLoggedIn: boolean }> {
    await ensureCsrfTokenCookie(BASE_URL);
    const csrfToken = getCsrfToken();

    const response = await fetch(
        `${siteOrigin}/_allauth/browser/v1/auth/password/reset`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                ...(csrfToken && { "X-CSRFToken": csrfToken }),
            },
            credentials: "include",
            body: JSON.stringify({ key, password }),
        },
    );

    // 200 = success + auto-logged in
    if (response.status === 200) {
        return { success: true, autoLoggedIn: true };
    }

    // 401 = success but user needs to login (non-standard but documented allauth behavior)
    if (response.status === 401) {
        return { success: true, autoLoggedIn: false };
    }

    // 400 or other = error (invalid/expired key, password validation failed)
    const errorData: unknown = await response.json().catch(() => null);
    const errors =
        isRecord(errorData) && Array.isArray(errorData.errors)
            ? errorData.errors.filter(isRecord)
            : [];
    if (errors.length && errors.every(({ param }) => param === "password"))
        throw new PasswordRefusedError(
            errors.map(({ message }) => message).join(" "),
        );
    let errorMessage =
        "Password reset failed. The link may be expired or invalid.";
    if (isRecord(errorData)) {
        const message = errors[0]?.message;
        if (typeof message === "string" && message) {
            errorMessage = message;
        } else if (typeof errorData.detail === "string" && errorData.detail) {
            errorMessage = errorData.detail;
        }
    }
    throw new Error(errorMessage);
}
