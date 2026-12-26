import type { Metadata } from "next";
import { cookies } from "next/headers";
import { loadCatalogCards } from "@/app/lib/loadCatalogCards";
import { reviewUserIdFromCookie } from "@/app/lib/reviewEligibility";
import { COOKIE_TELEGRAM_USER_ID } from "@/app/lib/telegramUserIdentity";
import { readUserReviews } from "@/app/lib/userReviews";
import { ReviewsPage, type SiteReview } from "@/components/reviews/ReviewsPage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Отзывы — IlluCards",
  description: "Отзывы покупателей о карточках IlluCards",
  alternates: { canonical: "https://www.illucards.by/reviews" },
};

export default async function ReviewsRoute() {
  const raw = await readUserReviews().catch(() => []);
  const cards = raw.some((r) => r.cardId)
    ? await loadCatalogCards().catch(() => [])
    : [];
  const byId = new Map(cards.map((c) => [c.id, c]));
  const viewerId = reviewUserIdFromCookie((await cookies()).get(COOKIE_TELEGRAM_USER_ID)?.value);
  const reviews: SiteReview[] = raw
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((r) => {
      const card = r.cardId ? byId.get(r.cardId) : undefined;
      const videos = [...(r.videos ?? []), ...(r.video ? [r.video] : [])];
      return {
        id: r.id,
        author: r.author.trim() || "Покупатель",
        rating: r.rating,
        text: r.text.trim(),
        date: r.date,
        images: r.images ?? [],
        videos: [...new Set(videos)],
        reply: r.reply?.trim() || "",
        cardTitle: card?.title ?? "",
        cardHref: card ? `/card/${card.id}` : "",
        mine: viewerId != null && r.userId === viewerId,
      };
    });

  return <ReviewsPage initial={reviews} />;
}
