import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { HomeCollection } from "@/app/components/HomeCollection";
import { toStorefrontCard } from "@/app/lib/cardsJson";
import {
  cardBelongsToCollectionName,
  collectionPath,
  collectionSlugFromName,
  findCategoryNameBySlug,
  uniqueCollectionNames,
} from "@/app/lib/collectionAnchor";
import { loadCatalogCards, loadGitCatalogCards } from "@/app/lib/loadCatalogCards";
import { loadCategoryTiles, loadGitCategoryTiles } from "@/app/lib/loadCategoryTiles";
import { cardsWord } from "@/app/lib/cardsWord";
import { isCustomOrderCategory } from "@/app/lib/customOrderHeroCarousel";

export const revalidate = 60;
export const dynamicParams = true;

async function resolveCollection(slug: string) {
  const [cardsRaw, tiles] = await Promise.all([
    loadCatalogCards(),
    loadCategoryTiles(),
  ]);
  const names = uniqueCollectionNames(
    tiles,
    cardsRaw.map((c) => c.category ?? ""),
  );
  const name = findCategoryNameBySlug(slug, names);
  if (!name) return null;
  const cards = cardsRaw
    .filter((c) => cardBelongsToCollectionName(c.category, name))
    .map(toStorefrontCard);
  const tile = tiles.find((t) => t.name.trim() === name);
  const cover = tile?.plateImage?.trim() || tile?.image?.trim() || cards[0]?.frontImage || "";
  const backdropWide = tile?.backdropImage?.trim() || "";
  const backdrop = backdropWide || tile?.image?.trim() || "";
  const backdropMobile = tile?.mobileImage?.trim() || "";
  return { name, cards, tiles, cover, backdrop, backdropWide, backdropMobile };
}

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  try {
    const [cardsRaw, tiles] = await Promise.all([
      loadGitCatalogCards(),
      loadGitCategoryTiles(),
    ]);
    return uniqueCollectionNames(
      tiles,
      cardsRaw.map((c) => c.category ?? ""),
    ).map((name) => ({ slug: collectionSlugFromName(name) }));
  } catch {
    return [];
  }
}

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
};

function catalogPageFromSearch(raw: string | string[] | undefined): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await resolveCollection(slug);
  if (!data) {
    return { title: "Коллекция — IlluCards" };
  }
  const url = `https://www.illucards.by${collectionPath(data.name)}`;
  return {
    title: `${data.name} — IlluCards`,
    description: `Коллекция ${data.name} — карточки IlluCards`,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "ru_BY",
      url,
      siteName: "IlluCards",
      title: `${data.name} — IlluCards`,
    },
  };
}

export default async function CollectionSlugPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const data = await resolveCollection(slug);
  if (!data) notFound();
  const catalogPage = catalogPageFromSearch((await searchParams).page);

  return (
    <main className="hs main relative min-h-screen overflow-x-hidden text-white">
      {data.backdrop ? (
        <div
          className={[
            "hs-collection-backdrop",
            data.backdropMobile ? "hs-collection-backdrop--tall" : "",
            data.backdropWide ? "hs-collection-backdrop--wide" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          aria-hidden
        >
          <picture>
            {data.backdropMobile ? (
              <source media="(max-width: 767px)" srcSet={data.backdropMobile} />
            ) : null}
            <img src={data.backdrop} alt="" fetchPriority="high" />
          </picture>
        </div>
      ) : null}
      <header className="hs-collection-wrap hs-collection-head">
        <div className="hs-collection-head__back">
          <Link href="/collection" className="hs-pill">
            ← Все коллекции
          </Link>
        </div>
        {data.cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={data.cover} alt="" className="hs-collection-head__cover" />
        ) : null}
        <div className="hs-collection-head__text">
          <h1 className="hs-collection-head__title">{data.name}</h1>
          <p className="hs-collection-head__sub">
            {isCustomOrderCategory(data.name)
              ? "Карточка с твоим героем — нажми, чтобы заказать"
              : data.cards.length > 0
                ? `${data.cards.length} ${cardsWord(data.cards.length)} — нажми, чтобы заказать`
                : "Карточки серии скоро появятся — любого героя можно заказать уже сейчас"}
          </p>
        </div>
      </header>
      <div
        id="collection"
        className="hs-collection-wrap relative z-[1] scroll-mt-28 pb-16 sm:pb-20"
      >
        <HomeCollection
          cards={data.cards}
          categories={data.tiles}
          lockedCategory={data.name}
          catalogPage={catalogPage}
        />
      </div>
    </main>
  );
}
