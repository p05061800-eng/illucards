import { NextResponse } from "next/server";
import {
  reviewDeniedReason,
  reviewEligibilityFromRequest,
  reviewNicknameForUser,
  reviewUserIdFromRequest,
} from "@/app/lib/reviewEligibility";
import {
  appendUserReview,
  deleteUserReview,
  isAllowedReviewImageUrl,
  isAllowedReviewVideoUrl,
  readUserReviews,
  type UserReviewEntry,
} from "@/app/lib/userReviews";
import { clientIp, rateLimit } from "@/app/lib/rateLimit";
import { tooManyRequests } from "@/app/lib/tooManyRequests";

const MAX_REVIEW_IMAGES = 8;
const MAX_REVIEW_VIDEOS = 5;

function publicReview(entry: UserReviewEntry, viewerId: number | null) {
  const { userId, ...rest } = entry;
  return {
    ...rest,
    mine: viewerId != null && userId === viewerId,
  };
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const viewerId = reviewUserIdFromRequest(req);
  if (searchParams.get("eligibility") === "1") {
    const cardId = searchParams.get("cardId")?.trim() ?? "";
    const reason = reviewDeniedReason(await reviewEligibilityFromRequest(req), cardId);
    const nickname = viewerId != null ? await reviewNicknameForUser(viewerId) : null;
    return NextResponse.json({ canReview: reason == null, reason, nickname });
  }
  const cardId = searchParams.get("cardId")?.trim() ?? "";
  let list = await readUserReviews();
  if (cardId) {
    list = list.filter((r) => r.cardId === cardId);
  }
  list = [...list].sort((a, b) => b.date.localeCompare(a.date));
  return NextResponse.json({ reviews: list.map((entry) => publicReview(entry, viewerId)) });
}

export async function POST(req: Request) {
  const limited = rateLimit(`review:${clientIp(req)}`, 8, 60 * 60 * 1000);
  if (!limited.ok) return tooManyRequests(limited.retryAfterSec);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Неверный JSON" }, { status: 400 });
  }
  const o = body as {
    cardId?: unknown;
    rating?: unknown;
    text?: unknown;
    images?: unknown;
    videos?: unknown;
  };

  const cardId = typeof o.cardId === "string" ? o.cardId.trim() : "";
  const text = typeof o.text === "string" ? o.text.trim() : "";
  const rating = Number(o.rating);
  const userId = reviewUserIdFromRequest(req);

  const denied = reviewDeniedReason(await reviewEligibilityFromRequest(req), cardId);
  if (denied || userId == null) {
    return NextResponse.json({ error: denied ?? "Войдите в аккаунт." }, { status: 403 });
  }
  if (text.length > 2000) {
    return NextResponse.json(
      { error: "Текст отзыва: не больше 2000 символов." },
      { status: 400 },
    );
  }
  if (
    !Number.isFinite(rating) ||
    rating < 1 ||
    rating > 5 ||
    Math.floor(rating) !== rating
  ) {
    return NextResponse.json(
      { error: "Поставьте оценку от 1 до 5." },
      { status: 400 },
    );
  }

  let images: string[] = [];
  if (o.images != null) {
    if (!Array.isArray(o.images)) {
      return NextResponse.json({ error: "Неверный формат фото." }, { status: 400 });
    }
    images = o.images
      .map((x) => String(x).trim())
      .filter((s) => s.length > 0 && isAllowedReviewImageUrl(s));
    if (images.length > MAX_REVIEW_IMAGES) {
      return NextResponse.json(
        { error: `Не более ${MAX_REVIEW_IMAGES} фотографий.` },
        { status: 400 },
      );
    }
  }

  let videos: string[] = [];
  if (o.videos != null) {
    if (!Array.isArray(o.videos)) {
      return NextResponse.json({ error: "Неверный формат видео." }, { status: 400 });
    }
    videos = o.videos
      .map((x) => String(x).trim())
      .filter((s) => s.length > 0 && isAllowedReviewVideoUrl(s));
    if (videos.length > MAX_REVIEW_VIDEOS) {
      return NextResponse.json(
        { error: `Не более ${MAX_REVIEW_VIDEOS} видео.` },
        { status: 400 },
      );
    }
  }

  try {
    const entry = await appendUserReview({
      cardId,
      author: await reviewNicknameForUser(userId),
      userId,
      rating,
      text,
      images,
      videos,
    });
    return NextResponse.json({ ok: true, review: publicReview(entry, userId) });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Не удалось сохранить отзыв." },
      { status: 500 },
    );
  }
}

export async function DELETE(req: Request) {
  const userId = reviewUserIdFromRequest(req);
  if (userId == null) {
    return NextResponse.json({ error: "Войдите в аккаунт." }, { status: 403 });
  }
  const id = new URL(req.url).searchParams.get("id")?.trim() ?? "";
  if (!id) {
    return NextResponse.json({ error: "Не указан отзыв." }, { status: 400 });
  }
  try {
    const result = await deleteUserReview(id, userId);
    if (result === "missing") {
      return NextResponse.json({ error: "Отзыв не найден." }, { status: 404 });
    }
    if (result === "forbidden") {
      return NextResponse.json({ error: "Можно удалить только свой отзыв." }, { status: 403 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Не удалось удалить отзыв." },
      { status: 500 },
    );
  }
}
