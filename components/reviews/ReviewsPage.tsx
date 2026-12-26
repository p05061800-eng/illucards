"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { PrivacyConsentCheckbox } from "@/app/components/PrivacyConsentCheckbox";
import {
  isReviewImageFile,
  isReviewVideoFile,
  reviewUploadErrorMessage,
  uploadReviewPhoto,
  uploadReviewVideo,
} from "@/app/lib/reviewMediaUpload";
import "./reviews.css";

export type SiteReview = {
  id: string;
  author: string;
  rating: number;
  text: string;
  date: string;
  images: string[];
  videos: string[];
  reply: string;
  cardTitle: string;
  cardHref: string;
  mine?: boolean;
};

function displayAuthor(author: string): string {
  const nick = author.trim().replace(/^@/, "");
  if (/^[A-Za-z0-9_]{5,32}$/.test(nick)) return `@${nick}`;
  return nick || "Покупатель";
}

const MAX_IMAGES = 4;

function Stars({ value, size = "sm" }: { value: number; size?: "sm" | "lg" }) {
  const full = Math.round(value);
  return (
    <span className={`ic-rv-stars is-${size}`} aria-label={`${value.toFixed(1)} из 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <i key={n} className={n <= full ? "is-on" : undefined} aria-hidden>
          ★
        </i>
      ))}
    </span>
  );
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
}

function reviewsWord(n: number): string {
  const m = n % 100;
  if (m >= 11 && m <= 14) return "отзывов";
  const k = n % 10;
  if (k === 1) return "отзыв";
  if (k >= 2 && k <= 4) return "отзыва";
  return "отзывов";
}

function ReviewGate({ onPosted }: { onPosted: (r: SiteReview) => void }) {
  const [state, setState] = useState<{ canReview: boolean; reason: string | null; nickname: string | null } | null>(null);

  useEffect(() => {
    let cancel = false;
    void fetch("/api/user-reviews?eligibility=1", { credentials: "include", cache: "no-store" })
      .then((r) => r.json())
      .then((d: { canReview?: boolean; reason?: string | null; nickname?: string | null }) => {
        if (!cancel) {
          setState({
            canReview: Boolean(d.canReview),
            reason: d.reason ?? null,
            nickname: typeof d.nickname === "string" ? d.nickname : null,
          });
        }
      })
      .catch(() => {
        if (!cancel) {
          setState({
            canReview: false,
            reason: "Не удалось проверить заказы. Обновите страницу.",
            nickname: null,
          });
        }
      });
    return () => {
      cancel = true;
    };
  }, []);

  if (state?.canReview) return <ReviewForm nickname={state.nickname} onPosted={onPosted} />;

  return (
    <section className="ic-rv-panel ic-rv-form" aria-labelledby="rv-form-title">
      <h2 id="rv-form-title" className="ic-rv-form__title">
        Оставить отзыв
      </h2>
      <p className="ic-rv-hint">
        {state == null
          ? "Проверяем ваши заказы…"
          : state.reason ?? "Отзыв можно оставить только после того, как заказ доставлен."}
      </p>
      {state && !state.canReview ? (
        <Link href="/account/orders" className="ic-rv-submit is-link">
          Мои заказы
        </Link>
      ) : null}
    </section>
  );
}

function ReviewForm({
  nickname,
  onPosted,
}: {
  nickname: string | null;
  onPosted: (r: SiteReview) => void;
}) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [text, setText] = useState("");
  const [images, setImages] = useState<File[]>([]);
  const [video, setVideo] = useState<File | null>(null);
  const [privacyOk, setPrivacyOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const onPick = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    const vids = files.filter(isReviewVideoFile);
    const imgs = files.filter(isReviewImageFile);
    if (!vids.length && !imgs.length) {
      setError("Можно прикрепить фото или видео.");
      return;
    }
    setError(null);
    if (vids[0]) setVideo(vids[0]);
    if (imgs.length) setImages((prev) => [...prev, ...imgs].slice(0, MAX_IMAGES));
  }, []);

  const submit = useCallback(async () => {
    setError(null);
    setOk(false);
    if (rating < 1) return setError("Поставьте оценку.");
    if (!privacyOk) return setError("Нужно согласие с политикой конфиденциальности.");
    setBusy(true);
    try {
      const imageUrls: string[] = [];
      for (const f of images) imageUrls.push(await uploadReviewPhoto(f));
      const videoUrls = video ? [await uploadReviewVideo(video)] : [];
      const res = await fetch("/api/user-reviews", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cardId: "",
          rating,
          text: text.trim(),
          images: imageUrls,
          videos: videoUrls,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        review?: { id: string; author: string; rating: number; text: string; date: string; images: string[]; videos?: string[] };
      };
      if (!res.ok || !data.review) throw new Error(data.error ?? "Не удалось отправить отзыв");
      const r = data.review;
      onPosted({
        id: r.id,
        author: r.author,
        rating: r.rating,
        text: r.text,
        date: r.date,
        images: r.images ?? [],
        videos: r.videos ?? [],
        reply: "",
        cardTitle: "",
        cardHref: "",
        mine: true,
      });
      setRating(0);
      setText("");
      setImages([]);
      setVideo(null);
      setPrivacyOk(false);
      setOk(true);
    } catch (e) {
      setError(reviewUploadErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }, [images, onPosted, privacyOk, rating, text, video]);

  return (
    <section id="review-form" className="ic-rv-panel ic-rv-form" aria-labelledby="rv-form-title">
      <h2 id="rv-form-title" className="ic-rv-form__title">
        Оставить отзыв
      </h2>
      {nickname ? (
        <p className="ic-rv-hint">Отзыв появится от ника {displayAuthor(nickname)}.</p>
      ) : null}

      <div className="ic-rv-field">
        <span className="ic-rv-label">Оценка *</span>
        <div className="ic-rv-rate" role="radiogroup" aria-label="Оценка от 1 до 5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={`${n} из 5`}
              disabled={busy}
              className={n <= (hover || rating) ? "is-on" : undefined}
              onMouseEnter={() => setHover(n)}
              onMouseLeave={() => setHover(0)}
              onClick={() => setRating(n)}
            >
              ★
            </button>
          ))}
        </div>
      </div>

      <label className="ic-rv-field">
        <span className="ic-rv-label">Отзыв</span>
        <textarea
          className="ic-rv-input"
          rows={4}
          value={text}
          maxLength={2000}
          disabled={busy}
          placeholder="По желанию: какие карточки заказывали, как доставка, понравилось ли качество"
          onChange={(e) => setText(e.target.value)}
        />
      </label>

      <div className="ic-rv-field">
        <span className="ic-rv-label">Фото или видео</span>
        <button
          type="button"
          className="ic-rv-drop"
          disabled={busy || (images.length >= MAX_IMAGES && video !== null)}
          onClick={() => fileRef.current?.click()}
        >
          + Добавить фото или видео
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*,video/*,.mp4,.mov,.m4v"
          multiple
          hidden
          onChange={onPick}
        />
        {images.length || video ? (
          <ul className="ic-rv-files">
            {images.map((f, i) => (
              <li key={`${f.name}-${i}`}>
                <span>{f.name}</span>
                <button type="button" aria-label="Убрать" onClick={() => setImages((p) => p.filter((_, j) => j !== i))}>
                  ×
                </button>
              </li>
            ))}
            {video ? (
              <li>
                <span>{video.name}</span>
                <button type="button" aria-label="Убрать" onClick={() => setVideo(null)}>
                  ×
                </button>
              </li>
            ) : null}
          </ul>
        ) : null}
        <p className="ic-rv-hint">Можно прикрепить до {MAX_IMAGES} фото любого размера и видео MP4.</p>
      </div>

      <PrivacyConsentCheckbox id="site-review-privacy" checked={privacyOk} onChange={setPrivacyOk} disabled={busy} />

      {error ? (
        <p className="ic-rv-msg is-err" role="alert">
          {error}
        </p>
      ) : null}
      {ok ? <p className="ic-rv-msg is-ok">Спасибо! Отзыв опубликован.</p> : null}

      <button type="button" className="ic-rv-submit" disabled={busy} onClick={() => void submit()}>
        {busy ? "Отправляем…" : "Отправить отзыв"}
      </button>
      <p className="ic-rv-hint is-center">Отзыв сразу появится на сайте. Мы читаем каждый и отвечаем здесь.</p>
    </section>
  );
}

export function ReviewsPage({ initial }: { initial: SiteReview[] }) {
  const [reviews, setReviews] = useState(initial);
  const avg = useMemo(
    () => (reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0),
    [reviews],
  );
  const onPosted = useCallback((r: SiteReview) => setReviews((prev) => [r, ...prev]), []);
  const onDeleted = useCallback((id: string) => setReviews((prev) => prev.filter((r) => r.id !== id)), []);

  return (
    <main className="hs relative min-h-screen overflow-x-clip">
      <div className="ic-rv">
        <header className="ic-rv-head">
          <h1 className="hs-h2">Отзывы</h1>
          {reviews.length ? (
            <p className="ic-rv-score">
              <b>{avg.toFixed(1).replace(".", ",")}</b>
              <Stars value={avg} size="lg" />
              <span>
                {reviews.length} {reviewsWord(reviews.length)}
              </span>
            </p>
          ) : null}
        </header>

        <div className="ic-rv-cols">
          <div className="ic-rv-side">
            <ReviewGate onPosted={onPosted} />
          </div>

          <section className="ic-rv-feed" aria-label="Все отзывы">
            {reviews.length === 0 ? (
              <p className="ic-rv-empty">Отзывов пока нет — станьте первым.</p>
            ) : (
              <ul className="ic-rv-list">
                {reviews.map((r) => (
                  <li key={r.id} className="ic-rv-panel ic-rv-item">
                    <div className="ic-rv-item__head">
                      <b className="ic-rv-item__name">{displayAuthor(r.author)}</b>
                      <Stars value={r.rating} />
                      <time className="ic-rv-item__date" dateTime={r.date}>
                        {formatDate(r.date)}
                      </time>
                      {r.mine ? (
                        <button
                          type="button"
                          className="ic-rv-item__delete"
                          onClick={() => {
                            if (!window.confirm("Удалить ваш отзыв?")) return;
                            void fetch(`/api/user-reviews?id=${encodeURIComponent(r.id)}`, {
                              method: "DELETE",
                              credentials: "include",
                            })
                              .then(async (res) => {
                                const data = (await res.json().catch(() => ({}))) as { error?: string };
                                if (!res.ok) throw new Error(data.error ?? "Не удалось удалить отзыв.");
                                onDeleted(r.id);
                              })
                              .catch((e: unknown) => {
                                window.alert(e instanceof Error ? e.message : "Не удалось удалить отзыв.");
                              });
                          }}
                        >
                          Удалить отзыв
                        </button>
                      ) : null}
                    </div>
                    {r.cardTitle && r.cardHref ? (
                      <Link href={r.cardHref} className="ic-rv-item__card">
                        {r.cardTitle}
                      </Link>
                    ) : null}
                    {r.text ? <p className="ic-rv-item__text">{r.text}</p> : null}
                    {r.images.length || r.videos.length ? (
                      <div className="ic-rv-media">
                        {r.images.map((src) => (
                          <a key={src} href={src} target="_blank" rel="noreferrer" className="ic-rv-media__img">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={src} alt="" loading="lazy" />
                          </a>
                        ))}
                        {r.videos.map((src) => (
                          <video key={src} src={src} controls playsInline preload="metadata" className="ic-rv-media__video" />
                        ))}
                      </div>
                    ) : null}
                    {r.reply ? (
                      <div className="ic-rv-reply">
                        <span className="ic-rv-reply__who">Ответ IlluCards</span>
                        <p>{r.reply}</p>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
