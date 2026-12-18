/** Нормализация + транслит: запрос на RU или EN находит совпадения в обоих написаниях. */

export function normalizeSearchText(s: string): string {
  return s.toLowerCase().replace(/ё/g, "е").trim();
}

const LATIN_TO_CYRILLIC: [RegExp, string][] = [
  [/shch/g, "щ"],
  [/sch/g, "щ"],
  [/sh/g, "ш"],
  [/ch/g, "ч"],
  [/zh/g, "ж"],
  [/ya/g, "я"],
  [/yu/g, "ю"],
  [/yo/g, "ё"],
  [/ye/g, "е"],
  [/ts/g, "ц"],
  [/kh/g, "х"],
  [/ju/g, "ю"],
  [/ja/g, "я"],
  [/a/g, "а"],
  [/b/g, "б"],
  [/c/g, "к"],
  [/d/g, "д"],
  [/e/g, "е"],
  [/f/g, "ф"],
  [/g/g, "г"],
  [/h/g, "х"],
  [/i/g, "и"],
  [/j/g, "й"],
  [/k/g, "к"],
  [/l/g, "л"],
  [/m/g, "м"],
  [/n/g, "н"],
  [/o/g, "о"],
  [/p/g, "п"],
  [/q/g, "к"],
  [/r/g, "р"],
  [/s/g, "с"],
  [/t/g, "т"],
  [/u/g, "у"],
  [/v/g, "в"],
  [/w/g, "в"],
  [/x/g, "кс"],
  [/y/g, "й"],
  [/z/g, "з"],
];

const CYRILLIC_TO_LATIN: [RegExp, string][] = [
  [/щ/g, "shch"],
  [/ш/g, "sh"],
  [/ч/g, "ch"],
  [/ж/g, "zh"],
  [/ю/g, "yu"],
  [/я/g, "ya"],
  [/ё/g, "yo"],
  [/й/g, "y"],
  [/ъ/g, ""],
  [/ь/g, ""],
  [/а/g, "a"],
  [/б/g, "b"],
  [/в/g, "v"],
  [/г/g, "g"],
  [/д/g, "d"],
  [/е/g, "e"],
  [/з/g, "z"],
  [/и/g, "i"],
  [/к/g, "k"],
  [/л/g, "l"],
  [/м/g, "m"],
  [/н/g, "n"],
  [/о/g, "o"],
  [/п/g, "p"],
  [/р/g, "r"],
  [/с/g, "s"],
  [/т/g, "t"],
  [/у/g, "u"],
  [/ф/g, "f"],
  [/х/g, "h"],
  [/ц/g, "ts"],
  [/ы/g, "y"],
  [/э/g, "e"],
];

function hasCyrillic(s: string): boolean {
  return /[а-я]/.test(s);
}

function hasLatin(s: string): boolean {
  return /[a-z]/.test(s);
}

export function latinToCyrillic(input: string): string {
  let s = normalizeSearchText(input);
  for (const [re, rep] of LATIN_TO_CYRILLIC) s = s.replace(re, rep);
  return s;
}

export function cyrillicToLatin(input: string): string {
  let s = normalizeSearchText(input);
  for (const [re, rep] of CYRILLIC_TO_LATIN) s = s.replace(re, rep);
  return s;
}

/** Варианты строки для сопоставления (оригинал + транслит). */
export function searchTextVariants(text: string): string[] {
  const base = normalizeSearchText(text);
  if (!base) return [];
  const out = new Set<string>([base]);
  if (hasLatin(base)) out.add(latinToCyrillic(base));
  if (hasCyrillic(base)) out.add(cyrillicToLatin(base));
  return [...out];
}

export function bilingualIncludes(haystack: string, needle: string): boolean {
  const n = needle.trim();
  if (!n) return true;
  const hay = searchTextVariants(haystack);
  const need = searchTextVariants(n);
  return need.some((q) => q.length > 0 && hay.some((h) => h.includes(q)));
}

export function bilingualTitleEquals(a: string, b: string): boolean {
  const av = searchTextVariants(a);
  const bv = searchTextVariants(b);
  return av.some((x) => bv.some((y) => x === y));
}

export function bilingualFieldsMatch(
  fields: (string | null | undefined)[],
  query: string,
): boolean {
  const combined = fields.filter(Boolean).join(" ");
  return bilingualIncludes(combined, query);
}