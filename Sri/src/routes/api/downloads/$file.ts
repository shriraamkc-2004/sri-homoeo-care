import { createFileRoute } from "@tanstack/react-router";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Route = (createFileRoute as any)("/api/downloads/$file")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: { file: string } }) => {
        if (!params.file.toLowerCase().endsWith(".apk")) {
          return new Response(
            JSON.stringify({ ok: false, error: "Unsupported download artifact." }),
            {
              status: 404,
              headers: { "content-type": "application/json; charset=utf-8" },
            },
          );
        }
        const { serveApkResponse } = await import("@/lib/apk-download");
        return serveApkResponse(request, "GET");
      },
      HEAD: async ({ request, params }: { request: Request; params: { file: string } }) => {
        if (!params.file.toLowerCase().endsWith(".apk")) {
          return new Response(null, { status: 404 });
        }
        const { serveApkResponse } = await import("@/lib/apk-download");
        return serveApkResponse(request, "HEAD");
      },
    },
  },
});
