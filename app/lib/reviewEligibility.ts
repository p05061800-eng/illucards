import { listOrdersForReviewEligibility } from "@/app/lib/ordersStore";
import { findBotUserByUserId } from "@/app/lib/telegramBotUsersStore";
import { COOKIE_TELEGRAM_USER_ID } from "@/app/lib/telegramUserIdentity";

export type ReviewEligibility = {
  signedIn: boolean;
  /** Есть хотя бы один доставленный заказ. */
  hasDelivered: boolean;
  /** Карточки из доставленных заказов. */
  deliveredCardIds: Set<string>;
};

export function reviewUserIdFromCookie(cookieValue: string | undefined): number | null {
  const n = cookieValue != null ? Number(cookieValue.trim()) : NaN;
  if (!Number.isFinite(n) || n <= 0 || n > 1e12) return null;
  return Math.floor(n);
}

export async function reviewEligibilityForUser(userId: number | null): Promise<ReviewEligibility> {
  if (userId == null) {
    return { signedIn: false, hasDelivered: false, deliveredCardIds: new Set() };
  }
  const orders = await listOrdersForReviewEligibility(userId);
  const delivered = orders.filter((o) => o.status === "delivered");
  const deliveredCardIds = new Set<string>();
  for (const order of delivered) {
    for (const id of order.cardIds) deliveredCardIds.add(id);
  }
  return { signedIn: true, hasDelivered: delivered.length > 0, deliveredCardIds };
}

export function reviewUserIdFromRequest(req: Request): number | null {
  const cookie = req.headers
    .get("cookie")
    ?.split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${COOKIE_TELEGRAM_USER_ID}=`));
  const raw = cookie ? decodeURIComponent(cookie.slice(COOKIE_TELEGRAM_USER_ID.length + 1)) : undefined;
  return reviewUserIdFromCookie(raw);
}

export function reviewEligibilityFromRequest(req: Request): Promise<ReviewEligibility> {
  return reviewEligibilityForUser(reviewUserIdFromRequest(req));
}

/** Ник для отзыва: Telegram username, иначе ник из заказа, иначе id покупателя. */
export async function reviewNicknameForUser(userId: number): Promise<string> {
  const bot = await findBotUserByUserId(userId);
  const fromBot = bot?.username?.replace(/^@/, "").trim();
  if (fromBot) return fromBot;
  const orders = await listOrdersForReviewEligibility(userId);
  const fromOrder = orders.map((o) => o.username?.replace(/^@/, "").trim() ?? "").find(Boolean);
  if (fromOrder) return fromOrder;
  return `id${userId}`;
}

/** Текст отказа или null, если отзыв оставить можно. */
export function reviewDeniedReason(e: ReviewEligibility, cardId: string): string | null {
  if (!e.signedIn) return "Войдите в аккаунт: отзыв можно оставить после доставки заказа.";
  if (!e.hasDelivered) return "Отзыв можно оставить только после того, как заказ доставлен.";
  if (cardId && !e.deliveredCardIds.has(cardId)) {
    return "Отзыв об этой карточке можно оставить после доставки заказа с ней.";
  }
  return null;
}
