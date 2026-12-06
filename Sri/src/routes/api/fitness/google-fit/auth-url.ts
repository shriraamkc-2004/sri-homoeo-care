import { createFileRoute } from "@tanstack/react-router";

const STATE_COOKIE_NAME = "shc_gfit_oauth_state";

const GOOGLE_FIT_SCOPES = [
  "https://www.googleapis.com/auth/fitness.activity.read",
  "https://www.googleapis.com/auth/fitness.sleep.read",
  "https://www.googleapis.com/auth/fitness.heart_rate.read",
].join(" ");

function resolveCallbackUrl(request: Request): string {
  const configuredOrigin = (process.env["APP_URL"] ?? "").trim().replace(/\/+$/, "");
  if (configuredOrigin) {
    return `${configuredOrigin}/api/fitness/google-fit/callback`;
  }
  const reqUrl = new URL(request.url);
  return `${reqUrl.origin}/api/fitness/google-fit/callback`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Route = (createFileRoute as any)("/api/fitness/google-fit/auth-url")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const clientId = (process.env["GOOGLE_FIT_CLIENT_ID"] ?? "").trim();
        const clientSecret = (process.env["GOOGLE_FIT_CLIENT_SECRET"] ?? "").trim();
        const callbackUrl = resolveCallbackUrl(request);

        if (!clientId || !clientSecret) {
          return new Response(
            JSON.stringify({
              configured: false,
              callbackUrl,
              requiredEnvVars: ["GOOGLE_FIT_CLIENT_ID", "GOOGLE_FIT_CLIENT_SECRET"],
              message:
                "Set GOOGLE_FIT_CLIENT_ID and GOOGLE_FIT_CLIENT_SECRET in environment variables and register the callback URL in Google Cloud Console.",
            }),
            {
              status: 200,
              headers: {
                "content-type": "application/json; charset=utf-8",
                "cache-control": "no-store",
              },
            },
          );
        }

        // Issue a cryptographically random OAuth state token bound to an HttpOnly cookie to prevent OAuth CSRF
        const { randomBytes } = await import("node:crypto");
        const oauthState = randomBytes(24).toString("base64url");
        const stateCookie = `${STATE_COOKIE_NAME}=${encodeURIComponent(oauthState)}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/api/fitness/google-fit; Max-Age=600`;

        const params = new URLSearchParams({
          client_id: clientId,
          redirect_uri: callbackUrl,
          response_type: "code",
          scope: GOOGLE_FIT_SCOPES,
          access_type: "offline",
          include_granted_scopes: "true",
          prompt: "consent",
          state: oauthState,
        });

        return new Response(
          JSON.stringify({
            configured: true,
            callbackUrl,
            url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
          }),
          {
            status: 200,
            headers: {
              "content-type": "application/json; charset=utf-8",
              "cache-control": "no-store",
              "set-cookie": stateCookie,
            },
          },
        );
      },
    },
  },
});
