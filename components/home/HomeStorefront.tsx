"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { cardsCountLabel } from "@/app/lib/cardsWord";
import type { StoredCard } from "@/app/api/cards/route";
import { useCart } from "@/app/context/CartContext";
import { useCurrency } from "@/app/context/CurrencyContext";
import { playClick } from "@/app/lib/cartUx/playClick";
import { formatCardPrice } from "@/app/lib/formatPrice";
import type {
  HomeBundle,
  HomeReview,
  HomeStorefrontData,
} from "@/app/lib/loadHomeStorefront";
import { collectionEnglishName } from "@/app/lib/collectionEnglishName";
import { CollectionTiles } from "./CollectionTiles";
import { FlipCoverflow, type CoverflowItem } from "@/components/flip/FlipCoverflow";
import { collectionAccent } from "@/app/lib/collectionAccent";
import { NoveltyStrip } from "./NoveltyStrip";
import {
  ArrowIcon,
  CartIcon,
  ChevronIcon,
  CrownIcon,
  CubeIcon,
  GemIcon,
  LayersIcon,
  PencilIcon,
  StarIcon,
} from "@/components/site/icons";
import "./home.css";

function reviewsWord(n: number): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return "отзыв";
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "отзыва";
  return "отзывов";
}

function cardsWord(n: number): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return "карточка";
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "карточки";
  return "карточек";
}

