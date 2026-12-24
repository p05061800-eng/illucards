"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import type { StoredCard } from "@/app/api/cards/route";
import { useAuth } from "@/app/context/AuthContext";
import { useCart } from "@/app/context/CartContext";
import { useCurrency } from "@/app/context/CurrencyContext";
import {
  customOrderCartTitle,
  CUSTOM_ORDER_STAT_VALUE_MAX_LEN,
  emptyCustomOrderStats,
  isCustomOrderDraftEmpty,
  sanitizeCustomOrderDraft,
  type CustomOrderDraft,
  type CustomOrderStat,
} from "@/app/lib/customOrderDraft";
import { formatCardPrice } from "@/app/lib/formatPrice";
import { playClick } from "@/app/lib/cartUx/playClick";
import "./builder.css";

type Props = {
  collections: { name: string }[];
  /** Служебная карточка «на заказ»: через неё заказ попадает в корзину. */
  orderCard: StoredCard | null;
  priceByn: number;
  priceRub: number;
};

const STAT_HINTS = [
  { name: "Сила", value: "90" },
  { name: "Интеллект", value: "75" },
  { name: "Скорость", value: "88" },
  { name: "Ловкость", value: "70" },
  { name: "Удача", value: "95" },
];

function draftKey(userId: number): string {
  return `illucards-custom-order-draft:${userId}`;
}

function readLocalDraft(userId: number): CustomOrderDraft | null {
  try {
    return sanitizeCustomOrderDraft(JSON.parse(localStorage.getItem(draftKey(userId)) || "null"));
  } catch {
    return null;
  }
}

function writeLocalDraft(userId: number, draft: CustomOrderDraft | null): void {
  try {
    if (!draft) localStorage.removeItem(draftKey(userId));
    else localStorage.setItem(draftKey(userId), JSON.stringify(draft));
  } catch {
    /* private mode / quota */
  }
}

async function uploadImage(file: File): Promise<string> {
  const fd = new FormData();
  fd.set("file", file);
  fd.set("purpose", "customer-photo");
  const res = await fetch("/api/upload", { method: "POST", body: fd });
  const data = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !data.url) throw new Error(data.error ?? "Не удалось загрузить фото");
  return data.url;
}

function Step({ n, title, optional, children }: { n: number; title: string; optional?: boolean; children: ReactNode }) {
  return (
    <section className="ic-cb-step" aria-labelledby={`cb-step-${n}`}>
      <h2 id={`cb-step-${n}`} className="ic-cb-step__title">
        <span>{n}</span>
        {title}
        {optional ? <em>необязательно</em> : null}
      </h2>
      {children}
    </section>
  );
}

function blankDraft(): CustomOrderDraft {
  return {
    universe: "",
    customUniverse: "",
    characters: "",
    photoUrl: "",
    title: "",
    description: "",
    cardNumber: "",
    stats: emptyCustomOrderStats(),
    savedAt: 0,
  };
}

function validate(draft: CustomOrderDraft): string | null {
  const universe = draft.customUniverse.trim() || draft.universe.trim();
  if (!universe) return "Выберите вселенную или напишите свою.";
  if (draft.characters.trim().length < 2) return "Напишите персонажа, в которого хотите перевоплотиться.";
  if (!draft.photoUrl) return "Пришлите ваше фото.";
  if (draft.title.trim().length < 2) return "Напишите название для карточки.";
  return null;
}

