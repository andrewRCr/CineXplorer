import { lookup } from "node:dns";
import { existsSync, readFileSync } from "node:fs";
import { Agent } from "node:https";
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

/**
 * lets the browser keep the fonts, as the live site does. the page asks for them again whenever a style is added, and a
 * font that has to be checked each time leaves its text in the fallback for a moment, which moves the page.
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

function devProxy(mode: string) {
    const env = loadEnv(mode, process.cwd(), "DEV_PROXY_");
    const inCompose = env.DEV_PROXY_IN_COMPOSE === "true";
    const defaultTarget = "https://localhost:8444";
    const target = new URL(
        inCompose ? defaultTarget : env.DEV_PROXY_TARGET || defaultTarget,
    );
    if (
        target.protocol !== "https:" ||
        target.hostname !== "localhost" ||
        target.pathname !== "/" ||
        target.username ||
        target.password ||
        target.search ||
        target.hash
    ) {
        throw new Error("DEV_PROXY_TARGET must be an HTTPS localhost origin.");
    }

    const cert = inCompose
        ? "/certs/frontend/cert.pem"
        : new URL("../infrastructure/dev-certs/cert.pem", import.meta.url);
    const upstream = {
        target: target.origin,
        changeOrigin: true,
        agent: new Agent({
            ca: existsSync(cert) ? readFileSync(cert) : undefined,
            // inside Compose, reach Caddy by service name while keeping the localhost TLS identity
            lookup: inCompose
                ? (_hostname, options, callback) =>
                      lookup("caddy", options, callback)
                : undefined,
        }),
    };

    return { "^/(api|_allauth|accounts)([/?]|$)": upstream };
}

export default defineConfig(({ command, mode }) => ({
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
        proxy: command === "serve" ? devProxy(mode) : undefined,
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
}));
