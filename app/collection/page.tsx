import type { Metadata } from "next";
import { CatalogPage } from "@/components/site/CatalogPage";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Коллекции — IlluCards",
  description: "Все коллекции карточек IlluCards",
  alternates: { canonical: "https://www.illucards.by/collection" },
  openGraph: {
    type: "website",
    locale: "ru_BY",
    url: "https://www.illucards.by/collection",
    siteName: "IlluCards",
    title: "Коллекции — IlluCards",
  },
};

export default function CollectionIndexPage() {
  return <CatalogPage title="Коллекции" />;
}
