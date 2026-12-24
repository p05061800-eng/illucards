"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { StoredCard } from "../../api/cards/route";
import type { ProductCollectionLink } from "@/app/lib/loadProductPageData";
import { CardDescriptionText } from "../../components/CardDescriptionText";
import { CardRatingStars } from "../../components/CardRatingStars";
import { FavoritePopup } from "../../components/FavoritePopup";
import { useMergedRating } from "../../context/CardRatingsContext";
import { useFavorites } from "../../context/FavoritesContext";
import { useCart } from "../../context/CartContext";
import { useAddToCartWithFeedback } from "../../lib/cartUx/useAddToCartWithFeedback";
import { sortSectionCardsForDefaultCatalog } from "@/app/lib/collectionFilter";
import { rememberCatalogReturnCardId } from "../../lib/catalogScrollRestore";
import { collectionPath } from "../../lib/collectionAnchor";
import { collectionAccent } from "@/app/lib/collectionAccent";
import { cardsCountLabel } from "@/app/lib/cardsWord";
import { IMAGE_W, sizedImageSrc } from "../../lib/sizedImage";
import {
  isTmntCategory,
  resolveTmntCollections,
  tmntCollectionName,
  type TmntCollectionDef,
} from "../../lib/tmntCollections";
import {
  cardArtFaceFitStyle,
  cardArtFaceObjectFitClass,
} from "../../lib/imageFocus";
import { useCategoryPlateHighlight } from "@/app/context/CategoryFramesContext";
import { CardPriceDualRow } from "../../components/CardPriceDualRow";
import {
  AdultContentBlurGate,
  isAdultAgeGateTarget,
} from "../../components/AdultContentBlurGate";
import { cardRequiresAgeConfirmation } from "../../lib/cardRequiresAgeConfirmation";
import { stashProductCard } from "../../lib/productCardPreview";
import { useCardLinkTouchNav } from "../../lib/useCardLinkTouchNav";
import { CatalogCardRarityFrame } from "../../components/CatalogCardRarityFrame";
import { useAdultContentGateOptional } from "../../context/AdultContentContext";
import { CardProductGallery } from "./CardProductGallery";
import { CustomOrderBuyPanel } from "./CustomOrderBuyPanel";
import { isCustomOrderCategory } from "@/app/lib/customOrderHeroCarousel";
import { formatRarityLabelsRu } from "../../lib/cardRarityTags";
import { useBackgroundBack } from "@/components/product/useBackgroundBack";
import { ChevronIcon } from "@/components/site/icons";

const MAX_QTY = 99;

const MINI_RAIL_ADULT_BADGE =
  "pointer-events-none absolute right-0.5 top-0.5 z-[130] rounded border border-rose-400/85 bg-rose-950/92 px-1 py-0.5 text-[9px] font-extrabold uppercase leading-none text-rose-50 shadow-[0_0_12px_rgba(236,72,153,0.35)]";

function MiniRailCard({ card: c }: { card: StoredCard }) {
  const router = useRouter();
  const adultGate = useAdultContentGateOptional();
  const merged = useMergedRating(c);
  const img = c.frontImage?.trim();
  const needs18 = cardRequiresAgeConfirmation(c);
  const blocked = needs18 && !(adultGate?.isAdultConfirmed(c.id) ?? false);
  const href = `/card/${c.id}`;

  const openNav = useCallback(() => {
    if (blocked) return;
    stashProductCard(c);
    router.push(href);
  }, [blocked, c, href, router]);

  const railTouchNav = useCardLinkTouchNav(openNav, {
    shouldIgnoreTarget: isAdultAgeGateTarget,
  });

  const railClass =
    "group flex w-[min(148px,40vw)] shrink-0 flex-col overflow-visible rounded-lg border border-white/10 bg-zinc-950/60 transition hover:border-purple-500/40 hover:bg-zinc-900/80 sm:w-[148px]";

  const railBody = (
    <>
      <CatalogCardRarityFrame
        card={c}
        className="relative w-full overflow-visible rounded-t-lg bg-zinc-900"
      >
        {needs18 ? (
          <span className={MINI_RAIL_ADULT_BADGE} aria-hidden>
            18+
          </span>
        ) : null}
        {img ? (
          <AdultContentBlurGate isAdult={needs18} cardId={c.id}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={sizedImageSrc(img, IMAGE_W.compact)}
              alt=""
              className={`block h-auto w-full max-w-full ${cardArtFaceObjectFitClass(c.cardArtFramePreset)}`}
              style={cardArtFaceFitStyle(
                c.cardArtFramePreset,
                c.frontImageFocus,
              )}
            />
          </AdultContentBlurGate>
        ) : null}
      </CatalogCardRarityFrame>
      <div className="flex min-h-[3.5rem] flex-col gap-1.5 p-2">
        <p className="line-clamp-2 text-xs font-medium leading-tight text-zinc-100">
          {c.title}
        </p>
        <div className="flex items-center gap-1.5">
          <CardRatingStars value={merged.avg} compact />
          <span className="text-[10px] font-semibold tabular-nums text-amber-200/95">
            {merged.avg.toFixed(1)}
          </span>
        </div>
        <CardPriceDualRow card={c} variant="rail" />
      </div>
    </>
  );

  if (blocked) {
    return (
      <div
        className={railClass}
        aria-label={`${c.title} — подтвердите возраст 18+ на карточке`}
      >
        {railBody}
      </div>
    );
  }

  return (
    <Link
      href={href}
      className={railClass}
      onClick={(e) => {
        stashProductCard(c);
        if (railTouchNav.consumeTouchNavigationClick()) {
          e.preventDefault();
        }
      }}
      onTouchStartCapture={railTouchNav.onTouchStartCapture}
      onTouchMoveCapture={railTouchNav.onTouchMoveCapture}
      onTouchEnd={railTouchNav.onTouchEnd}
      onTouchCancel={railTouchNav.onTouchCancel}
    >
      {railBody}
    </Link>
  );
}

