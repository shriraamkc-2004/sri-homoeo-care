import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

const SubscribeBodySchema = z.object({
  userId: z
    .string()
    .min(3)
    .max(80)
    .regex(/^[a-zA-Z0-9_-]+$/),
  deviceLabel: z.string().min(2).max(120).default("Mobile Device"),
  channel: z.enum(["web_push", "service_worker_local"]).default("service_worker_local"),
  subscription: z
    .object({
      endpoint: z.string().url().max(2048),
      keys: z.object({
        p256dh: z.string().min(16).max(512),
        auth: z.string().min(8).max(256),
      }),
    })
    .optional(),
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Route = (createFileRoute as any)("/api/push/subscribe")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const [{ getVapidPublicConfig, listUserPushSubscriptions }, { extractBearerSession }] =
          await Promise.all([
            import("@/lib/push-scheduler-engine"),
            import("@/lib/server-clinic-db"),
          ]);
        const session = extractBearerSession(request);
        if (!session) {
          return new Response(JSON.stringify({ ok: false, error: "Authentication required." }), {
            status: 401,
            headers: JSON_HEADERS,
          });
        }
        const url = new URL(request.url);
        const userId = url.searchParams.get("userId")?.trim() ?? "";
        const validUserId = /^[a-zA-Z0-9_-]{3,80}$/.test(userId) ? userId : null;
        if (validUserId && session.role === "patient" && session.userId !== validUserId) {
          return new Response(JSON.stringify({ ok: false, error: "Forbidden." }), {
            status: 403,
            headers: JSON_HEADERS,
          });
        }
        const vapid = getVapidPublicConfig();

        return new Response(
          JSON.stringify({
            ok: true,
            vapidConfigured: vapid.configured,
            vapidPublicKey: vapid.publicKey,
            subscriptions: validUserId ? listUserPushSubscriptions(validUserId) : [],
          }),
          { status: 200, headers: JSON_HEADERS },
        );
      },

      POST: async ({ request }: { request: Request }) => {
        const [
          {
            getVapidPublicConfig,
            isSafePushEndpoint,
            upsertUserPushSubscription,
            verifySameOriginRequest,
          },
          { extractBearerSession },
        ] = await Promise.all([
          import("@/lib/push-scheduler-engine"),
          import("@/lib/server-clinic-db"),
        ]);

        if (!verifySameOriginRequest(request)) {
          return new Response(
            JSON.stringify({ ok: false, error: "Cross-origin push registration rejected." }),
            { status: 403, headers: JSON_HEADERS },
          );
        }

        const session = extractBearerSession(request);
        if (!session) {
          return new Response(JSON.stringify({ ok: false, error: "Authentication required." }), {
            status: 401,
            headers: JSON_HEADERS,
          });
        }

        let rawBody: unknown;
        try {
          rawBody = await request.json();
        } catch {
          return new Response(JSON.stringify({ ok: false, error: "Invalid JSON payload." }), {
            status: 400,
            headers: JSON_HEADERS,
          });
        }

        if (rawBody && typeof rawBody === "object" && "fcmToken" in rawBody) {
          const FcmPayloadSchema = z.object({
            fcmToken: z.string().trim().min(20).max(512),
            platform: z.enum(["android", "ios", "web"]).optional().default("android"),
            appVersionName: z.string().trim().max(32).optional().default("2.2.0"),
            appVersionCode: z.number().int().min(1).max(10000).optional().default(9),
            topics: z.array(z.string().trim().min(2).max(64)).max(10).optional(),
          });
          const fcmParsed = FcmPayloadSchema.safeParse(rawBody);
          if (!fcmParsed.success) {
            return new Response(
              JSON.stringify({ ok: false, error: "Invalid FCM registration payload." }),
              { status: 400, headers: JSON_HEADERS },
            );
          }
          return new Response(
            JSON.stringify({
              ok: true,
              channel: "fcm_android",
              fcmTokenRegistered: true,
              platform: fcmParsed.data.platform,
              appVersionName: fcmParsed.data.appVersionName,
              appVersionCode: fcmParsed.data.appVersionCode,
              topics: fcmParsed.data.topics ?? ["sri_app_updates", "sri_clinical_announcements"],
            }),
            { status: 200, headers: JSON_HEADERS },
          );
        }

        const parsed = SubscribeBodySchema.safeParse(rawBody);
        if (!parsed.success) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: "Invalid push subscription payload.",
              issues: parsed.error.issues.map((i) => i.message),
            }),
            { status: 400, headers: JSON_HEADERS },
          );
        }

        const { userId, deviceLabel, channel, subscription } = parsed.data;
        if (session.role === "patient" && session.userId !== userId) {
          return new Response(JSON.stringify({ ok: false, error: "Forbidden." }), {
            status: 403,
            headers: JSON_HEADERS,
          });
        }
        if (subscription?.endpoint && !isSafePushEndpoint(subscription.endpoint)) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: "Push subscription endpoint must be a public HTTPS push service URL.",
            }),
            { status: 400, headers: JSON_HEADERS },
          );
        }

        const saved = upsertUserPushSubscription({
          userId,
          deviceLabel,
          channel,
          endpoint: subscription?.endpoint,
          keys: subscription?.keys,
        });

        const { keys: _keys, ...publicSub } = saved;
        const vapid = getVapidPublicConfig();

        return new Response(
          JSON.stringify({
            ok: true,
            subscription: publicSub,
            vapidConfigured: vapid.configured,
          }),
          { status: 200, headers: JSON_HEADERS },
        );
      },
    },
  },
});
