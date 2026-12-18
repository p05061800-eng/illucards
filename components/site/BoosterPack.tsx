import { memo, type ReactNode } from "react";

const POUCH = "/booster/pouch.webp";

type Props = {
  art: string;
  fit?: "cover" | "contain";
  card?: string;
  open?: boolean;
  eager?: boolean;
  /** Вместо картинки карточки — свой слой (например, флип-карточка). */
  cardSlot?: ReactNode;
};

/** Чёрный бустер с наклейкой коллекции: верх отрывается, из пачки выезжает карточка. */
export const BoosterPack = memo(function BoosterPack({
  art,
  fit = "cover",
  card,
  open = false,
  eager = false,
  cardSlot,
}: Props) {
  const loading = eager ? "eager" : "lazy";
  return (
    <span className={open ? "hs-pack is-open" : "hs-pack"}>
      {cardSlot ? (
        <span className="hs-pack__card hs-pack__card--slot">{cardSlot}</span>
      ) : card ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="hs-pack__card" src={card} alt="" draggable={false} loading={loading} />
      ) : null}
      <span className="hs-pack__body">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="hs-pack__foil" src={POUCH} alt="" draggable={false} loading={loading} />
        {art ? (
          <span className={`hs-pack__sticker hs-pack__sticker--${fit}`}>
            {fit === "contain" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="hs-pack__sticker-bg" src={art} alt="" draggable={false} loading={loading} />
            ) : null}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="hs-pack__sticker-art" src={art} alt="" draggable={false} loading={loading} />
          </span>
        ) : null}
      </span>
      <span className="hs-pack__top" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="hs-pack__foil" src={POUCH} alt="" draggable={false} loading={loading} />
      </span>
    </span>
  );
});
