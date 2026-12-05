export const APK_DOWNLOAD_FILENAME = "Sri-Homoeo-Care-v2.2.0.apk";
export const APK_CONTENT_TYPE = "application/vnd.android.package-archive";

export async function findApkFile(): Promise<{
  path: string;
  size: number;
  mtimeMs: number;
} | null> {
  const [{ stat }, { resolve }] = await Promise.all([
    import("node:fs/promises"),
    import("node:path"),
  ]);

  const candidatePaths = [
    resolve(process.cwd(), "public/downloads/homoeo-care.apk"),
    resolve(process.cwd(), ".output/public/downloads/homoeo-care.apk"),
    resolve(process.cwd(), "Sri/public/downloads/homoeo-care.apk"),
  ];

  for (const p of candidatePaths) {
    try {
      const s = await stat(p);
      if (s.isFile() && s.size > 0) {
        return { path: p, size: s.size, mtimeMs: s.mtimeMs };
      }
    } catch {
      // Try next candidate path
    }
  }

  return null;
}

export async function serveApkResponse(
  request: Request,
  method: "GET" | "HEAD",
): Promise<Response> {
  const found = await findApkFile();
  if (!found) {
    return new Response(
      JSON.stringify({ ok: false, error: "Signed Android APK is not available yet." }),
      {
        status: 404,
        headers: { "content-type": "application/json; charset=utf-8" },
      },
    );
  }

  const baseHeaders: Record<string, string> = {
    "content-type": APK_CONTENT_TYPE,
    "content-disposition": `attachment; filename="${APK_DOWNLOAD_FILENAME}"`,
    "accept-ranges": "bytes",
    "x-content-type-options": "nosniff",
    "cache-control": "no-store, no-cache, must-revalidate",
  };

  if (method === "HEAD") {
    return new Response(null, {
      status: 200,
      headers: {
        ...baseHeaders,
        "content-length": String(found.size),
      },
    });
  }

  const { readFile } = await import("node:fs/promises");
  const bytes = await readFile(found.path);
  const rangeHeader = request.headers.get("range");

  if (rangeHeader && rangeHeader.startsWith("bytes=")) {
    const [startStr, endStr] = rangeHeader.replace("bytes=", "").split("-");
    const start = Number.parseInt(startStr || "0", 10);
    const end = endStr
      ? Math.min(Number.parseInt(endStr, 10), bytes.byteLength - 1)
      : bytes.byteLength - 1;
    if (
      !Number.isNaN(start) &&
      !Number.isNaN(end) &&
      start >= 0 &&
      start <= end &&
      end < bytes.byteLength
    ) {
      const slice = bytes.subarray(start, end + 1);
      return new Response(slice, {
        status: 206,
        headers: {
          ...baseHeaders,
          "content-range": `bytes ${start}-${end}/${bytes.byteLength}`,
          "content-length": String(slice.byteLength),
        },
      });
    }
  }

  return new Response(bytes, {
    status: 200,
    headers: {
      ...baseHeaders,
      "content-length": String(bytes.byteLength),
    },
  });
}
