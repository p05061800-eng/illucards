import { NextRequest, NextResponse } from "next/server";
import { rejectUnlessAdmin } from "@/app/lib/adminSession";
import { deleteUserReviewById, readUserReviews } from "@/app/lib/userReviews";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const denied = rejectUnlessAdmin(req);
  if (denied) return denied;
  const list = [...(await readUserReviews())].sort((a, b) => b.date.localeCompare(a.date));
  return NextResponse.json({
    reviews: list.map((row) => ({
      id: row.id,
      author: row.author,
      rating: row.rating,
      text: row.text,
      date: row.date,
      images: row.images ?? [],
      videos: [...(row.videos ?? []), ...(row.video ? [row.video] : [])],
    })),
  });
}

export async function DELETE(req: NextRequest) {
  const denied = rejectUnlessAdmin(req);
  if (denied) return denied;
  const id = new URL(req.url).searchParams.get("id")?.trim() ?? "";
  if (!id) {
    return NextResponse.json({ error: "Не указан отзыв." }, { status: 400 });
  }
  try {
    const deleted = await deleteUserReviewById(id);
    if (!deleted) {
      return NextResponse.json({ error: "Отзыв не найден." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Не удалось удалить отзыв." },
      { status: 500 },
    );
  }
}
