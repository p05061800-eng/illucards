import { cache } from "react";
import { promises as fs } from "fs";
import path from "path";
import type { StoredCard } from "@/app/api/cards/route";
import { parseCardsJson } from "@/app/lib/cardsJson";
import { DURABLE_JSON_KEYS } from "@/app/lib/durableJson";
import { redisGetText } from "@/app/lib/redisRest";

const CARDS_PATH = path.join(process.cwd(), "data", "cards.json");
const DELETED_CARDS_PATH = path.join(process.cwd(), "data", "deleted-card-ids.json");
const MEMO_MS = 60_000;

let memo: { at: number; cards: StoredCard[] } | null = null;
let inflight: Promise<StoredCard[]> | null = null;

export function clearCatalogCardsMemo(): void {
  memo = null;
  inflight = null;
}

async function readFileCards(): Promise<StoredCard[]> {
  try {
    const raw = await fs.readFile(CARDS_PATH, "utf-8");
    return parseCardsJson(raw);
  } catch {
    return [];
  }
}

function parseDeletedIds(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    const list = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === "object" && Array.isArray((parsed as { ids?: unknown }).ids)
        ? (parsed as { ids: unknown[] }).ids
        : [];
    return list
      .filter((id): id is string => typeof id === "string")
      .map((id) => id.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

async function readDeletedIdsFile(): Promise<string[]> {
  try {
    return parseDeletedIds(await fs.readFile(DELETED_CARDS_PATH, "utf-8"));
  } catch {
    return [];
  }
}

/** Id карточек, которые админ удалил. Нужны, чтобы git-файл не вернул их обратно. */
export async function readDeletedCardIds(): Promise<Set<string>> {
  const [fromRedis, fromFile] = await Promise.all([
    redisGetText(DURABLE_JSON_KEYS.deletedCards, "catalog"),
    readDeletedIdsFile(),
  ]);
  return new Set([...parseDeletedIds(fromRedis), ...fromFile]);
}

export async function rememberDeletedCardId(id: string): Promise<void> {
  const next = await readDeletedCardIds();
  next.add(id.trim());
  const { saveDurableJsonText } = await import("@/app/lib/durableJson");
  await saveDurableJsonText(
    DURABLE_JSON_KEYS.deletedCards,
    DELETED_CARDS_PATH,
    JSON.stringify({ ids: [...next] }, null, 2),
  );
}

/** Redis перекрывает git по id; карточки только из git (новые после деплоя) дописываются. Удалённые админом не возвращаются. */
function mergeCatalog(
  fileCards: StoredCard[],
  redisCards: StoredCard[],
  deleted: Set<string>,
): StoredCard[] {
  const keep = (card: StoredCard) => !deleted.has(card.id);
  const redis = redisCards.filter(keep);
  const file = fileCards.filter(keep);
  if (redis.length === 0) return file;
  if (file.length === 0) return redis;
  const redisIds = new Set(redis.map((c) => c.id));
  const extra = file.filter((c) => !redisIds.has(c.id));
  return extra.length === 0 ? redis : [...redis, ...extra];
}

async function readCatalogCards(): Promise<StoredCard[]> {
  const now = Date.now();
  if (memo && now - memo.at < MEMO_MS) return memo.cards;
  if (inflight) return inflight;

  inflight = (async () => {
    const [fileCards, redisRaw, deleted] = await Promise.all([
      readFileCards(),
      redisGetText(DURABLE_JSON_KEYS.cards, "catalog"),
      readDeletedCardIds(),
    ]);
    const redisCards = redisRaw ? parseCardsJson(redisRaw) : [];
    const cards = mergeCatalog(fileCards, redisCards, deleted);
    memo = { at: Date.now(), cards };
    return cards;
  })().finally(() => {
    inflight = null;
  });

  return inflight;
}

/** Только git-файл: сборка статических путей и sitemap. Витрина читает `loadCatalogCards`. */
export const loadGitCatalogCards = cache(readFileCards);

/** Один каталог на запрос (metadata + page) и не чаще раза в минуту на инстанс. */
export const loadCatalogCards = cache(readCatalogCards);
