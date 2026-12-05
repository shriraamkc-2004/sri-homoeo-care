import { createFileRoute } from "@tanstack/react-router";

const COOKIE_NAME = "shc_gfit_token";

function resolveCallbackUrl(request: Request): string {
  const configuredOrigin = (process.env["APP_URL"] ?? "").trim().replace(/\/+$/, "");
  if (configuredOrigin) {
    return `${configuredOrigin}/api/fitness/google-fit/callback`;
  }
  const reqUrl = new URL(request.url);
  return `${reqUrl.origin}/api/fitness/google-fit/callback`;
}

function renderPopupCompletionHtml(success: boolean, detail: string): string {
  const payload = JSON.stringify({
    type: success ? "GOOGLE_FIT_OAUTH_SUCCESS" : "GOOGLE_FIT_OAUTH_ERROR",
    detail,
  });
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Google Fit Connection — Sri Homoeo Care</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; padding: 2rem; color: #1f1b16; background: #faf8f3; }
      .box { max-width: 420px; margin: 2rem auto; padding: 1.5rem; border: 1px solid #d6cfc2; border-radius: 10px; background: #ffffff; }
    </style>
  </head>
  <body>
    <div class="box">
      <h2>${success ? "Google Fit Connected" : "Google Fit Authorization Incomplete"}</h2>
      <p>${detail.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>
      <p>This window will close automatically.</p>
    </div>
    <script>
      if (window.opener) {
        window.opener.postMessage(${payload}, "*");
        window.close();
      } else {
        window.location.href = "/";
      }
    </script>
  </body>
</html>`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Route = (createFileRoute as any)("/api/fitness/google-fit/callback")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const url = new URL(request.url);
        const errorParam = url.searchParams.get("error");
        const code = url.searchParams.get("code");

        if (errorParam || !code) {
          return new Response(
            renderPopupCompletionHtml(
              false,
              errorParam ? `Google returned: ${errorParam}` : "Missing authorization code.",
            ),
            {
              status: 400,
              headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
            },
          );
        }

        const clientId = (process.env["GOOGLE_FIT_CLIENT_ID"] ?? "").trim();
        const clientSecret = (process.env["GOOGLE_FIT_CLIENT_SECRET"] ?? "").trim();
        const callbackUrl = resolveCallbackUrl(request);

        if (!clientId || !clientSecret) {
          return new Response(
            renderPopupCompletionHtml(false, "Google Fit OAuth credentials are not configured."),
            {
              status: 500,
              headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
            },
          );
        }

        try {
          const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
            method: "POST",
            headers: { "content-type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
              code,
              client_id: clientId,
              client_secret: clientSecret,
              redirect_uri: callbackUrl,
              grant_type: "authorization_code",
            }),
          });

          const tokenData = (await tokenRes.json()) as {
            access_token?: string;
            expires_in?: number;
            error_description?: string;
          };

          if (!tokenRes.ok || !tokenData.access_token) {
            return new Response(
              renderPopupCompletionHtml(
                false,
                tokenData.error_description ?? "Token exchange failed with Google OAuth.",
              ),
              {
                status: 400,
                headers: {
                  "content-type": "text/html; charset=utf-8",
                  "cache-control": "no-store",
                },
              },
            );
          }

          const maxAge = Math.min(3600, Number(tokenData.expires_in ?? 3500));
          const cookieHeader = `${COOKIE_NAME}=${encodeURIComponent(tokenData.access_token)}; HttpOnly; Secure; SameSite=None; Path=/; Max-Age=${maxAge}`;

          return new Response(
            renderPopupCompletionHtml(
              true,
              "Your Google Fit account is linked. Syncing your recent daily health metrics now.",
            ),
            {
              status: 200,
              headers: {
                "content-type": "text/html; charset=utf-8",
                "cache-control": "no-store",
                "set-cookie": cookieHeader,
              },
            },
          );
        } catch (err) {
          const message = err instanceof Error ? err.message : "Unexpected OAuth callback error.";
          return new Response(renderPopupCompletionHtml(false, message), {
            status: 500,
            headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
          });
        }
      },
    },
  },
});
