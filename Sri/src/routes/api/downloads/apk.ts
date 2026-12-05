import { createFileRoute } from "@tanstack/react-router";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Route = (createFileRoute as any)("/api/downloads/apk")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const { serveApkResponse } = await import("@/lib/apk-download");
        return serveApkResponse(request, "GET");
      },
      HEAD: async ({ request }: { request: Request }) => {
        const { serveApkResponse } = await import("@/lib/apk-download");
        return serveApkResponse(request, "HEAD");
      },
    },
  },
});
