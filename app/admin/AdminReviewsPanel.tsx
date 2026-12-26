"use client";

import { useCallback, useEffect, useState } from "react";
import { adminFetch, readAdminError } from "@/app/lib/adminFetch";

type AdminReview = {
  id: string;
  author: string;
  rating: number;
  text: string;
  date: string;
  images: string[];
  videos: string[];
};

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("ru-RU", { day: "numeric", month: "short", year: "numeric" });
}

export function AdminReviewsPanel() {
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setMessage(null);
    try {
      const res = await adminFetch("/api/admin/reviews");
      if (!res.ok) {
        setMessage(await readAdminError(res, "Не удалось загрузить отзывы."));
        setReviews([]);
        return;
      }
      const data = (await res.json()) as { reviews?: AdminReview[] };
      setReviews(Array.isArray(data.reviews) ? data.reviews : []);
    } catch {
      setMessage("Не удалось загрузить отзывы.");
      setReviews([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const onDelete = useCallback(async (review: AdminReview) => {
    if (!window.confirm(`Удалить отзыв ${review.author}?`)) return;
    setPendingId(review.id);
    setMessage(null);
    try {
      const res = await adminFetch(`/api/admin/reviews?id=${encodeURIComponent(review.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setMessage(await readAdminError(res, "Не удалось удалить отзыв."));
        return;
      }
      setReviews((prev) => prev.filter((row) => row.id !== review.id));
    } catch {
      setMessage("Не удалось удалить отзыв.");
    } finally {
      setPendingId(null);
    }
  }, []);

  if (loading) {
    return (
      <div className="rounded-2xl border border-white/10 bg-black/40 px-6 py-16 text-center backdrop-blur-sm">
        <p className="font-medium text-zinc-400">Загружаем отзывы…</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-zinc-500">
          Владелец сайта может удалить любой отзыв. Покупатель удаляет только свой.
        </p>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm text-zinc-200 hover:bg-white/10"
        >
          Обновить
        </button>
      </div>
      {message ? (
        <p className="rounded-xl border border-violet-500/30 bg-violet-950/30 px-4 py-3 text-sm text-violet-100">
          {message}
        </p>
      ) : null}
      {reviews.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-black/40 px-6 py-16 text-center backdrop-blur-sm">
          <p className="font-medium text-zinc-400">Отзывов пока нет</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {reviews.map((row) => (
            <li
              key={row.id}
              className="flex flex-col gap-3 rounded-xl border border-white/10 bg-zinc-950/50 p-4 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="min-w-0">
                <p className="font-medium text-zinc-100">
                  {row.author} · {row.rating} из 5
                </p>
                <p className="mt-1 text-sm text-zinc-500">{formatDate(row.date)}</p>
                {row.text ? (
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-zinc-300">{row.text}</p>
                ) : (
                  <p className="mt-2 text-sm text-zinc-600">Без текста</p>
                )}
                {row.images.length || row.videos.length ? (
                  <p className="mt-2 text-xs text-zinc-500">
                    {row.images.length ? `фото: ${row.images.length}` : ""}
                    {row.images.length && row.videos.length ? " · " : ""}
                    {row.videos.length ? `видео: ${row.videos.length}` : ""}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                disabled={pendingId === row.id}
                onClick={() => void onDelete(row)}
                className="shrink-0 rounded-full border border-rose-400/40 bg-rose-950/40 px-5 py-2.5 text-sm font-semibold text-rose-100 hover:bg-rose-900/50 disabled:opacity-50"
              >
                {pendingId === row.id ? "Удаляем…" : "Удалить"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
