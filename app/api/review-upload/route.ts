import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { clientIp, rateLimit } from "@/app/lib/rateLimit";
import { tooManyRequests } from "@/app/lib/tooManyRequests";

const IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
  "image/avif",
  "image/tiff",
];

const VIDEO_TYPES = [
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "video/x-m4v",
  "video/3gpp",
  "video/3gpp2",
];

function kindFromPayload(raw: string | null): "image" | "video" | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { kind?: unknown };
    if (parsed.kind === "image" || parsed.kind === "video") return parsed.kind;
  } catch {
    /* payload is optional metadata */
  }
  return null;
}

export async function POST(request: Request) {
  const limited = rateLimit(`review-upload:${clientIp(request)}`, 20, 10 * 60 * 1000);
  if (!limited.ok) return tooManyRequests(limited.retryAfterSec);

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json({ error: "blob unavailable" }, { status: 503 });
  }

  const body = (await request.json()) as HandleUploadBody;
  try {
    const json = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const kind = kindFromPayload(clientPayload);
        const safePath =
          pathname.startsWith("reviews/") &&
          !pathname.includes("..") &&
          /^reviews\/[a-zA-Z0-9._/-]+$/.test(pathname);
        if (!safePath || !kind) {
          throw new Error("Некорректный файл отзыва.");
        }
        return {
          allowedContentTypes: kind === "video" ? VIDEO_TYPES : IMAGE_TYPES,
          addRandomSuffix: true,
          cacheControlMaxAge: 60 * 60 * 24 * 365,
        };
      },
    });
    return NextResponse.json(json);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Не удалось загрузить файл." },
      { status: 400 },
    );
  }
}
