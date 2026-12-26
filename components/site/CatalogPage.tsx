import Link from "next/link";
import { buildCollectionSummaries, cardsCountLabel } from "@/app/lib/collectionSummaries";
import { loadCatalogCards } from "@/app/lib/loadCatalogCards";
import { loadCategoryTiles } from "@/app/lib/loadCategoryTiles";
import { loadSiteChrome } from "@/app/lib/loadSiteChrome";
import { BoosterTile } from "./BoosterTile";
import { CatalogIndexSearch } from "./CatalogIndexSearch";
import { PencilIcon } from "./icons";

type Props = { title: string };

/** Каталог коллекций: бустеры. На компьютере при наведении выезжает карточка серии. */
export async function CatalogPage({ title }: Props) {
  const [cards, tiles, chrome] = await Promise.all([
    loadCatalogCards(),
    loadCategoryTiles(),
    loadSiteChrome(),
  ]);
  const { summaries } = buildCollectionSummaries(cards, tiles);

  return (
    <main className="hs relative min-h-screen overflow-x-hidden">
      <CatalogIndexSearch items={chrome.search} />
      <div className="hs-wrap pb-16 sm:pb-20">
        <header className="hs-page-head">
          <h1 className="hs-h2">{title}</h1>
          <p>Выбери вселенную — внутри все карточки серии. Или найди героя через поиск в шапке.</p>
        </header>

        <ul className="hs-collections">
          {summaries.map((c) => (
            <li key={c.name}>
              <BoosterTile
                href={c.href}
                name={c.name}
                countLabel={cardsCountLabel(c.count)}
                packArt={c.packArt}
                packFit={c.packFit}
                packCard={c.packCard || undefined}
              />
            </li>
          ))}
          {chrome.customOrderHref ? (
            <li>
              <Link href={chrome.customOrderHref} className="hs-collection hs-collection--custom">
                <PencilIcon className="hs-collection__icon" />
                <span className="hs-collection__meta">
                  <span className="hs-collection__name">Своя карточка</span>
                  <span className="hs-collection__count">С любым героем — нажми, чтобы заказать</span>
                </span>
              </Link>
            </li>
          ) : null}
        </ul>
      </div>
    </main>
  );
}
