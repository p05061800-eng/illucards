import type { Metadata } from "next";
import { loadCatalogCards } from "@/app/lib/loadCatalogCards";
import { readUserReviews } from "@/app/lib/userReviews";
import { ReviewsPage, type SiteReview } from "@/components/reviews/ReviewsPage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Отзывы — IlluCards",
  description: "Отзывы покупателей о карточках IlluCards",
  alternates: { canonical: "https://www.illucards.by/reviews" },
};

/** Тестовые записи вида «кпекн» не показываем. */
const MIN_TEXT = 5;

export default async function ReviewsRoute() {
  const raw = await readUserReviews().catch(() => []);
  const cards = raw.some((r) => r.cardId)
    ? await loadCatalogCards().catch(() => [])
    : [];
  const byId = new Map(cards.map((c) => [c.id, c]));
  const reviews: SiteReview[] = raw
    .filter((r) => r.text.trim().length >= MIN_TEXT)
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
      };
    });

  return <ReviewsPage initial={reviews} />;
}
