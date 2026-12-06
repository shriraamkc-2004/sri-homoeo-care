import { createFileRoute } from "@tanstack/react-router";

const COOKIE_NAME = "shc_gfit_token";
const STATE_COOKIE_NAME = "shc_gfit_oauth_state";

function resolveCallbackUrl(request: Request): string {
  const configuredOrigin = (process.env["APP_URL"] ?? "").trim().replace(/\/+$/, "");
  if (configuredOrigin) {
    return `${configuredOrigin}/api/fitness/google-fit/callback`;
  }
  const reqUrl = new URL(request.url);
  return `${reqUrl.origin}/api/fitness/google-fit/callback`;
}

function readCookieValue(request: Request, name: string): string | null {
  const cookieHeader = request.headers.get("cookie") ?? "";
  for (const part of cookieHeader.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name && rest.length > 0) {
      try {
        return decodeURIComponent(rest.join("="));
      } catch {
        return null;
      }
    }
  }
  return null;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeJsonForInlineScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

async function timingSafeStateMatch(
  expected: string | null,
  received: string | null,
): Promise<boolean> {
  if (!expected || !received) return false;
  const { timingSafeEqual } = await import("node:crypto");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(received, "utf8");
  if (a.length !== b.length || a.length < 16) return false;
  return timingSafeEqual(a, b);
}

function renderPopupCompletionHtml(success: boolean, detail: string): string {
  const safeDetail = detail.slice(0, 200);
  const payload = safeJsonForInlineScript({
    type: success ? "GOOGLE_FIT_OAUTH_SUCCESS" : "GOOGLE_FIT_OAUTH_ERROR",
    detail: safeDetail,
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
      <p>${escapeHtml(safeDetail)}</p>
      <p>This window will close automatically.</p>
    </div>
    <script>
      if (window.opener) {
        window.opener.postMessage(${payload}, window.location.origin);
        window.close();
      } else {
        window.location.href = "/";
      }
    </script>
  </body>
</html>`;
}

const CLEAR_STATE_COOKIE = `${STATE_COOKIE_NAME}=; HttpOnly; Secure; SameSite=None; Partitioned; Path=/api/fitness/google-fit; Max-Age=0`;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Route = (createFileRoute as any)("/api/fitness/google-fit/callback")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const url = new URL(request.url);
        const errorParam = url.searchParams.get("error");
        const code = url.searchParams.get("code");
        const receivedState = url.searchParams.get("state");
        const expectedState = readCookieValue(request, STATE_COOKIE_NAME);

        if (errorParam || !code) {
          const safeErrorCode = errorParam
            ? errorParam.replace(/[^A-Za-z0-9_.-]/g, "").slice(0, 64)
            : "";
          return new Response(
            renderPopupCompletionHtml(
              false,
              safeErrorCode
                ? `Google authorization returned: ${safeErrorCode}`
                : "Missing authorization code.",
            ),
            {
              status: 400,
              headers: {
                "content-type": "text/html; charset=utf-8",
                "cache-control": "no-store",
                "set-cookie": CLEAR_STATE_COOKIE,
              },
            },
          );
        }

        if (!(await timingSafeStateMatch(expectedState, receivedState))) {
          return new Response(
            renderPopupCompletionHtml(
              false,
              "Invalid or expired OAuth state. Please restart Google Fit connection.",
            ),
            {
              status: 400,
              headers: {
                "content-type": "text/html; charset=utf-8",
                "cache-control": "no-store",
                "set-cookie": CLEAR_STATE_COOKIE,
              },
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
              headers: {
                "content-type": "text/html; charset=utf-8",
                "cache-control": "no-store",
                "set-cookie": CLEAR_STATE_COOKIE,
              },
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
            signal: AbortSignal.timeout(15_000),
          });

          const tokenData = (await tokenRes.json().catch(() => ({}))) as {
            access_token?: string;
            expires_in?: number;
            error_description?: string;
          };

          if (!tokenRes.ok || !tokenData.access_token) {
            return new Response(
              renderPopupCompletionHtml(
                false,
                "Token exchange failed with Google OAuth. Please try connecting again.",
              ),
              {
                status: 400,
                headers: {
                  "content-type": "text/html; charset=utf-8",
                  "cache-control": "no-store",
                  "set-cookie": CLEAR_STATE_COOKIE,
                },
              },
            );
          }

          const maxAge = Math.min(3600, Math.max(60, Number(tokenData.expires_in ?? 3500)));
          const cookieHeader = `${COOKIE_NAME}=${encodeURIComponent(tokenData.access_token)}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${maxAge}`;

          const headers = new Headers({
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store",
          });
          headers.append("set-cookie", CLEAR_STATE_COOKIE);
          headers.append("set-cookie", cookieHeader);

          return new Response(
            renderPopupCompletionHtml(
              true,
              "Your Google Fit account is linked. Syncing your recent daily health metrics now.",
            ),
            {
              status: 200,
              headers,
            },
          );
        } catch {
          return new Response(
            renderPopupCompletionHtml(false, "Unexpected OAuth callback error. Please try again."),
            {
              status: 500,
              headers: {
                "content-type": "text/html; charset=utf-8",
                "cache-control": "no-store",
                "set-cookie": CLEAR_STATE_COOKIE,
              },
            },
          );
        }
      },
    },
  },
});
