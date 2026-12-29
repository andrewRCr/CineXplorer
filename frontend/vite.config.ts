import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

/**
 * lets the browser keep the fonts, as the live site does. the page asks for them again whenever a style is added, and a
 * font that has to be checked each time leaves its text in the fallback for a moment, which moves the page
 */
const keepFonts: Plugin = {
    name: "keep-fonts",
    configureServer(server) {
        server.middlewares.use((request, response, next) => {
            if (/\.woff2(?:\?|$)/.test(request.url ?? ""))
                response.setHeader("Cache-Control", "max-age=3600");
            next();
        });
    },
};

export default defineConfig({
    base: "/", // ensure all paths are root-relative
    plugins: [react(), keepFonts],
    resolve: {
        tsconfigPaths: true,
        conditions: ["import", "module", "browser", "default"],
        mainFields: ["browser", "module", "main"],
        extensions: [
            ".mjs",
            ".js",
            ".mts",
            ".ts",
            ".jsx",
            ".tsx",
            ".json",
            ".d.ts",
        ],
    },
    server: {
        watch: {
            usePolling: true,
        },
        host: "0.0.0.0", // needed for the Docker Container port mapping to work
        strictPort: true,
        port: 5173,
        // HTTPS is intentionally disabled - TLS termination happens at Caddy (edge proxy).
        // this is standard practice: single TLS layer at the edge, HTTP between internal services.
        // frontend certs are mounted but not used (available if architecture changes).
        // https: {
        //  key: "/certs/frontend/key.pem",
        //  cert: "/certs/frontend/cert.pem",
        // },
        // Vite's default host and CORS checks stay on: Caddy forwards Host: localhost,
        // and the page origin is https://localhost:8444
    },
});
