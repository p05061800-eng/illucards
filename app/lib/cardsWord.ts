export function cardsWord(n: number): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return "карточка";
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "карточки";
  return "карточек";
}

export function cardsCountLabel(n: number): string {
  return n > 0 ? `${n} ${cardsWord(n)}` : "Скоро";
}
