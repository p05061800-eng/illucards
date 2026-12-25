/** Vercel режет тело запроса около 4.5 МБ, поэтому крупное фото сжимаем до отправки. */
const MAX_UPLOAD_BYTES = 3_400_000;
const MAX_SIDE = 2400;

/** Файловый диалог админки: фото с телефона и редкие форматы, не только JPG/PNG. */
export const ADMIN_IMAGE_ACCEPT =
  "image/*,.jpg,.jpeg,.jfif,.png,.webp,.gif,.bmp,.tif,.tiff,.avif,.heic,.heif,.svg";

function looksLikeImage(file: File): boolean {
  const type = file.type.trim().toLowerCase();
  if (type.startsWith("image/")) return true;
  if (type && type !== "application/octet-stream") return false;
  return /\.(jpe?g|png|webp|gif|bmp|tiff?|avif|heic|heif|svg|ico)$/i.test(file.name);
}

/** BMP и ICO браузер открывает, а sharp на сервере часто нет — перекодируем заранее. */
function needsBrowserRaster(file: File): boolean {
  const type = file.type.trim().toLowerCase();
  const name = file.name.trim().toLowerCase();
  return (
    type === "image/bmp" ||
    type === "image/x-ms-bmp" ||
    type === "image/x-icon" ||
    type === "image/vnd.microsoft.icon" ||
    name.endsWith(".bmp") ||
    name.endsWith(".ico")
  );
}

function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Не удалось подготовить изображение."));
      },
      "image/png",
    );
  });
}

function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Не удалось сжать изображение."));
      },
      "image/jpeg",
      quality,
    );
  });
}

async function decodeImage(file: File): Promise<ImageBitmap> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch {
      /* Safari и часть браузеров не открывают HEIC через createImageBitmap. */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("decode"));
      img.src = url;
    });
    return await createImageBitmap(image);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function drawScaled(bitmap: ImageBitmap, maxSide: number): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height, 1));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Не удалось подготовить изображение.");
  ctx.drawImage(bitmap, 0, 0, width, height);
  return canvas;
}

/** Готовит любой снимок к загрузке: обычные файлы до лимита уходят как есть, крупные сжимаются. */
export async function prepareAdminImage(file: File): Promise<File> {
  if (!looksLikeImage(file)) {
    throw new Error("Выберите файл изображения.");
  }
  const raster = needsBrowserRaster(file);
  if (!raster && file.size > 0 && file.size <= MAX_UPLOAD_BYTES) {
    return file;
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await decodeImage(file);
  } catch {
    if (!raster && file.size > 0 && file.size <= MAX_UPLOAD_BYTES) return file;
    throw new Error(
      "Этот файл браузер не открыл. Сохраните фото как JPG или PNG и загрузите снова.",
    );
  }

  try {
    const base = file.name.replace(/\.[^.]+$/, "") || "photo";
    if (raster && file.size <= MAX_UPLOAD_BYTES) {
      const canvas = drawScaled(bitmap, Math.max(bitmap.width, bitmap.height, 1));
      const blob = await canvasToPng(canvas);
      if (blob.size <= MAX_UPLOAD_BYTES) {
        return new File([blob], `${base}.png`, { type: "image/png" });
      }
    }
    let side = MAX_SIDE;
    let quality = 0.86;
    for (let attempt = 0; attempt < 8; attempt++) {
      const canvas = drawScaled(bitmap, side);
      const blob = await canvasToJpeg(canvas, quality);
      if (blob.size <= MAX_UPLOAD_BYTES) {
        return new File([blob], `${base}.jpg`, { type: "image/jpeg" });
      }
      if (quality > 0.62) quality -= 0.08;
      else side = Math.round(side * 0.82);
    }
  } finally {
    bitmap.close();
  }

  throw new Error("Не удалось сжать изображение до размера, который принимает сайт.");
}
