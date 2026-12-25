import sharp from "sharp";
import {
  BERSERK_REFERENCE_POSTER_DIMENSIONS,
  TMNT_REFERENCE_POSTER_DIMENSIONS,
  TRANSFORMERS_PRIME_REFERENCE_POSTER_DIMENSIONS,
} from "./cardAspectRatio";

/** Выход для лиц карточек после аплоада — 600×900 (2:3). */
export const UPLOAD_IMAGE_WIDTH = 600;
export const UPLOAD_IMAGE_HEIGHT = 900;

export async function imageBufferTo34Webp(buffer: Buffer): Promise<Buffer> {
  return sharp(buffer, { failOn: "none", animated: false })
    .rotate()
    .resize(UPLOAD_IMAGE_WIDTH, UPLOAD_IMAGE_HEIGHT, {
      fit: "cover",
      position: "attention",
    })
    .webp({ quality: 82, effort: 4, smartSubsample: true })
    .toBuffer();
}

/** Фон категории для TMNT — тот же постер 761×1024, что лицо карточки. */
export async function imageBufferToTmntPosterWebp(
  buffer: Buffer,
): Promise<Buffer> {
  const { width: w, height: h } = TMNT_REFERENCE_POSTER_DIMENSIONS;
  return sharp(buffer, { failOn: "none", animated: false })
    .rotate()
    .resize(w, h, {
      fit: "cover",
      position: "attention",
    })
    .webp({ quality: 82, effort: 4, smartSubsample: true })
    .toBuffer();
}

/** Коллекционные карточки Берсерк — кадр 596×819, арт целиком (без обрезки). */
export async function imageBufferToBerserkPosterWebp(
  buffer: Buffer,
): Promise<Buffer> {
  const { width: w, height: h } = BERSERK_REFERENCE_POSTER_DIMENSIONS;
  return sharp(buffer, { failOn: "none", animated: false })
    .rotate()
    .resize(w, h, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 1 },
    })
    .webp({ quality: 82, effort: 4, smartSubsample: true })
    .toBuffer();
}

/** Трансформеры Прайм — кадр 589×819, как скан коллекционной карточки. */
export async function imageBufferToTransformersPrimePosterWebp(
  buffer: Buffer,
): Promise<Buffer> {
  const { width: w, height: h } =
    TRANSFORMERS_PRIME_REFERENCE_POSTER_DIMENSIONS;
  return sharp(buffer, { failOn: "none", animated: false })
    .rotate()
    .resize(w, h, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 1 },
    })
    .webp({ quality: 82, effort: 4, smartSubsample: true })
    .toBuffer();
}

const LOGO_MAX_SIDE = 1600;

/** Логотипы категорий / меню: без кадрирования, вписать в квадрат по длинной стороне (как «contain»). */
export async function imageBufferLogoWebp(buffer: Buffer): Promise<Buffer> {
  return sharp(buffer, { failOn: "none", animated: false })
    .rotate()
    .resize(LOGO_MAX_SIDE, LOGO_MAX_SIDE, {
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 82, effort: 4, smartSubsample: true })
    .toBuffer();
}

const CUSTOMER_PHOTO_MAX_SIDE = 2400;

/** Фото клиента для карточки на заказ: любые пропорции, без кадрирования. */
export async function imageBufferCustomerPhotoWebp(buffer: Buffer): Promise<Buffer> {
  return sharp(buffer, { failOn: "none", animated: false })
    .rotate()
    .resize(CUSTOMER_PHOTO_MAX_SIDE, CUSTOMER_PHOTO_MAX_SIDE, {
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 85, effort: 4, smartSubsample: true })
    .toBuffer();
}

const PROMO_BANNER_MAX_W = 1920;
const PROMO_BANNER_MAX_H = 2400;

/** Плашки акций на главной: без кадрирования, вписать в 1920×2400. */
export async function imageBufferPromoBannerWebp(
  buffer: Buffer
): Promise<Buffer> {
  return sharp(buffer, { failOn: "none", animated: false })
    .rotate()
    .resize(PROMO_BANNER_MAX_W, PROMO_BANNER_MAX_H, {
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 82, effort: 4, smartSubsample: true })
    .toBuffer();
}

/** Проверка пути в public (uploads и вложенные папки, без ..). */
export function isSafeUploadPublicPath(p: string): boolean {
  const s = p.trim();
  if (s.includes("..") || s.includes("\\")) return false;
  return (
    /^\/uploads\/[a-zA-Z0-9._\/-]+$/.test(s) ||
    /^\/api\/media\/[a-zA-Z0-9._\/-]+$/.test(s)
  );
}

export function isSafeVercelBlobUrl(p: string): boolean {
  try {
    const url = new URL(p.trim());
    return (
      url.protocol === "https:" &&
      url.hostname.endsWith(".public.blob.vercel-storage.com") &&
      !url.username &&
      !url.password &&
      !url.pathname.includes("..")
    );
  } catch {
    return false;
  }
}

export function isSafeImageUrl(p: string): boolean {
  return isSafeUploadPublicPath(p) || isSafeVercelBlobUrl(p);
}
