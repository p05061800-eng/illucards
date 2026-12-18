import type { Metadata } from "next";
import { CatalogPage } from "@/components/site/CatalogPage";

/** После сохранения в админке `revalidatePath("/shop")` сразу обновляет витрину. */
export const revalidate = 60;

export const metadata: Metadata = {
  title: "Каталог — IlluCards",
  description: "Все коллекции и карточки IlluCards",
};

export default function ShopPage() {
  return <CatalogPage title="Каталог" />;
}
