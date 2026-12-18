"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FlipCard } from "@/components/flip/FlipCard";
import { BoosterPack } from "./BoosterPack";

type Props = {
  href: string;
  name: string;
  countLabel: string;
  packArt: string;
  packFit: "cover" | "contain";
  packCard?: string;
};

/**
 * Бустер в каталоге коллекций: при наведении (на телефоне — когда бустер в середине экрана)
 * из пачки выезжает карточка, её можно повернуть пальцем или мышью.
 */
export function BoosterTile({ href, name, countLabel, packArt, packFit, packCard }: Props) {
  const ref = useRef<HTMLAnchorElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia("(hover: none)").matches) return;
    const io = new IntersectionObserver(
      ([entry]) => setOpen(entry.isIntersecting),
      { rootMargin: "-30% 0px -25% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Link ref={ref} href={href} className="hs-booster" draggable={false}>
      <BoosterPack
        art={packArt}
        fit={packFit}
        open={open}
        cardSlot={
          packCard ? (
            <FlipCard
              frameA={packCard}
              back={packArt}
              alt={name}
              mode="grid"
              sweepOnMount={false}
              aspectRatio="791 / 1087"
              fit="cover"
              className="hs-pack__flip"
            />
          ) : undefined
        }
      />
      <span className="hs-booster__info">
        <b>{name}</b>
        <span>{countLabel}</span>
      </span>
    </Link>
  );
}
