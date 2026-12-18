"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import type { StoredCard } from "@/app/api/cards/route";
import { useCart } from "@/app/context/CartContext";
import { useCurrency } from "@/app/context/CurrencyContext";
import { CUSTOM_ORDER_COPY_RATE } from "@/app/lib/customOrderPricing";
import { formatCardPrice } from "@/app/lib/formatPrice";
import { FlipCard, type FlipCardHandle, type FlipSide } from "@/components/flip/FlipCard";
import "./builder.css";

export type BuilderHero = { id: string; title: string; image: string };
export type BuilderCollection = { name: string; art: string; heroes: BuilderHero[] };

type Props = {
  collections: BuilderCollection[];
  /** Служебная карточка «на заказ»: через неё заказ попадает в корзину. */
  orderCard: StoredCard | null;
  priceByn: number;
  priceRub: number;
};

const PHRASES = [
  "Не сдамся, пока бьётся сердце.",
  "Сильнейший — тот, кто встаёт после падения.",
  "Мечта стоит любой цены.",
  "Защищу тех, кто мне дорог.",
  "Мой путь — мои правила.",
];

const VERSIONS = [
  { id: "regular", label: "Обычная" },
  { id: "special", label: "Особая" },
  { id: "bonus", label: "Бонус" },
] as const;
type VersionId = (typeof VERSIONS)[number]["id"];

const OTHER = "__other__";
const OWN_BACK = "__own__";
const SERIES_BACK = "__series__";
const MAX_QTY = 99;

async function uploadImage(file: File): Promise<string> {
  const fd = new FormData();
  fd.set("file", file);
  const res = await fetch("/api/upload", { method: "POST", body: fd });
  const data = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !data.url) throw new Error(data.error ?? "Не удалось загрузить фото");
  return data.url;
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="ic-cb-step" aria-labelledby={`cb-step-${n}`}>
      <h2 id={`cb-step-${n}`} className="ic-cb-step__title">
        <span>{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function UploadTile({
  label,
  url,
  busy,
  onFile,
}: {
  label: string;
  url: string;
  busy: boolean;
  onFile: (f: File) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <button type="button" className={url ? "ic-cb-tile is-upload has-img" : "ic-cb-tile is-upload"} onClick={() => ref.current?.click()}>
      <span className="ic-cb-tile__img">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" />
        ) : (
          <span className="ic-cb-plus">{busy ? "…" : "+"}</span>
        )}
      </span>
      <span className="ic-cb-tile__name">{busy ? "Загружаем…" : label}</span>
      <input
        ref={ref}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onFile(f);
        }}
      />
    </button>
  );
}

