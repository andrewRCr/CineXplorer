/** shared site and API addresses for browser requests */
const directViteOrigin =
    import.meta.env.DEV &&
    typeof window !== "undefined" &&
    window.location.origin === "http://localhost:5173"
        ? window.location.origin
        : undefined;

export const siteOrigin =
    directViteOrigin || import.meta.env.VITE_BASE_URL || window.location.origin;
export const apiBaseUrl = directViteOrigin
    ? `${directViteOrigin}/api`
    : import.meta.env.VITE_BASE_API_URL || `${siteOrigin}/api`;
