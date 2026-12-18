"use client";

import { createContext, useContext, type ReactNode } from "react";

/** Обложка серии по названию коллекции (в нижнем регистре) — задник карточек. */
export type CardBacks = Readonly<Record<string, string>>;

const CardBacksContext = createContext<CardBacks>({});

export function CardBacksProvider({ backs, children }: { backs: CardBacks; children: ReactNode }) {
  return <CardBacksContext.Provider value={backs}>{children}</CardBacksContext.Provider>;
}

export function useCardBack(category: string | undefined): string | null {
  const backs = useContext(CardBacksContext);
  const key = category?.trim().toLowerCase() ?? "";
  return (key && backs[key]) || null;
}
