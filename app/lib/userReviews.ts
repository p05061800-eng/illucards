import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { redisGetText, redisRestCredentials, redisSetTextResult } from "@/app/lib/redisRest";
import { isSafeImageUrl, isSafeVercelBlobUrl } from "@/app/lib/serverImage";

const FILE = path.join(process.cwd(), "data", "user-reviews.json");
const REDIS_KEY = "illucards:user-reviews";

export type UserReviewEntry = {
  id: string;
  /** Пусто — общий отзыв о магазине (со страницы «Отзывы»). */
  cardId: string;
  /** Ответ магазина под отзывом (заполняется вручную в data/user-reviews.json). */
  reply?: string;
  author: string;
  /** Telegram user id автора. Нужен, чтобы человек мог удалить свой отзыв. */
  userId?: number;
  rating: number;
  text: string;
  /** ISO */
  date: string;
  images: string[];
  /** Устаревшее: один ролик; при чтении объединяется с `videos`. */
  video?: string | null;
  videos?: string[];
};

function isValidEntry(x: unknown): x is UserReviewEntry {
  if (!x || typeof x !== "object" || Array.isArray(x)) return false;
  const o = x as Record<string, unknown>;
  if (
    typeof o.id !== "string" ||
    o.id.length === 0 ||
    typeof o.cardId !== "string" ||
    typeof o.author !== "string" ||
    typeof o.rating !== "number" ||
    typeof o.text !== "string" ||
    typeof o.date !== "string" ||
    !Array.isArray(o.images) ||
    !o.images.every((im) => typeof im === "string")
  ) {
    return false;
  }
  if (o.video != null && typeof o.video !== "string") return false;
  if (o.reply != null && typeof o.reply !== "string") return false;
  if (o.userId != null && (typeof o.userId !== "number" || !Number.isFinite(o.userId) || o.userId <= 0)) {
    return false;
  }
  if (o.videos != null) {
    if (!Array.isArray(o.videos) || !o.videos.every((v) => typeof v === "string")) {
      return false;
    }
  }
  return true;
}

function parseReviews(raw: string): UserReviewEntry[] {
  try {
    const p = JSON.parse(raw) as unknown;
    if (!Array.isArray(p)) return [];
    return p.filter(isValidEntry);
  } catch {
    return [];
  }
}

async function readFileReviews(): Promise<UserReviewEntry[]> {
  try {
    return parseReviews(await fs.readFile(FILE, "utf-8"));
  } catch {
    return [];
  }
}

export async function readUserReviews(): Promise<UserReviewEntry[]> {
  const fromRedis = await redisGetText(REDIS_KEY);
  if (fromRedis) return parseReviews(fromRedis);
  return readFileReviews();
}

export async function writeUserReviews(entries: UserReviewEntry[]): Promise<void> {
  const text = JSON.stringify(entries, null, 2);
  const cred = redisRestCredentials();
  if (cred) {
    const redis = await redisSetTextResult(REDIS_KEY, text);
    if (!redis.ok) {
      throw new Error(redis.error || "Не удалось сохранить отзыв.");
    }
  }
  try {
    await fs.mkdir(path.dirname(FILE), { recursive: true });
    await fs.writeFile(FILE, text, "utf-8");
  } catch (error) {
    if (!cred) throw error;
  }
}

export function isAllowedReviewImageUrl(s: string): boolean {
  return isSafeImageUrl(s.trim());
}

function isReviewVideoPath(pathname: string): boolean {
  const name = pathname.split("/").pop()?.toLowerCase() ?? "";
  return /\.(mp4|m4v|mov|webm)(-[a-z0-9]+)?$/.test(name);
}

/** Ролики отзывов: локальный путь или публичный Blob, в том числе с суффиксом хранилища. */
export function isAllowedReviewVideoUrl(s: string): boolean {
  const t = s.trim();
  if (t.includes("..") || t.includes("\\")) return false;
  if (isSafeVercelBlobUrl(t)) {
    try {
      return isReviewVideoPath(new URL(t).pathname);
    } catch {
      return false;
    }
  }
  return (
    /^\/uploads\/videos\/[a-zA-Z0-9._-]+$/.test(t) ||
    /^\/api\/media\/videos\/[a-zA-Z0-9._-]+$/.test(t)
  );
}

export async function appendUserReview(data: {
  cardId: string;
  author: string;
  userId: number;
  rating: number;
  text: string;
  images: string[];
  videos: string[];
}): Promise<UserReviewEntry> {
  const all = await readUserReviews();
  const entry: UserReviewEntry = {
    id: randomUUID(),
    cardId: data.cardId.trim(),
    author: data.author.trim() || "Покупатель",
    userId: Math.floor(data.userId),
    rating: data.rating,
    text: data.text.trim(),
    date: new Date().toISOString(),
    images: data.images,
    ...(data.videos.length > 0 ? { videos: data.videos } : {}),
  };
  all.push(entry);
  await writeUserReviews(all);
  return entry;
}

export async function deleteUserReview(id: string, userId: number): Promise<"deleted" | "missing" | "forbidden"> {
  const reviewId = id.trim();
  if (!reviewId) return "missing";
  const all = await readUserReviews();
  const hit = all.find((row) => row.id === reviewId);
  if (!hit) return "missing";
  if (hit.userId !== Math.floor(userId)) return "forbidden";
  await writeUserReviews(all.filter((row) => row.id !== reviewId));
  return "deleted";
}

/** Удаление любого отзыва из админки. */
export async function deleteUserReviewById(id: string): Promise<boolean> {
  const reviewId = id.trim();
  if (!reviewId) return false;
  const all = await readUserReviews();
  const next = all.filter((row) => row.id !== reviewId);
  if (next.length === all.length) return false;
  await writeUserReviews(next);
  return true;
}
