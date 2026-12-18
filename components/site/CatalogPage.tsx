import Link from "next/link";
import { HomeCollection } from "@/app/components/HomeCollection";
import { toStorefrontCard } from "@/app/lib/cardsJson";
import { buildCollectionSummaries, cardsCountLabel } from "@/app/lib/collectionSummaries";
import { loadGitCatalogCards } from "@/app/lib/loadCatalogCards";
import { loadGitCategoryTiles } from "@/app/lib/loadCategoryTiles";
import { loadSiteChrome } from "@/app/lib/loadSiteChrome";
import { BoosterTile } from "./BoosterTile";
import { PencilIcon } from "./icons";

type Props = { title: string };

/** Каталог: плитки коллекций (как на витрине), ниже — все карточки с поиском и фильтрами. */
export async function CatalogPage({ title }: Props) {
  const [cards, tiles, chrome] = await Promise.all([
    loadGitCatalogCards(),
    loadGitCategoryTiles(),
    loadSiteChrome(),
  ]);
  const { summaries } = buildCollectionSummaries(cards, tiles);
  const storefront = cards.map(toStorefrontCard);

  return (
    <main className="hs relative min-h-screen overflow-x-hidden">
      <div className="hs-wrap">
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
                packCard={c.packCard}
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

      <section id="collection" className="hs-catalog scroll-mt-28" aria-labelledby="all-cards-title">
        <div className="hs-wrap">
          <div className="hs-section__head">
            <h2 id="all-cards-title" className="hs-h2">
              Все карточки
            </h2>
          </div>
        </div>
        <div className="mx-auto w-full max-w-[min(100%,1800px)] px-5 pb-16 sm:px-10 sm:pb-20">
          <HomeCollection cards={storefront} categories={tiles} />
        </div>
      </section>
    </main>
  );
}