/** Конструктор карточки на заказ: шесть полей и черновик в аккаунте. */
export function CardBuilder({ collections, orderCard, priceByn, priceRub }: Props) {
  const { currency } = useCurrency();
  const { addCustomOrderToCart } = useCart();
  const { hydrated: authHydrated, primaryTelegramUserId } = useAuth();
  const photoRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const restoredFor = useRef<number | null>(null);
  const dirty = useRef(false);

  const [draft, setDraft] = useState<CustomOrderDraft>(blankDraft);
  const [listOpen, setListOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [canSave, setCanSave] = useState(false);

  const patch = useCallback((partial: Partial<CustomOrderDraft>) => {
    dirty.current = true;
    setDraft((prev) => ({ ...prev, ...partial, savedAt: Date.now() }));
  }, []);

  const setStat = useCallback((index: number, partial: Partial<CustomOrderStat>) => {
    dirty.current = true;
    setDraft((prev) => ({
      ...prev,
      savedAt: Date.now(),
      stats: prev.stats.map((row, i) => (i === index ? { ...row, ...partial } : row)),
    }));
  }, []);

  useEffect(() => {
    if (!listOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (!listRef.current?.contains(e.target as Node)) setListOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [listOpen]);

  useEffect(() => {
    if (!authHydrated) return;
    const userId = primaryTelegramUserId;
    if (userId == null) {
      setCanSave(false);
      return;
    }
    if (restoredFor.current === userId) {
      setCanSave(true);
      return;
    }
    restoredFor.current = userId;
    const local = readLocalDraft(userId);
    if (local && !dirty.current) setDraft(local);
    setCanSave(true);
    void fetch("/api/user-state", { credentials: "include", cache: "no-store" })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((data: { customOrderDraft?: unknown } | null) => {
        const remote = sanitizeCustomOrderDraft(data?.customOrderDraft);
        if (!remote || dirty.current) return;
        const localSaved = local?.savedAt ?? 0;
        if (remote.savedAt >= localSaved) setDraft(remote);
      })
      .catch(() => {});
  }, [authHydrated, primaryTelegramUserId]);

  useEffect(() => {
    if (!canSave || primaryTelegramUserId == null) return;
    const userId = primaryTelegramUserId;
    const payload = isCustomOrderDraftEmpty(draft) ? null : draft;
    writeLocalDraft(userId, payload);
    const timer = window.setTimeout(() => {
      void fetch("/api/user-state", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId, custom_order_draft: payload }),
      }).catch(() => {});
    }, 500);
    return () => window.clearTimeout(timer);
  }, [canSave, draft, primaryTelegramUserId]);

  const onPhoto = useCallback(async (file: File) => {
    setError(null);
    setUploading(true);
    try {
      const url = await uploadImage(file);
      patch({ photoUrl: url });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось загрузить фото");
    } finally {
      setUploading(false);
    }
  }, [patch]);

  const addToCart = useCallback(() => {
    if (!orderCard) return;
    const problem = validate(draft);
    if (problem) {
      setError(problem);
      setNotice(null);
      return;
    }
    const clean = sanitizeCustomOrderDraft({ ...draft, savedAt: Date.now() });
    if (!clean) return;
    const { savedAt: _savedAt, ...builderMeta } = clean;
    addCustomOrderToCart(
      {
        ...orderCard,
        title: customOrderCartTitle(clean),
        frontImage: clean.photoUrl || orderCard.frontImage,
      },
      1,
      0,
      builderMeta,
    );
    playClick();
    dirty.current = false;
    setDraft(blankDraft());
    setError(null);
    setNotice("Карточка в корзине");
    if (primaryTelegramUserId != null) writeLocalDraft(primaryTelegramUserId, null);
  }, [addCustomOrderToCart, draft, orderCard, primaryTelegramUserId]);

  const universeLabel = draft.universe || "Выберите вселенную";
  const shownUniverse = draft.customUniverse.trim() || draft.universe || "не выбрана";

  return (
    <main className="hs relative min-h-screen overflow-x-clip">
      <div className="ic-cb">
        <header className="ic-cb-head">
          <h1 className="hs-h2">
            Карточка <span className="hs-grad">на заказ</span>
          </h1>
          <p>Заполните карточку и добавьте её в корзину. В аккаунте черновик сохранится, если выйти со страницы.</p>
        </header>

        <div className="ic-cb-grid">
          <div className="ic-cb-steps">
            <Step n={1} title="Выберите вселенную для карточки">
              <div className="ic-cb-drop" ref={listRef}>
                <button
                  type="button"
                  className={listOpen ? "ic-cb-drop__btn is-open" : "ic-cb-drop__btn"}
                  aria-expanded={listOpen}
                  aria-haspopup="listbox"
                  onClick={() => setListOpen((v) => !v)}
                >
                  {universeLabel}
                </button>
                {listOpen ? (
                  <ul className="ic-cb-drop__list" role="listbox" aria-label="Вселенные">
                    {collections.map((c) => (
                      <li key={c.name}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={draft.universe === c.name}
                          className={draft.universe === c.name ? "is-on" : undefined}
                          onClick={() => {
                            patch({ universe: c.name });
                            setListOpen(false);
                          }}
                        >
                          {c.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
              <label className="ic-cb-label" htmlFor="cb-universe">
                Или напишите свою вселенную, если нет подходящей
              </label>
              <input
                id="cb-universe"
                className="ic-cb-input"
                value={draft.customUniverse}
                maxLength={80}
                placeholder="Например: Ведьмак"
                onChange={(e) => patch({ customUniverse: e.target.value })}
              />
              <p className="ic-cb-hint">Достаточно выбрать вселенную из списка или написать свою.</p>
            </Step>

            <Step n={2} title="Напишите персонажа, в которого хотите перевоплотиться">
              <input
                className="ic-cb-input"
                value={draft.characters}
                maxLength={240}
                placeholder="Например: Человек-паук или Человек-паук, Веном"
                onChange={(e) => patch({ characters: e.target.value })}
              />
              <p className="ic-cb-hint">Если на фото несколько человек, перечислите персонажей через запятую.</p>
            </Step>

            <Step n={3} title="Пришлите ваше фото">
              <button type="button" className={draft.photoUrl ? "ic-cb-photo has-img" : "ic-cb-photo"} onClick={() => photoRef.current?.click()}>
                {draft.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={draft.photoUrl} alt="Ваше фото для карточки" />
                ) : (
                  <span>{uploading ? "Загружаем…" : "Нажмите, чтобы выбрать фото"}</span>
                )}
              </button>
              <input
                ref={photoRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                onChange={(e: ChangeEvent<HTMLInputElement>) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void onPhoto(f);
                }}
              />
              <p className="ic-cb-hint">
                Например: селфи, фото в полный рост или общее фото с друзьями. Подойдёт любой размер, главное — чтобы лица было хорошо видно.
              </p>
            </Step>

            <Step n={4} title="Напишите название для карточки">
              <input
                className="ic-cb-input"
                value={draft.title}
                maxLength={80}
                placeholder="Например: Андрей-паук"
                onChange={(e) => patch({ title: e.target.value })}
              />
            </Step>

            <Step n={5} title="Напишите описание для карточки" optional>
              <textarea
                className="ic-cb-input"
                rows={3}
                maxLength={400}
                value={draft.description}
                placeholder="Например: Не каждая история начинается с укуса паука, некоторые с одной случайной встречи"
                onChange={(e) => patch({ description: e.target.value })}
              />
              <label className="ic-cb-label" htmlFor="cb-number">
                Номер карточки
              </label>
              <input
                id="cb-number"
                className="ic-cb-input ic-cb-input--short"
                value={draft.cardNumber}
                maxLength={4}
                placeholder="Например: 0042"
                onChange={(e) => patch({ cardNumber: e.target.value.slice(0, 4) })}
              />
              <p className="ic-cb-hint">Максимум 4 символа, например 0042 или A-07.</p>
            </Step>

            <Step n={6} title="Придумайте названия для характеристик и их значения" optional>
              <div className="ic-cb-stats">
                {draft.stats.map((row, i) => (
                  <div key={i} className="ic-cb-stat">
                    <input
                      className="ic-cb-input"
                      value={row.name}
                      maxLength={32}
                      placeholder={`Например: ${STAT_HINTS[i]?.name ?? "Сила"}`}
                      aria-label={`Название характеристики ${i + 1}`}
                      onChange={(e) => setStat(i, { name: e.target.value })}
                    />
                    <input
                      className="ic-cb-input ic-cb-input--stat-value"
                      value={row.value}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={CUSTOM_ORDER_STAT_VALUE_MAX_LEN}
                      placeholder={STAT_HINTS[i]?.value ?? "90"}
                      aria-label={`Значение характеристики ${i + 1}`}
                      onChange={(e) =>
                        setStat(i, {
                          value: e.target.value
                            .replace(/\D/g, "")
                            .slice(0, CUSTOM_ORDER_STAT_VALUE_MAX_LEN),
                        })
                      }
                    />
                  </div>
                ))}
              </div>
              <p className="ic-cb-hint">
                До пяти характеристик, значения цифрами (до трёх цифр), например «Сила — 100». Можно
                заполнить не все или оставить пустым.
              </p>
            </Step>
          </div>

          <aside className="ic-cb-aside">
            <div className="ic-cb-sum">
              <dl>
                <div>
                  <dt>Вселенная</dt>
                  <dd>{shownUniverse}</dd>
                </div>
                <div>
                  <dt>Персонаж</dt>
                  <dd>{draft.characters.trim() || "—"}</dd>
                </div>
                <div>
                  <dt>Название</dt>
                  <dd>{draft.title.trim() || "—"}</dd>
                </div>
                <div>
                  <dt>Номер</dt>
                  <dd>{draft.cardNumber.trim() || "—"}</dd>
                </div>
              </dl>
              <p className="ic-cb-total">
                <span>Итого</span>
                <b>{formatCardPrice(priceByn, currency, priceRub)}</b>
              </p>
              {error ? (
                <p className="ic-cb-err" role="alert">
                  {error}
                </p>
              ) : null}
              {notice ? (
                <p className="ic-cb-notice" role="status">
                  {notice}
                </p>
              ) : null}
              <button type="button" className="ic-cb-buy" disabled={!orderCard || uploading} onClick={addToCart}>
                В корзину
              </button>
              <p className="ic-cb-hint is-center">
                {orderCard
                  ? primaryTelegramUserId
                    ? "Черновик сохраняется в вашем аккаунте, пока карточка не окажется в корзине."
                    : "Войдите в аккаунт — тогда черновик сохранится, если вы случайно закроете страницу."
                  : "Приём заказов на свои карточки временно приостановлен."}
              </p>
            </div>
          </aside>
        </div>
      </div>
      {notice ? (
        <div className="ic-cb-toast" role="status">
          Карточка в корзине
        </div>
      ) : null}
    </main>
  );
}
