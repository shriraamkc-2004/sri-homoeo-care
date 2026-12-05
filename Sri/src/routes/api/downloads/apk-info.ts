import { createFileRoute } from "@tanstack/react-router";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store, no-cache, must-revalidate",
};

interface CachedApkMetadata {
  mtimeMs: number;
  sizeBytes: number;
  sha256: string;
}

let cachedMeta: CachedApkMetadata | null = null;

const CURRENT_APK_VERSION_CODE = 9;
const CURRENT_APK_VERSION_NAME = "2.2.0";
const CURRENT_APK_RELEASE_NOTES =
  "Google Play Core In-App Update manager, non-intrusive update notification overlay, 'Check for updates' settings menu item, Firebase Cloud Messaging (FCM) push integration, and unified portal authentication.";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Route = (createFileRoute as any)("/api/downloads/apk-info")({
  server: {
    handlers: {
      GET: async () => {
        const [{ createHash }, { stat, readFile }, { resolve }] = await Promise.all([
          import("node:crypto"),
          import("node:fs/promises"),
          import("node:path"),
        ]);

        const candidatePaths = [
          resolve(process.cwd(), "public/downloads/homoeo-care.apk"),
          resolve(process.cwd(), ".output/public/downloads/homoeo-care.apk"),
          resolve(process.cwd(), "Sri/public/downloads/homoeo-care.apk"),
        ];

        let foundPath: string | null = null;
        let fileStat: { size: number; mtimeMs: number } | null = null;

        for (const p of candidatePaths) {
          try {
            const s = await stat(p);
            if (s.isFile() && s.size > 0) {
              foundPath = p;
              fileStat = { size: s.size, mtimeMs: s.mtimeMs };
              break;
            }
          } catch {
            // Try next candidate path
          }
        }

        if (!foundPath || !fileStat) {
          return new Response(
            JSON.stringify({
              ok: true,
              available: false,
              version: CURRENT_APK_VERSION_NAME,
              versionName: CURRENT_APK_VERSION_NAME,
              versionCode: CURRENT_APK_VERSION_CODE,
              minAndroid: "Android 7.0+ (API 24+)",
              downloadUrl: "/api/downloads/Sri-Homoeo-Care-v2.2.0.apk",
              releaseNotes: CURRENT_APK_RELEASE_NOTES,
              mandatory: false,
            }),
            { status: 200, headers: JSON_HEADERS },
          );
        }

        if (
          !cachedMeta ||
          cachedMeta.mtimeMs !== fileStat.mtimeMs ||
          cachedMeta.sizeBytes !== fileStat.size
        ) {
          const buf = await readFile(foundPath);
          const sha256 = createHash("sha256").update(buf).digest("hex");
          cachedMeta = {
            mtimeMs: fileStat.mtimeMs,
            sizeBytes: fileStat.size,
            sha256,
          };
        }

        const sizeMb = (cachedMeta.sizeBytes / (1024 * 1024)).toFixed(2);

        return new Response(
          JSON.stringify({
            ok: true,
            available: true,
            filename: "Sri-Homoeo-Care-v2.2.0.apk",
            packageId: "com.srihomeoclinic.app",
            version: CURRENT_APK_VERSION_NAME,
            versionName: CURRENT_APK_VERSION_NAME,
            versionCode: CURRENT_APK_VERSION_CODE,
            minAndroid: "Android 7.0+ (API 24+)",
            signed: true,
            sizeBytes: cachedMeta.sizeBytes,
            sizeMb,
            sha256: cachedMeta.sha256,
            downloadUrl: "/api/downloads/Sri-Homoeo-Care-v2.2.0.apk",
            directDownloadUrl: "/downloads/homoeo-care.apk",
            releaseNotes: CURRENT_APK_RELEASE_NOTES,
            mandatory: false,
            updatedAt: new Date(cachedMeta.mtimeMs).toISOString(),
          }),
          { status: 200, headers: JSON_HEADERS },
        );
      },
    },
  },
});
