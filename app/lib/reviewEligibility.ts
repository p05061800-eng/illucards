import { getOrder, listOrdersForUser } from "@/app/lib/ordersStore";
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
  const orders = await listOrdersForUser(userId);
  const delivered = orders.filter((o) => o.status === "delivered");
  const deliveredCardIds = new Set<string>();
  for (const summary of delivered) {
    const record = await getOrder(summary.id);
    const items = record?.items ?? summary.lines ?? [];
    for (const item of items) {
      const id = item.id?.trim();
      if (id) deliveredCardIds.add(id);
    }
  }
  return { signedIn: true, hasDelivered: delivered.length > 0, deliveredCardIds };
}

export function reviewEligibilityFromRequest(req: Request): Promise<ReviewEligibility> {
  const cookie = req.headers
    .get("cookie")
    ?.split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${COOKIE_TELEGRAM_USER_ID}=`));
  const raw = cookie ? decodeURIComponent(cookie.slice(COOKIE_TELEGRAM_USER_ID.length + 1)) : undefined;
  return reviewEligibilityForUser(reviewUserIdFromCookie(raw));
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
