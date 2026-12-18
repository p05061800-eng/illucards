"use client";

import Link from "next/link";
import { useMemo, useRef } from "react";
import type { CategoryTile } from "@/app/lib/categoriesJson";
import { collectionPath } from "@/app/lib/collectionAnchor";
import { STORE_HOME_PATH } from "@/app/lib/catalogHierarchyNav";

type Props = {
  tiles: CategoryTile[];
};

type Slot = {
  key: string;
  match: readonly string[];
  label: string;
  hrefName?: string;
  image?: string;
};

const FEATURED: readonly Slot[] = [
  { key: "marvel", match: ["marvel"], label: "Marvel" },
  { key: "dc", match: ["dc"], label: "DC" },
  { key: "naruto", match: ["naruto"], label: "Naruto" },
  { key: "stranger", match: ["stranger things"], label: "Stranger Things" },
  { key: "tmnt", match: ["tmnt"], label: "TMNT" },
  { key: "football", match: ["football"], label: "Football" },
  { key: "attack", match: ["attack on titan"], label: "Attack on Titan" },
  { key: "hockey", match: ["динамо минск", "hockey"], label: "Hockey" },
  {
    key: "transformers",
    match: ["трансформеры прайм", "transformers"],
    label: "Transformers",
  },
];

function plateSrc(tile: CategoryTile | undefined, fallback?: string): string {
  const plate = tile?.plateImage?.trim() ?? "";
  const banner = tile?.image?.trim() ?? "";
  return plate || banner || fallback || "";
}

/** Первый экран: объёмные карточки коллекций на чёрной поверхности. */
export function StartScreen({ tiles }: Props) {
  const tilted = useRef<HTMLElement | null>(null);
  const plates = useMemo(() => {
    const byName = new Map(
      tiles
        .filter((tile) => tile.name.trim())
        .map((tile) => [tile.name.trim().toLowerCase(), tile] as const),
    );
    return FEATURED.map((slot) => {
      const tile = slot.match
        .map((name) => byName.get(name))
        .find((item): item is CategoryTile => Boolean(item));
      return {
        ...slot,
        hrefName: slot.hrefName ?? tile?.name.trim() ?? "",
        src: plateSrc(tile, slot.image),
      };
    });
  }, [tiles]);

  function resetTilt() {
    tilted.current?.style.setProperty("--mx", "0");
    tilted.current?.style.setProperty("--my", "0");
    tilted.current = null;
  }

  function tiltAt(event: React.PointerEvent<HTMLDivElement>) {
    if (window.matchMedia("(hover: none)").matches) return;
    const plate = (event.target as HTMLElement).closest<HTMLElement>(".start-plate");
    if (tilted.current && tilted.current !== plate) resetTilt();
    if (!plate) return;
    const rect = plate.getBoundingClientRect();
    plate.style.setProperty("--mx", ((event.clientX - rect.left) / rect.width - 0.5).toFixed(3));
    plate.style.setProperty("--my", ((event.clientY - rect.top) / rect.height - 0.5).toFixed(3));
    tilted.current = plate;
  }

  return (
    <section className="start-screen" aria-label="IlluCards">
      <header className="start-screen-nav">
        <span className="start-screen-nav-mark">IlluCards</span>
        <Link href={STORE_HOME_PATH} className="start-screen-nav-link">
          Каталог
        </Link>
      </header>

      <div className="start-stage">
        <div className="start-board" onPointerMove={tiltAt} onPointerLeave={resetTilt}>
        {plates.map((slot) => {
          const body = (
            <span className="start-card">
              <span className="start-card-face">
                {slot.src ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={slot.src} alt="" className="start-plate-img" draggable={false} />
                ) : (
                  <span className="start-plate-fallback" aria-hidden="true" />
                )}
                <span className="start-card-shade" aria-hidden="true" />
                <span className="start-card-shine" aria-hidden="true" />
                <span className="start-plate-name">{slot.label}</span>
              </span>
            </span>
          );
          if (!slot.hrefName) {
            return (
              <div key={slot.key} className="start-plate" data-tile={slot.key}>
                {body}
              </div>
            );
          }
          return (
            <Link
              key={slot.key}
              href={collectionPath(slot.hrefName)}
              className="start-plate"
              data-tile={slot.key}
              aria-label={slot.label}
            >
              {body}
            </Link>
          );
        })}

        <div className="start-hero">
          <h1 className="start-screen-title">IlluCards</h1>
          <p className="start-screen-lead">
            Коллекционные карточки с 3D и варио-эффектом.
            <br />
            Выбери свою вселенную — или создай собственную карточку.
          </p>
        </div>
        </div>
      </div>
    </section>
  );
}
