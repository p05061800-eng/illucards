/** Английское название коллекции для витрины на главной. */
const ENGLISH_NAME: Record<string, string> = {
  "очень странные дела": "Stranger Things",
  "трансформеры прайм": "Transformers Prime",
  "трансформеры": "Transformers",
  "берсерк": "Berserk",
  "динамо минск": "Dinamo Minsk",
  "наруто": "Naruto",
  "пацаны": "The Boys",
  "черепашки ниндзя": "TMNT",
  "атака титанов": "Attack on Titan",
  "футбол": "Football",
  "ван пис": "One Piece",
};

export function collectionEnglishName(name: string): string {
  return ENGLISH_NAME[name.trim().toLowerCase()] ?? name;
}
