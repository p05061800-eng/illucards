const PHOTO_MAX_SIDE = 2400;

function isVideoFile(file: File): boolean {
  const name = file.name.trim().toLowerCase();
  const type = file.type.trim().toLowerCase();
  return (
    type.startsWith("video/") ||
    name.endsWith(".mp4") ||
    name.endsWith(".m4v") ||
    name.endsWith(".mov") ||
    name.endsWith(".webm")
  );
}

export function isReviewVideoFile(file: File): boolean {
  return isVideoFile(file);
}

export function isReviewImageFile(file: File): boolean {
  if (file.type.startsWith("image/")) return true;
  return /\.(jpe?g|png|webp|gif|heic|heif|avif|tiff?)$/i.test(file.name);
}

function fileExt(file: File, fallback: string): string {
  const fromName = file.name.trim().toLowerCase().split(".").pop() ?? "";
  if (/^[a-z0-9]{2,5}$/.test(fromName)) return fromName;
  return fallback;
}

function videoContentType(file: File): string {
  const ext = fileExt(file, "mp4");
  if (ext === "mov") return "video/quicktime";
  if (ext === "webm") return "video/webm";
  if (ext === "m4v") return "video/x-m4v";
  return "video/mp4";
}

/**
 * Safari не отправляет файл с кириллицей в имени и иногда шлёт пустое тело
 * для файла с диска. Копия в памяти с латинским именем обходит оба сбоя.
 */
async function memoryUploadFile(file: File, name: string, type: string): Promise<File> {
  const bytes = await file.arrayBuffer();
  return new File([bytes], name, { type: type || file.type || "application/octet-stream" });
}

export function reviewUploadErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (/did not match the expected pattern/i.test(message)) {
    return "Не удалось отправить файл. Попробуйте ещё раз.";
  }
  return message.trim() || "Не удалось отправить отзыв.";
}

async function readJsonResponse(res: Response): Promise<{ url?: string; error?: string }> {
  const text = await res.text();
  if (!text.trim()) return {};
  try {
    return JSON.parse(text) as { url?: string; error?: string };
  } catch {
    return {};
  }
}

/** Сжимает фото для отправки, исходный размер файла при этом не важен. */
export async function prepareReviewPhoto(file: File): Promise<File> {
  if (!isReviewImageFile(file)) {
    throw new Error("Можно прикрепить фото.");
  }
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return memoryUploadFile(file, "photo.jpg", "image/jpeg");
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/jpeg", 0.86);
    });
    if (!blob || blob.size < 1) return memoryUploadFile(file, "photo.jpg", file.type || "image/jpeg");
    return new File([blob], "photo.jpg", { type: "image/jpeg" });
  } catch {
    return memoryUploadFile(file, `photo.${fileExt(file, "jpg")}`, file.type || "image/jpeg");
  }
}

async function uploadViaBlob(file: File, kind: "image" | "video"): Promise<string | null> {
  try {
    const { upload } = await import("@vercel/blob/client");
    const ext =
      kind === "video"
        ? file.name.toLowerCase().endsWith(".mov")
          ? "mov"
          : file.name.toLowerCase().endsWith(".webm")
            ? "webm"
            : "mp4"
        : "jpg";
    const contentType = kind === "video" ? videoContentType(file) : file.type || "image/jpeg";
    const ready = await memoryUploadFile(file, `${kind}.${ext}`, contentType);
    const blob = await upload(`reviews/${kind}.${ext}`, ready, {
      access: "public",
      handleUploadUrl: "/api/review-upload",
      clientPayload: JSON.stringify({ kind }),
      contentType,
      multipart: ready.size > 4 * 1024 * 1024,
    });
    return blob.url || null;
  } catch {
    return null;
  }
}

async function uploadViaRoute(
  file: File,
  endpoint: "/api/upload" | "/api/upload-video",
  purpose?: string,
): Promise<string> {
  const fd = new FormData();
  fd.set("file", file);
  if (purpose) fd.set("purpose", purpose);
  const res = await fetch(endpoint, { method: "POST", body: fd, credentials: "include" });
  const data = await readJsonResponse(res);
  if (!res.ok || !data.url) {
    throw new Error(
      data.error ??
        (res.status === 413
          ? "Файл слишком большой. Попробуйте видео покороче."
          : "Не удалось загрузить файл"),
    );
  }
  return data.url;
}

export async function uploadReviewPhoto(file: File): Promise<string> {
  const prepared = await prepareReviewPhoto(file);
  try {
    return await uploadViaRoute(prepared, "/api/upload", "review");
  } catch (routeError) {
    const blobUrl = await uploadViaBlob(prepared, "image");
    if (blobUrl) return blobUrl;
    throw new Error(reviewUploadErrorMessage(routeError));
  }
}

export async function uploadReviewVideo(file: File): Promise<string> {
  if (!isReviewVideoFile(file)) {
    throw new Error("Можно прикрепить видео MP4.");
  }
  const contentType = videoContentType(file);
  const ext = contentType === "video/quicktime" ? "mov" : contentType === "video/webm" ? "webm" : "mp4";
  const ready = await memoryUploadFile(file, `video.${ext}`, contentType);
  const blobUrl = await uploadViaBlob(ready, "video");
  if (blobUrl) return blobUrl;
  return uploadViaRoute(ready, "/api/upload-video");
}
