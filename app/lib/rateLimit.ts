/**
 * Лимит в памяти одного инстанса. На Vercel счётчики не общие между
 * регионами и холодными стартами — этого хватает, чтобы отсечь простой
 * перебор, без Upstash. Для жёсткого лимита нужен Redis.
 */

type Bucket = { timestamps: number[] };

const buckets = new Map<string, Bucket>();

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  return ip.slice(0, 80);
}

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { ok: true } | { ok: false; retryAfterSec: number } {
  const now = Date.now();
  const bucket = buckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);
  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0] ?? now;
    buckets.set(key, bucket);
    return {
      ok: false,
      retryAfterSec: Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000)),
    };
  }
  bucket.timestamps.push(now);
  buckets.set(key, bucket);
  if (buckets.size > 4000) {
    for (const [k, value] of buckets) {
      if (value.timestamps.every((t) => now - t >= windowMs)) buckets.delete(k);
      if (buckets.size <= 3000) break;
    }
  }
  return { ok: true };
}
