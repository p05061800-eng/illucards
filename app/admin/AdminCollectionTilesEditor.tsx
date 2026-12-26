"use client";

import { useCallback, useEffect, useState } from "react";
import type { CategoryTile } from "@/app/lib/categoriesJson";
import { CUSTOM_ORDER_CATEGORY_NAME } from "@/app/lib/categoriesJson";
import { collectionEnglishName } from "@/app/lib/collectionEnglishName";
import { adminFetch, readAdminError } from "@/app/lib/adminFetch";
import { ADMIN_IMAGE_ACCEPT, prepareAdminImage } from "@/app/lib/prepareAdminImage";

function isShopCategory(name: string): boolean {
  const n = name.trim().toLowerCase();
  if (!n) return false;
  if (n === CUSTOM_ORDER_CATEGORY_NAME.toLowerCase()) return false;
  return !n.includes("на заказ");
}

function previewSrc(cat: CategoryTile): string {
  return cat.tileImage?.trim() || cat.packImage?.trim() || cat.plateImage?.trim() || cat.image?.trim() || "";
}

export function AdminCollectionTilesEditor() {
  const [cats, setCats] = useState<CategoryTile[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    adminFetch("/api/categories")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: unknown) => {
        if (cancelled) return;
        if (Array.isArray(data)) setCats(data as CategoryTile[]);
      })
      .catch(() => {
        if (!cancelled) setCats([]);
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      const res = await adminFetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cats),
      });
      if (!res.ok) {
        window.alert(await readAdminError(res));
        return;
      }
      window.alert("Сохранено");
    } catch {
      window.alert("Сеть оборвалась при сохранении. Откройте https://www.illucards.by/admin и попробуйте снова.");
    } finally {
      setSaving(false);
    }
  };

  const upload = useCallback(async (file: File, index: number) => {
    setUploadingKey(String(index));
    try {
      const formData = new FormData();
      formData.append("file", await prepareAdminImage(file));
      formData.append("purpose", "logo");

      const res = await adminFetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        window.alert(data.error ?? "Ошибка загрузки");
        return;
      }

      setCats((prev) => {
        if (!prev[index]) return prev;
        const next = [...prev];
        next[index] = { ...next[index], tileImage: data.url! };
        return next;
      });
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Ошибка загрузки");
    } finally {
      setUploadingKey(null);
    }
  }, []);

  const clearTile = (index: number) => {
    setCats((prev) => {
      if (!prev[index]) return prev;
      const next = [...prev];
      const row = { ...next[index] };
      delete row.tileImage;
      next[index] = row;
      return next;
    });
  };

  if (!loaded) {
    return <p className="text-zinc-400">Загрузка…</p>;
  }

  const busy = uploadingKey !== null;
  const rows = cats
    .map((cat, index) => ({ cat, index }))
    .filter(({ cat }) => isShopCategory(cat.name));

  return (
    <div>
      <p className="mb-6 max-w-2xl text-sm text-zinc-500">
        Эти картинки стоят на плитках «Популярные коллекции» на главной.
        Наклейка бустера от этого не меняется. Пока своя картинка не задана,
        плитка берёт наклейку бустера.
      </p>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map(({ cat, index }) => {
          const src = previewSrc(cat);
          const own = Boolean(cat.tileImage?.trim());
          return (
            <div
              key={`${cat.name}-${index}`}
              className="rounded-2xl border border-white/10 bg-zinc-950/60 p-4"
            >
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <h2 className="text-sm font-semibold text-zinc-100">
                  {collectionEnglishName(cat.name)}
                </h2>
                <span className="text-[11px] text-zinc-500">
                  {own ? "своя картинка" : "как наклейка бустера"}
                </span>
              </div>

              <div className="relative mb-3 overflow-hidden rounded-[18px] border border-purple-400/30 bg-zinc-900">
                <div className="relative aspect-[16/8.5]">
                  {src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={src}
                      alt=""
                      className="absolute inset-0 h-full w-full object-cover object-[50%_8%]"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-zinc-600">
                      нет картинки
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <span className="absolute bottom-3 left-3 text-sm font-semibold uppercase tracking-wide text-white">
                    {collectionEnglishName(cat.name)}
                  </span>
                </div>
              </div>

              <label className="flex cursor-pointer flex-col gap-1 text-xs text-zinc-400">
                {uploadingKey === String(index) ? "Загрузка…" : "Заменить картинку"}
                <input
                  type="file"
                  accept={ADMIN_IMAGE_ACCEPT}
                  disabled={busy}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void upload(file, index);
                    e.target.value = "";
                  }}
                  className="max-w-full text-zinc-300 file:mr-2 file:rounded file:border-0 file:bg-purple-600 file:px-3 file:py-1.5 file:text-xs file:text-white"
                />
              </label>

              {own ? (
                <button
                  type="button"
                  onClick={() => clearTile(index)}
                  className="mt-3 rounded border border-white/20 bg-black/50 px-2 py-1 text-xs text-zinc-400 hover:border-zinc-500 hover:text-white"
                >
                  Вернуть наклейку бустера
                </button>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="mt-6">
        <button
          type="button"
          disabled={saving || busy}
          onClick={() => void save()}
          className="rounded bg-purple-500 px-4 py-2 text-sm font-medium text-white hover:bg-purple-400 disabled:opacity-50"
        >
          {saving ? "Сохранение…" : "Сохранить"}
        </button>
      </div>
    </div>
  );
}
