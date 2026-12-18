/** Цвет подсветки бустера на главной (hex для CSS `color-mix`). */
const COLLECTION_GLOW: Record<string, string> = {
  marvel: "#ff2a2a",
  dc: "#2f6bff",
  tmnt: "#39d353",
  "stranger things": "#ff1f4b",
  "очень странные дела": "#ff1f4b",
  "the boys": "#ffd000",
  naruto: "#ff8a1f",
  football: "#2be0c8",
  "динамо минск": "#4f9bff",
  "трансформеры прайм": "#8f6bff",
  "берсерк": "#d4a937",
  "attack on titan": "#c4946a",
  "mortal kombat": "#38bdf8",
  "one piece": "#f97316",
};

const GLOW_FALLBACK = [
  "#ff2a2a",
  "#2f6bff",
  "#39d353",
  "#ffd000",
  "#8f6bff",
  "#ff8a1f",
  "#2be0c8",
];

export function collectionGlowColor(name: string, index = 0): string {
  return COLLECTION_GLOW[name.trim().toLowerCase()] ?? GLOW_FALLBACK[index % GLOW_FALLBACK.length];
}