function CardMiniRail({
  title,
  cards,
}: {
  title: string;
  cards: StoredCard[];
}) {
  if (cards.length === 0) return null;
  return (
    <section className="ic-panel mt-6">
      <div className="ic-panel__head">
        <h2 className="ic-panel__kicker ic-panel__kicker--lg">{title}</h2>
      </div>
      <div className="scrollbar-hide flex gap-2.5 overflow-x-auto pb-2 sm:gap-3">
        {cards.map((c) => (
          <MiniRailCard key={c.id} card={c} />
        ))}
      </div>
    </section>
  );
}

function effectLabel(effect: StoredCard["effect"]): string {
  if (!effect) return "";
  if (effect === "3d-horizontal") return "3D";
  if (effect === "morphing") return "Morphing";
  return effect.toUpperCase();
}

type Props = {
  card: StoredCard;
  categoryCards: StoredCard[];
  categoryNames?: string[];
  firstCardIdByCategory?: Record<string, string>;
  tmntCollections?: readonly TmntCollectionDef[];
  collections?: ProductCollectionLink[];
};

export default function CardProductContent({
  card,
  categoryCards,
  tmntCollections = resolveTmntCollections(),
  collections = [],
}: Props) {
  const router = useRouter();
  const [favoritePopup, setFavoritePopup] = useState(false);
  const [qty, setQty] = useState(1);
  const { isFavorite, toggleFavorite } = useFavorites();
  const { addToCart } = useCart();
  const { setHighlightCategory } = useCategoryPlateHighlight();
  const liked = isFavorite(card.id);
  const addToCartWithFeedback = useAddToCartWithFeedback();
  const inStock = card.inStock !== false;
  const isCustom = isCustomOrderCategory(card.category);
  const pageRef = useRef<HTMLDivElement>(null);
  useBackgroundBack(pageRef, card.category ? collectionPath(card.category) : "/collection");

  useEffect(() => {
    rememberCatalogReturnCardId(card.id);
  }, [card.id]);

  useEffect(() => {
    const name = card.category?.trim() ?? "";
    setHighlightCategory(name);
    return () => setHighlightCategory("");
  }, [card.category, card.id, setHighlightCategory]);

  const moreFromCategory = categoryCards.filter((c) => c.id !== card.id);

  /** Листание стрелками — по карточкам коллекции в порядке каталога. */
  const browseCards = useMemo(() => {
    const cat = card.category?.trim() ?? "";
    const pool = categoryCards.length > 0 ? categoryCards : [card];
    const inCategory = cat
      ? pool.filter((c) => (c.category?.trim() ?? "") === cat)
      : pool;
    const sorted =
      inCategory.length > 0
        ? sortSectionCardsForDefaultCatalog([...inCategory], pool)
        : [card];
    return sorted.some((c) => c.id === card.id) ? sorted : [card, ...sorted];
  }, [categoryCards, card]);

  const number = Math.max(0, browseCards.findIndex((c) => c.id === card.id)) + 1;

  const onFavoriteClick = useCallback(() => {
    const was = isFavorite(card.id);
    toggleFavorite(card);
    if (!was) setFavoritePopup(true);
  }, [card, isFavorite, toggleFavorite]);

  const addQty = useCallback(() => {
    const source = document.querySelector("[data-cart-fly-source]");
    addToCartWithFeedback(card, source as HTMLElement | null);
    for (let i = 1; i < qty; i++) addToCart(card);
  }, [addToCart, addToCartWithFeedback, card, qty]);

  const orderNow = useCallback(() => {
    addQty();
    router.push("/checkout");
  }, [addQty, router]);

  const subName = isTmntCategory(card.category)
    ? tmntCollectionName(card.subcategory, tmntCollections)
    : card.subcategory?.trim() ?? "";
  const aboutImage = card.backImage?.trim() || card.frontImage?.trim() || "";
  const accentStyle = { "--acc": collectionAccent(card.category ?? "") } as CSSProperties;

  return (
    <>
      <FavoritePopup show={favoritePopup} onClose={() => setFavoritePopup(false)} />

      <div ref={pageRef} className="ic-product">
        <div className="ic-product__grid">
          <div className="ic-product__left">
            <CardProductGallery card={card} browseCards={browseCards} />
          </div>

          <div className="ic-product__right">
            <section className="ic-panel" style={accentStyle}>
              <div className="ic-buy__top">
                {card.category ? (
                  <Link href={collectionPath(card.category)} className="ic-buy__col">
                    {card.category}
                  </Link>
                ) : null}
                <span className="ic-buy__no">№ {String(number).padStart(3, "0")}</span>
                <span className={inStock ? "ic-buy__stock" : "ic-buy__stock is-out"}>
                  {inStock ? "В наличии" : "Раскупили"}
                </span>
              </div>

              <h1 className="ic-buy__title">{card.title}</h1>

              {isCustom ? (
                <CustomOrderBuyPanel card={card} inStock={inStock} />
              ) : (
                <>
                  <div className="ic-buy__row">
                    <div className="ic-buy__price">
                      <CardPriceDualRow card={card} variant="product" />
                      <span className="ic-buy__per">за карточку</span>
                    </div>
                    <div className="ic-qty" role="group" aria-label="Количество">
                      <button
                        type="button"
                        aria-label="Меньше"
                        disabled={qty <= 1}
                        onClick={() => setQty((q) => Math.max(1, q - 1))}
                      >
                        −
                      </button>
                      <output aria-live="polite">{qty}</output>
                      <button
                        type="button"
                        aria-label="Больше"
                        disabled={qty >= MAX_QTY}
                        onClick={() => setQty((q) => Math.min(MAX_QTY, q + 1))}
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="ic-buy__cta">
                    <button
                      type="button"
                      className="ic-btn ic-btn--primary"
                      disabled={!inStock}
                      onClick={orderNow}
                    >
                      Заказать
                    </button>
                    <button
                      type="button"
                      className="ic-btn"
                      disabled={!inStock}
                      onClick={addQty}
                    >
                      В корзину
                    </button>
                    <button
                      type="button"
                      className={liked ? "ic-btn ic-btn--icon is-on" : "ic-btn ic-btn--icon"}
                      onClick={onFavoriteClick}
                      aria-pressed={liked}
                      aria-label={liked ? "Убрать из избранного" : "В избранное"}
                    >
                      <Heart className={`h-4 w-4 ${liked ? "fill-current" : ""}`} aria-hidden />
                    </button>
                  </div>
                </>
              )}

              <div className="ic-buy__tags">
                <span className="ic-tag">{formatRarityLabelsRu(card)}</span>
                {card.effect ? <span className="ic-tag">{effectLabel(card.effect)}</span> : null}
                {subName ? <span className="ic-tag">{subName}</span> : null}
                {card.isNew ? <span className="ic-tag">Новинка</span> : null}
              </div>
            </section>

            <section className="ic-panel">
              <div className="ic-panel__head">
                <h2 className="ic-panel__kicker">О персонаже</h2>
              </div>
              <div className="ic-about">
                <div className="ic-about__text">
                  <CardDescriptionText
                    text={card.description}
                    fallback="Описание появится позже."
                  />
                </div>
                {aboutImage && !cardRequiresAgeConfirmation(card) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={sizedImageSrc(aboutImage, IMAGE_W.compact)}
                    alt=""
                    className="ic-about__img"
                    loading="lazy"
                  />
                ) : null}
              </div>
            </section>

            {collections.length > 0 ? (
              <section className="ic-panel">
                <div className="ic-panel__head">
                  <h2 className="ic-panel__kicker ic-panel__kicker--lg">Другие коллекции</h2>
                  <Link href="/collection" className="ic-panel__more">
                    Все
                    <ChevronIcon className="h-3 w-3" />
                  </Link>
                </div>
                <ul className="ic-cols">
                  {collections.slice(0, 8).map((c) => (
                    <li key={c.href}>
                      <Link href={c.href}>
                        <span className="ic-cols__art">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={c.art}
                            alt=""
                            loading="lazy"
                            className={c.fit === "contain" ? "is-contain" : undefined}
                          />
                        </span>
                        <span className="ic-cols__name">{c.name}</span>
                        <span className="ic-cols__count">{cardsCountLabel(c.count)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        </div>

        {moreFromCategory.length > 0 ? (
          <CardMiniRail
            title={`Ещё из «${card.category}»`}
            cards={moreFromCategory}
          />
        ) : null}
      </div>
    </>
  );
}