/** Конструктор своей карточки: шаги слева, живое превью с флипом и итог справа. */
export function CardBuilder({ collections, orderCard, priceByn, priceRub }: Props) {
  const router = useRouter();
  const { currency } = useCurrency();
  const { addCustomOrderToCart } = useCart();
  const flipRef = useRef<FlipCardHandle>(null);
  const [side, setSide] = useState<FlipSide>("front");

  const [mode, setMode] = useState<"hero" | "photo">("hero");
  const [colIdx, setColIdx] = useState(0);
  const [heroId, setHeroId] = useState<string>(collections[0]?.heroes[0]?.id ?? OTHER);
  const [otherHero, setOtherHero] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [phrase, setPhrase] = useState("");
  const [back, setBack] = useState<string>(SERIES_BACK);
  const [ownBackUrl, setOwnBackUrl] = useState("");
  const [version, setVersion] = useState<VersionId>("special");
  const [qty, setQty] = useState(1);
  const [uploading, setUploading] = useState<"photo" | "back" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const col = collections[colIdx];
  const hero = col?.heroes.find((h) => h.id === heroId) ?? null;

  const upload = useCallback(async (f: File, target: "photo" | "back") => {
    setError(null);
    setUploading(target);
    try {
      const url = await uploadImage(f);
      if (target === "photo") setPhotoUrl(url);
      else {
        setOwnBackUrl(url);
        setBack(OWN_BACK);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось загрузить фото");
    } finally {
      setUploading(null);
    }
  }, []);

  const frontImage =
    mode === "photo" ? photoUrl || col?.art || "" : hero?.image || col?.art || "";
  const backCol = back === SERIES_BACK ? col : collections.find((c) => c.name === back);
  const backImage = back === OWN_BACK ? ownBackUrl || null : backCol?.art ?? null;
  const backLabel =
    back === OWN_BACK ? "свой оборот" : back === SERIES_BACK ? `оборот серии ${col?.name ?? ""}` : back;

  const heroLabel =
    mode === "photo"
      ? "по вашему фото"
      : heroId === OTHER
        ? `${otherHero.trim() || "другой герой"}${col ? `, ${col.name}` : ""}`
        : `${hero?.title ?? ""}${col ? `, ${col.name}` : ""}`;
  const versionLabel = VERSIONS.find((v) => v.id === version)!.label;

  const ready =
    Boolean(orderCard) &&
    (mode === "photo" ? Boolean(photoUrl) : heroId !== OTHER || otherHero.trim().length > 1) &&
    (back !== OWN_BACK || Boolean(ownBackUrl));

  const totalByn = priceByn + priceByn * CUSTOM_ORDER_COPY_RATE * (qty - 1);
  const totalRub = priceRub + priceRub * CUSTOM_ORDER_COPY_RATE * (qty - 1);

  const checkout = useCallback(() => {
    if (!orderCard || !ready) return;
    const parts = [
      `Своя карточка: ${heroLabel}`,
      versionLabel,
      backLabel,
      phrase.trim() ? `фраза «${phrase.trim()}»` : "",
    ].filter(Boolean);
    addCustomOrderToCart(
      { ...orderCard, title: parts.join(" · ").slice(0, 300), frontImage: frontImage || orderCard.frontImage },
      1,
      qty - 1,
    );
    router.push("/checkout");
  }, [addCustomOrderToCart, backLabel, frontImage, heroLabel, orderCard, phrase, qty, ready, router, versionLabel]);

  const backOptions = useMemo(() => collections.map((c) => ({ name: c.name, art: c.art })), [collections]);

  return (
    <main className="hs relative min-h-screen overflow-x-clip">
      <div className="ic-cb">
        <header className="ic-cb-head">
          <h1 className="hs-h2">
            Своя <span className="hs-grad">карточка</span>
          </h1>
          <p>Превью обновляется сразу — карточку можно покрутить.</p>
        </header>

        <div className="ic-cb-grid">
          <div className="ic-cb-steps">
            <Step n={1} title="Кто будет на карточке?">
              <div className="ic-cb-seg" role="tablist">
                <button type="button" role="tab" aria-selected={mode === "hero"} className={mode === "hero" ? "is-on" : undefined} onClick={() => setMode("hero")}>
                  Персонаж из коллекции
                </button>
                <button type="button" role="tab" aria-selected={mode === "photo"} className={mode === "photo" ? "is-on" : undefined} onClick={() => setMode("photo")}>
                  По вашему фото
                </button>
              </div>

              {mode === "hero" ? (
                <>
                  <div className="ic-cb-chips">
                    {collections.map((c, i) => (
                      <button
                        key={c.name}
                        type="button"
                        className={i === colIdx ? "ic-cb-chip is-on" : "ic-cb-chip"}
                        onClick={() => {
                          setColIdx(i);
                          setHeroId(c.heroes[0]?.id ?? OTHER);
                        }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={c.art} alt="" loading="lazy" />
                        {c.name}
                      </button>
                    ))}
                  </div>
                  <div className="ic-cb-tiles">
                    {col?.heroes.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        className={h.id === heroId ? "ic-cb-tile is-on" : "ic-cb-tile"}
                        onClick={() => setHeroId(h.id)}
                      >
                        <span className="ic-cb-tile__img">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={h.image} alt="" loading="lazy" />
                        </span>
                        <span className="ic-cb-tile__name">{h.title}</span>
                      </button>
                    ))}
                    <button
                      type="button"
                      className={heroId === OTHER ? "ic-cb-tile is-upload is-on" : "ic-cb-tile is-upload"}
                      onClick={() => setHeroId(OTHER)}
                    >
                      <span className="ic-cb-tile__img">
                        <span className="ic-cb-plus">+</span>
                      </span>
                      <span className="ic-cb-tile__name">Другой</span>
                    </button>
                  </div>
                  {heroId === OTHER ? (
                    <input
                      className="ic-cb-input"
                      value={otherHero}
                      maxLength={80}
                      placeholder="Кого нарисовать? Например: Леви Аккерман"
                      onChange={(e) => setOtherHero(e.target.value)}
                    />
                  ) : null}
                </>
              ) : (
                <div className="ic-cb-tiles">
                  <UploadTile
                    label={photoUrl ? "Заменить фото" : "Загрузить фото"}
                    url={photoUrl}
                    busy={uploading === "photo"}
                    onFile={(f) => void upload(f, "photo")}
                  />
                  <p className="ic-cb-hint">Чёткое фото, лицо крупно. Мы перерисуем его в стиле серии.</p>
                </div>
              )}

              <label className="ic-cb-label" htmlFor="cb-phrase">
                Фраза на карточке
              </label>
              <textarea
                id="cb-phrase"
                className="ic-cb-input"
                rows={3}
                maxLength={120}
                value={phrase}
                placeholder="Своя: девиз, титул, любимая цитата"
                onChange={(e) => setPhrase(e.target.value)}
              />
              <span className="ic-cb-label">Или выберите готовую</span>
              <div className="ic-cb-phrases">
                {PHRASES.map((p) => (
                  <button key={p} type="button" className={phrase === p ? "is-on" : undefined} onClick={() => setPhrase(p)}>
                    {p}
                  </button>
                ))}
              </div>
              <p className="ic-cb-hint">Оставьте пустым — будет фраза героя. Своя фраза заменит её при печати.</p>
            </Step>

            <Step n={2} title="Оборот карточки">
              <div className="ic-cb-tiles is-row">
                <button
                  type="button"
                  className={back === SERIES_BACK ? "ic-cb-tile is-on" : "ic-cb-tile"}
                  onClick={() => setBack(SERIES_BACK)}
                >
                  <span className="ic-cb-tile__img">
                    {col ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={col.art} alt="" loading="lazy" />
                    ) : null}
                  </span>
                  <span className="ic-cb-tile__name">Оборот серии</span>
                </button>
                <UploadTile
                  label="Свой оборот"
                  url={ownBackUrl}
                  busy={uploading === "back"}
                  onFile={(f) => void upload(f, "back")}
                />
                {backOptions.map((b) => (
                  <button
                    key={b.name}
                    type="button"
                    className={back === b.name ? "ic-cb-tile is-on" : "ic-cb-tile"}
                    onClick={() => setBack(b.name)}
                  >
                    <span className="ic-cb-tile__img">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={b.art} alt="" loading="lazy" />
                    </span>
                    <span className="ic-cb-tile__name">{b.name}</span>
                  </button>
                ))}
              </div>
              <p className="ic-cb-hint">Чтобы увидеть оборот, нажмите «Обратная сторона» под превью.</p>
            </Step>

            <Step n={3} title="Версия карточки">
              <div className="ic-cb-seg is-3">
                {VERSIONS.map((v) => (
                  <button key={v.id} type="button" className={version === v.id ? "is-on" : undefined} onClick={() => setVersion(v.id)}>
                    {v.label}
                  </button>
                ))}
              </div>
            </Step>

            <Step n={4} title="Количество">
              <div className="ic-cb-qty" role="group" aria-label="Количество">
                <button type="button" aria-label="Меньше" disabled={qty <= 1} onClick={() => setQty((q) => Math.max(1, q - 1))}>
                  −
                </button>
                <output>{qty}</output>
                <button type="button" aria-label="Больше" disabled={qty >= MAX_QTY} onClick={() => setQty((q) => Math.min(MAX_QTY, q + 1))}>
                  +
                </button>
              </div>
              <p className="ic-cb-hint">Каждая следующая копия того же макета — со скидкой 50%.</p>
            </Step>
          </div>

          <aside className="ic-cb-aside">
            <div className="ic-cb-preview">
              <span className="ic-cb-preview__tip">Крутите карточку — она ваша</span>
              {frontImage ? (
                <FlipCard
                  ref={flipRef}
                  frameA={frontImage}
                  back={backImage}
                  backLabel="IlluCards"
                  alt="Превью вашей карточки"
                  mode="grid"
                  sweepOnMount={400}
                  aspectRatio="3 / 4"
                  thicknessLayers={5}
                  onSideChange={setSide}
                  className="ic-cb-preview__card"
                >
                  {phrase.trim() ? <span className="ic-cb-phrase">{phrase.trim()}</span> : null}
                  {mode === "hero" && heroId === OTHER ? (
                    <span className="ic-cb-badge">{otherHero.trim() || "Ваш герой"}</span>
                  ) : null}
                </FlipCard>
              ) : null}
              <div className="ic-cb-preview__ctrl">
                <button type="button" onClick={() => flipRef.current?.sweep(1200)}>
                  Покачать
                </button>
                <button type="button" onClick={() => flipRef.current?.turn()}>
                  {side === "front" ? "Обратная сторона" : "Лицевая сторона"}
                </button>
              </div>
            </div>

            <div className="ic-cb-sum">
              <dl>
                <div>
                  <dt>Карточка</dt>
                  <dd>{heroLabel}</dd>
                </div>
                <div>
                  <dt>Версия</dt>
                  <dd>{versionLabel}</dd>
                </div>
                <div>
                  <dt>Количество</dt>
                  <dd>
                    {qty} × {formatCardPrice(priceByn, currency, priceRub)}
                    {qty > 1 ? " (копии −50%)" : ""}
                  </dd>
                </div>
              </dl>
              <p className="ic-cb-total">
                <span>Итого</span>
                <b>{formatCardPrice(totalByn, currency, totalRub)}</b>
              </p>
              {error ? (
                <p className="ic-cb-err" role="alert">
                  {error}
                </p>
              ) : null}
              <button type="button" className="ic-cb-buy" disabled={!ready} onClick={checkout}>
                Оформить заказ
              </button>
              <p className="ic-cb-hint is-center">
                {orderCard
                  ? "Заказ придёт нам напрямую — напишем вам в Telegram и пришлём макет на согласование."
                  : "Приём заказов на свои карточки временно приостановлен."}
              </p>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
