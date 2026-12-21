/**
 * the page to return to after signing in, carried as `next` on account form URLs.
 *
 * `next` arrives in a URL anyone can link to, so only a path on this site is accepted, and never a
 * sign-in page, which would send a signed-in visitor straight back to itself.
 */
import { ROUTES } from "@/constants/routes";
import { matchRoutes } from "react-router";

const signInRoutes = [
    ROUTES.LOGIN,
    ROUTES.REGISTER,
    ROUTES.FORGOT_PASSWORD,
].map((path) => ({ path }));
const legalDocumentRoutes = [ROUTES.PRIVACY, ROUTES.TERMS].map((path) => ({
    path,
}));

export function signInRoute(pathname: string): string | undefined {
    return matchRoutes(signInRoutes, { pathname })?.[0]?.route.path;
}

export function isLegalDocumentPath(pathname: string): boolean {
    return matchRoutes(legalDocumentRoutes, { pathname }) !== null;
}

/** the value as a path on this site, or null when it is missing, leaves the site or is a sign-in page */
export function safeReturnPath(
    value: string | null | undefined,
): string | null {
    if (!value?.startsWith("/")) return null;
    let url: URL;
    try {
        // the URL parser drops tabs and newlines and reads "\" as "/", as browsers do, so a value
        // such as "/\evil.example" resolves to the other site here and is refused
        url = new URL(value, window.location.origin);
    } catch {
        return null;
    }
    if (url.origin !== window.location.origin) return null;
    // dot segments can turn "/.//evil.example" into "//evil.example", which a browser reads as
    // another site
    if (url.pathname.startsWith("//")) return null;
    if (signInRoute(url.pathname)) return null;
    return `${url.pathname}${url.search}${url.hash}`;
}

/** the page to go to after signing in, read from a sign-in URL's query string */
export function returnPathFrom(search: string): string {
    return (
        safeReturnPath(new URLSearchParams(search).get("next")) ?? ROUTES.HOME
    );
}

/** an account form URL that carries the given return page through sign-in */
export function authPathFor(
    route: "LOGIN" | "REGISTER" | "FORGOT_PASSWORD",
    returnTo: string | null,
): string {
    const path = safeReturnPath(returnTo);
    const destination = ROUTES[route];
    return path
        ? `${destination}?next=${encodeURIComponent(path)}`
        : destination;
}

/** the sign-in URL that returns to the given page afterwards */
export function loginPathFor(returnTo: string | null): string {
    return authPathFor("LOGIN", returnTo);
}

/** the bar's sign-in link, preserving an accepted return target on sign-in pages */
export function signInPathFor(pathname: string, search: string): string {
    if (signInRoute(pathname))
        return loginPathFor(new URLSearchParams(search).get("next"));
    return loginPathFor(`${pathname}${search}`);
}