function Stars({ value }: { value: number }) {
  const full = Math.round(Math.max(0, Math.min(5, value)));
  return (
    <span className="hs-stars" aria-label={`Оценка ${full} из 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <StarIcon key={i} className={i < full ? "hs-star is-on" : "hs-star"} />
      ))}
    </span>
  );
}

function SectionHead({
  title,
  sub,
  link,
}: {
  title: string;
  sub?: string;
  link?: { href: string; label: string };
}) {
  return (
    <div className="hs-section__head">
      <div>
        {sub ? <p className="hs-section__sub">{sub}</p> : null}
        <h2 className="hs-h2">{title}</h2>
      </div>
      {link ? (
        <Link href={link.href} className="hs-section__link">
          {link.label}
          <ArrowIcon className="hs-section__arrow" />
        </Link>
      ) : null}
    </div>
  );
}

function ReviewCard({ review }: { review: HomeReview }) {
  const date = new Date(review.date);
  const dateText = Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
  return (
    <article className="hs-review">
      <header className="hs-review__head">
        <span className="hs-review__author">{review.author}</span>
        <Stars value={review.rating} />
        <time className="hs-review__date" dateTime={review.date}>
          {dateText}
        </time>
      </header>
      <p className="hs-review__text">{review.text}</p>
      {review.images.length > 0 ? (
        <div className="hs-review__images">
          {review.images.slice(0, 4).map((src) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={src} alt="" loading="lazy" />
          ))}
        </div>
      ) : null}
      {review.cardHref ? (
        <Link href={review.cardHref} className="hs-review__card">
          Карточка: {review.cardTitle}
        </Link>
      ) : null}
    </article>
  );
}

function BundleRow({ bundle }: { bundle: HomeBundle }) {
  const { currency } = useCurrency();
  const { addCollectionToCart, openCart } = useCart();
  const price = formatCardPrice(bundle.byn, currency, bundle.rub);
  const retail = formatCardPrice(bundle.retailByn, currency, bundle.retailRub);
  return (
    <button
      type="button"
      className="hs-bundle"
      onClick={() => {
        playClick();
        addCollectionToCart({
          collectionName: bundle.name,
          cards: bundle.cards,
          priceByn: bundle.byn,
          priceRub: bundle.rub,
        });
        openCart();
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={bundle.cover} alt="" className="hs-bundle__cover" loading="lazy" />
      <span className="hs-bundle__meta">
        <span className="hs-bundle__name">{bundle.name}</span>
        <span className="hs-bundle__count">
          {bundle.count} {cardsWord(bundle.count)}
        </span>
      </span>
      <span className="hs-bundle__price">
        {bundle.discounted ? <s>{retail}</s> : null}
        <strong>{price}</strong>
      </span>
      <ChevronIcon className="hs-bundle__chevron" />
    </button>
  );
}

export function HomeStorefront({ data }: { data: HomeStorefrontData }) {
  const { currency } = useCurrency();
  const { collections, novelties, reviews, bundles, customOrder } = data;
  const avgRating =
    reviews.length > 0 ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
  const showcaseCollections = useMemo(
    () => collections.filter((c) => c.packArt),
    [collections],
  );
  const showcase = useMemo<CoverflowItem[]>(
    () =>
      showcaseCollections.map((c) => ({
          key: c.href,
          frameA: c.packArt,
          frameB: c.packCard || null,
          back: c.packArt,
          title: collectionEnglishName(c.name),
          subtitle: cardsCountLabel(c.count),
          href: c.href,
          accent: collectionAccent(c.name),
        })),
    [showcaseCollections],
  );
  /* Фон hero — баннер центральной коллекции; грузим только уже показанные. */
  const [heroIdx, setHeroIdx] = useState(-1);
  const [seenBanners, setSeenBanners] = useState<number[]>([]);
  const onShowcaseCenter = useCallback((i: number) => {
    setHeroIdx(i);
    setSeenBanners((prev) => (prev.includes(i) ? prev : [...prev, i]));
  }, []);
  const customPrice = customOrder
    ? formatCardPrice(customOrder.byn, currency, customOrder.rub)
    : "";

  return (
    <div className="hs hs-home">
      <main>
        <section className="hs-hero" aria-labelledby="hs-hero-title" data-accent-scope>
          <div className="hs-hero__bg" aria-hidden>
            {seenBanners.map((i) => {
              const c = showcaseCollections[i];
              const src = c?.banner;
              return src ? (
                <picture key={src}>
                  {c.mobileBanner ? (
                    <source media="(max-width: 767px)" srcSet={c.mobileBanner} />
                  ) : null}
                  <img
                    src={src}
                    alt=""
                    className={i === heroIdx ? "hs-hero__banner is-on" : "hs-hero__banner"}
                  />
                </picture>
              ) : null;
            })}
            <span className="hs-hero__grid" />
          </div>
          <div className="hs-wrap hs-hero__layout">
            <div className="hs-hero__copy">
              <p className="hs-hero__pill">
                <span className="hs-hero__pill-dot" aria-hidden />
                Коллекционные карточки нового поколения
              </p>
              <h1 id="hs-hero-title" className="hs-hero__title">
                Не просто карточки.
                <span className="hs-hero__title-neon">Целая вселенная.</span>
              </h1>
            </div>

            <p className="hs-hero__lead">
              Открой мир 3D и варио-коллекций. Собирай любимых персонажей, находи редкие
              экземпляры и создавай свои карточки.
            </p>

            <div className="hs-hero__visual">
              <FlipCoverflow items={showcase} onCenterChange={onShowcaseCenter} />
            </div>

            <div className="hs-hero__cta">
              <Link href="/shop" className="hs-btn hs-btn--primary">
                <CartIcon className="hs-btn__icon" />
                Смотреть каталог
                <ArrowIcon className="hs-btn__icon" />
              </Link>
              {customOrder ? (
                <Link href={customOrder.href} className="hs-btn hs-btn--ghost">
                  <PencilIcon className="hs-btn__icon" />
                  Создать карточку
                </Link>
              ) : null}
              {reviews.length > 0 ? (
                <a href="#reviews" className="hs-hero__rating">
                  <StarIcon className="hs-hero__rating-star" />
                  <b>{avgRating.toFixed(1).replace(".", ",")}</b>
                  {reviews.length} {reviewsWord(reviews.length)} покупателей
                </a>
              ) : null}
            </div>
          </div>

          <div className="hs-wrap">
            <ul className="hs-feats">
              <li className="hs-feat">
                <CubeIcon className="hs-feat__icon" />
                <span>
                  <b>3D</b>
                  Объёмный эффект
                </span>
              </li>
              <li className="hs-feat">
                <LayersIcon className="hs-feat__icon" />
                <span>
                  <b>VARIO</b>
                  Смена изображений
                </span>
              </li>
              <li className="hs-feat">
                <GemIcon className="hs-feat__icon" />
                <span>
                  <b>100%</b>
                  Коллекционный формат
                </span>
              </li>
            </ul>
          </div>
        </section>

        {collections.length > 0 ? (
          <section className="hs-section hs-section--tight" aria-label="Популярные коллекции">
            <div className="hs-wrap">
              <SectionHead
                title="Популярные коллекции"
                link={{ href: "/collection", label: "Все коллекции" }}
              />
              <CollectionTiles collections={collections} />
            </div>
          </section>
        ) : null}

        {customOrder ? (
          <section className="hs-section hs-section--tight" aria-label="Своя карточка">
            <div className="hs-wrap">
              <div className="hs-excl">
                <div className="hs-excl__copy">
                  <span className="hs-excl__tag">
                    <CrownIcon className="hs-excl__crown" />
                    Exclusive
                  </span>
                  <h2 className="hs-excl__title">
                    Твоя вселенная. <span>Твоя карточка.</span>
                  </h2>
                  <p className="hs-excl__text">
                    Создай уникальную варио-карточку со своим изображением и любимым
                    персонажем — {customPrice}.
                  </p>
                </div>
                <Link href={customOrder.href} className="hs-btn hs-btn--primary hs-excl__btn">
                  Создать свою карточку
                  <ArrowIcon className="hs-btn__icon" />
                </Link>
                <div className="hs-excl__fan" aria-hidden>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={customOrder.image} alt="" loading="lazy" />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={customOrder.image} alt="" loading="lazy" />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={customOrder.image} alt="" loading="lazy" />
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {novelties.length > 0 ? (
          <section className="hs-section" aria-label="Новинки">
            <div className="hs-wrap">
              <SectionHead title="Новинки" link={{ href: "/shop", label: "Весь каталог" }} />
            </div>
            <NoveltyStrip cards={novelties} />
          </section>
        ) : null}

        {reviews.length > 0 ? (
          <section className="hs-section" id="reviews" aria-label="Отзывы">
            <div className="hs-wrap">
              <SectionHead
                title="Отзывы"
                sub="Что говорят коллекционеры"
                link={{ href: "/reviews", label: "Все отзывы" }}
              />
              <div className="hs-reviews__summary">
                <span className="hs-reviews__score">{avgRating.toFixed(1).replace(".", ",")}</span>
                <Stars value={avgRating} />
                <span className="hs-reviews__total">
                  {reviews.length} {reviewsWord(reviews.length)}
                </span>
              </div>
              <div className="hs-reviews">
                {reviews.map((r) => (
                  <ReviewCard key={r.id} review={r} />
                ))}
              </div>
              <Link href="/reviews#review-form" className="hs-btn hs-btn--ghost">
                Оставить отзыв
              </Link>
            </div>
          </section>
        ) : null}

        <section className="hs-section" id="promo" aria-label="Акции">
          <div className="hs-wrap">
            <SectionHead title="Акции" sub="Выгоднее вместе" />
            <div className="hs-promos">
              {customOrder ? (
                <article className="hs-promo hs-promo--art">
                  <span className="hs-promo__tag">−50%</span>
                  <h3 className="hs-promo__title">Копия — за полцены</h3>
                  <p className="hs-promo__text">
                    Каждая дополнительная копия того же макета своей карточки стоит вдвое
                    дешевле. Удобно, чтобы подарить такую же другу.
                  </p>
                  <Link href={customOrder.href} className="hs-btn hs-btn--primary hs-btn--sm">
                    Собрать заказ
                  </Link>
                  <span className="hs-promo__pair" aria-hidden="true">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={customOrder.image} alt="" loading="lazy" />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={customOrder.image} alt="" loading="lazy" />
                  </span>
                </article>
              ) : null}
              {bundles.length > 0 ? (
                <article className="hs-promo hs-promo--series">
                  <span className="hs-promo__tag">Коллекция целиком</span>
                  <h3 className="hs-promo__title">Забери всю серию</h3>
                  <p className="hs-promo__text">
                    Все карточки одной вселенной одним заказом. Нажми на серию — она сразу
                    попадёт в корзину.
                  </p>
                  <div className="hs-bundles">
                    {bundles.map((b) => (
                      <BundleRow key={b.name} bundle={b} />
                    ))}
                  </div>
                </article>
              ) : null}
            </div>
          </div>
        </section>
      </main>

    </div>
  );
}
