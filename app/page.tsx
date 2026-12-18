import { HomeStorefront } from "@/components/home/HomeStorefront";
import { loadHomeStorefront } from "./lib/loadHomeStorefront";

export const revalidate = 60;

export default async function HomePage() {
  const data = await loadHomeStorefront();
  return <HomeStorefront data={data} />;
}
