/** Цвет подсветки сцены для коллекции в витрине. */
const ACCENTS: Record<string, string> = {
  marvel: "#ef233c",
  dc: "#3b82f6",
  tmnt: "#22c55e",
  "stranger things": "#e11d48",
  "the boys": "#f59e0b",
  naruto: "#fb923c",
  football: "#10b981",
  "динамо минск": "#2563eb",
  "трансформеры прайм": "#06b6d4",
  берсерк: "#dc2626",
  "one piece": "#facc15",
  "attack on titan": "#b45309",
  "mortal kombat": "#eab308",
};

const FALLBACK = ["#a855f7", "#ec4899", "#8b5cf6", "#d946ef", "#6366f1"];

export function collectionAccent(name: string): string {
  const key = name.trim().toLowerCase();
  if (ACCENTS[key]) return ACCENTS[key];
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return FALLBACK[h % FALLBACK.length]!;
}
