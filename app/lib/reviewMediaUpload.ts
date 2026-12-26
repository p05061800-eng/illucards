const PHOTO_MAX_SIDE = 2400;

function isVideoFile(file: File): boolean {
  const name = file.name.trim().toLowerCase();
  return (
    file.type === "video/mp4" ||
    file.type === "video/quicktime" ||
    file.type === "video/webm" ||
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
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/jpeg", 0.86);
    });
    if (!blob || blob.size < 1) return file;
    const base = file.name.replace(/\.[^.]+$/, "") || "photo";
    return new File([blob], `${base}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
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
    const blob = await upload(`reviews/${kind}.${ext}`, file, {
      access: "public",
      handleUploadUrl: "/api/review-upload",
      clientPayload: JSON.stringify({ kind }),
      contentType: file.type || (kind === "video" ? "video/mp4" : "image/jpeg"),
      multipart: file.size > 4 * 1024 * 1024,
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
  const data = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !data.url) throw new Error(data.error ?? "Не удалось загрузить файл");
  return data.url;
}

export async function uploadReviewPhoto(file: File): Promise<string> {
  const prepared = await prepareReviewPhoto(file);
  try {
    return await uploadViaRoute(prepared, "/api/upload", "review");
  } catch (routeError) {
    const blobUrl = await uploadViaBlob(prepared, "image");
    if (blobUrl) return blobUrl;
    if (prepared !== file) {
      const originalBlob = await uploadViaBlob(file, "image");
      if (originalBlob) return originalBlob;
    }
    throw routeError instanceof Error ? routeError : new Error("Не удалось загрузить фото");
  }
}

export async function uploadReviewVideo(file: File): Promise<string> {
  if (!isReviewVideoFile(file)) {
    throw new Error("Можно прикрепить видео MP4.");
  }
  const blobUrl = await uploadViaBlob(file, "video");
  if (blobUrl) return blobUrl;
  return uploadViaRoute(file, "/api/upload-video");
}
