// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// Prefer Node server for continuous VPS / PM2 hosting (Onvoroa-style).
process.env["NITRO_PRESET"] = process.env["NITRO_PRESET"] || "node-server";

export default defineConfig({
  vite: {
    server: {
      host: "0.0.0.0",
      port: 3000,
      allowedHosts: true,
      fs: {
        allow: ["..", "."],
      },
    },
    optimizeDeps: {
      exclude: ["pg", "pg-native", "pg-pool", "pg-protocol", "firebase-admin"],
    },
    ssr: {
      external: ["pg", "pg-native", "firebase-admin", "node-domexception", "worker_threads"],
    },
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    server: { entry: "server" },
  },
});
