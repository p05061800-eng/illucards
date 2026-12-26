"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { collectionAccent } from "@/app/lib/collectionAccent";
import { BoosterPack } from "./BoosterPack";
import { diveIntoBooster } from "./boosterDive";

type Props = {
  href: string;
  name: string;
  countLabel: string;
  packArt: string;
  packFit: "cover" | "contain";
  packCard?: string;
};

/** Бустер в каталоге коллекций: на компьютере открывается при наведении и выпускает карточку, в коллекцию — по нажатию. */
export function BoosterTile({ href, name, countLabel, packArt, packFit, packCard }: Props) {
  const router = useRouter();
  const ref = useRef<HTMLAnchorElement>(null);

  return (
    <Link
      ref={ref}
      href={href}
      className="hs-booster"
      draggable={false}
      onNavigate={(e) => {
        const pack = ref.current?.querySelector<HTMLElement>(".hs-pack");
        if (!pack) return;
        const diving = diveIntoBooster(pack, {
          accent: collectionAccent(name),
          href,
          navigate: () => router.push(href),
        });
        if (!diving) return;
        e.preventDefault();
        router.prefetch(href);
      }}
    >
      <BoosterPack art={packArt} fit={packFit} card={packCard} />
      <span className="hs-booster__info">
        <b>{name}</b>
        <span>{countLabel}</span>
      </span>
    </Link>
  );
}
