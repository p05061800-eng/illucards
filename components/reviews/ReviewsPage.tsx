"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { PrivacyConsentCheckbox } from "@/app/components/PrivacyConsentCheckbox";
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
};

const MAX_IMAGES = 4;
const MAX_VIDEO_BYTES = 30 * 1024 * 1024;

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

async function uploadFile(file: File, endpoint: "/api/upload" | "/api/upload-video"): Promise<string> {
  const fd = new FormData();
  fd.set("file", file);
  const res = await fetch(endpoint, { method: "POST", body: fd });
  const data = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !data.url) throw new Error(data.error ?? "Не удалось загрузить файл");
  return data.url;
}

function ReviewGate({ onPosted }: { onPosted: (r: SiteReview) => void }) {
  const [state, setState] = useState<{ canReview: boolean; reason: string | null } | null>(null);

  useEffect(() => {
    let cancel = false;
    void fetch("/api/user-reviews?eligibility=1", { credentials: "include", cache: "no-store" })
      .then((r) => r.json())
      .then((d: { canReview?: boolean; reason?: string | null }) => {
        if (!cancel) setState({ canReview: Boolean(d.canReview), reason: d.reason ?? null });
      })
      .catch(() => {
        if (!cancel) setState({ canReview: false, reason: "Не удалось проверить заказы. Обновите страницу." });
      });
    return () => {
      cancel = true;
    };
  }, []);

  if (state?.canReview) return <ReviewForm onPosted={onPosted} />;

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

function ReviewForm({ onPosted }: { onPosted: (r: SiteReview) => void }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [author, setAuthor] = useState("");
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
    const vids = files.filter((f) => f.type.startsWith("video/"));
    const imgs = files.filter((f) => f.type.startsWith("image/"));
    if (vids[0]) {
      if (vids[0].size > MAX_VIDEO_BYTES) setError("Видео больше 30 МБ.");
      else setVideo(vids[0]);
    }
    if (imgs.length) setImages((prev) => [...prev, ...imgs].slice(0, MAX_IMAGES));
  }, []);

  const submit = useCallback(async () => {
    setError(null);
    setOk(false);
    if (rating < 1) return setError("Поставьте оценку.");
    if (!author.trim()) return setError("Укажите имя.");
    if (text.trim().length < 5) return setError("Напишите отзыв хотя бы из нескольких слов.");
    if (!privacyOk) return setError("Нужно согласие с политикой конфиденциальности.");
    setBusy(true);
    try {
      const imageUrls: string[] = [];
      for (const f of images) imageUrls.push(await uploadFile(f, "/api/upload"));
      const videoUrls = video ? [await uploadFile(video, "/api/upload-video")] : [];
      const res = await fetch("/api/user-reviews", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cardId: "",
          author: author.trim(),
          rating,
          text: text.trim(),
          images: imageUrls,
          videos: videoUrls,
        }),
      });
      const data = (await res.json()) as {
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
      });
      setRating(0);
      setAuthor("");
      setText("");
      setImages([]);
      setVideo(null);
      setPrivacyOk(false);
      setOk(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка отправки");
    } finally {
      setBusy(false);
    }
  }, [author, images, onPosted, privacyOk, rating, text, video]);

  return (
    <section id="review-form" className="ic-rv-panel ic-rv-form" aria-labelledby="rv-form-title">
      <h2 id="rv-form-title" className="ic-rv-form__title">
        Оставить отзыв
      </h2>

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
        <span className="ic-rv-label">Ваше имя *</span>
        <input
          className="ic-rv-input"
          value={author}
          maxLength={80}
          disabled={busy}
          placeholder="Имя — так оно будет на сайте"
          onChange={(e) => setAuthor(e.target.value)}
        />
      </label>

      <label className="ic-rv-field">
        <span className="ic-rv-label">Отзыв *</span>
        <textarea
          className="ic-rv-input"
          rows={4}
          value={text}
          maxLength={2000}
          disabled={busy}
          placeholder="Какие карточки заказывали, как доставка, понравилось ли качество"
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
          accept="image/*,video/mp4,video/webm,video/quicktime"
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
        <p className="ic-rv-hint">До {MAX_IMAGES} фото и одно видео до 30 МБ.</p>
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

        <ReviewGate onPosted={onPosted} />

        {reviews.length === 0 ? (
          <p className="ic-rv-empty">Отзывов пока нет — станьте первым.</p>
        ) : (
          <ul className="ic-rv-list">
            {reviews.map((r) => (
              <li key={r.id} className="ic-rv-panel ic-rv-item">
                <div className="ic-rv-item__head">
                  <b className="ic-rv-item__name">{r.author}</b>
                  <Stars value={r.rating} />
                  <time className="ic-rv-item__date" dateTime={r.date}>
                    {formatDate(r.date)}
                  </time>
                </div>
                {r.cardTitle && r.cardHref ? (
                  <Link href={r.cardHref} className="ic-rv-item__card">
                    {r.cardTitle}
                  </Link>
                ) : null}
                <p className="ic-rv-item__text">{r.text}</p>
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
      </div>
    </main>
  );
}
