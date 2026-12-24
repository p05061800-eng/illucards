import { randomUUID } from "crypto";
import { parseCardRarity } from "@/app/lib/cardRarityTags";
import { deliveryCharge, normalizeDeliveryCountry, type DeliveryCountry } from "@/app/lib/delivery";
import type { OrderLineIn, OrderRecord } from "@/app/lib/orderTypes";
import {
  assignBuyerSeqForNewOrder,
  getOrder,
  saveOrderRecord,
} from "@/app/lib/ordersStore";
import { sanitizeOrderLineImageUrl } from "@/app/lib/sanitizeOrderLineImageUrl";
import { cartLineGoodsTotal } from "@/app/lib/customOrderPricing";
import { sanitizeCustomOrderLineMeta } from "@/app/lib/customOrderDraft";

export { ORDERS_DIR } from "@/app/lib/orderPaths";
export type { OrderLineIn } from "@/app/lib/orderTypes";

export function parseDeliveryCountry(v: unknown): DeliveryCountry | null {
  return normalizeDeliveryCountry(v);
}

export function parseOptionalTelegramUserId(v: unknown): number | undefined {
  if (v === undefined || v === null) return undefined;
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n) || n <= 0 || n > 1e12) return undefined;
  return Math.floor(n);
}

export function parseOptionalUsername(v: unknown): string | null | undefined {
  if (v === undefined || v === null) return undefined;
  if (typeof v !== "string") return undefined;
  const t = v.trim().replace(/^@/, "").slice(0, 64);
  if (!/^[a-zA-Z0-9_]*$/.test(t)) return undefined;
  return t || null;
}

export function normalizeOrderItems(raw: unknown): OrderLineIn[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  if (raw.length > 80) return null;
  const out: OrderLineIn[] = [];
  for (const row of raw) {
    if (typeof row !== "object" || row === null) return null;
    const o = row as Record<string, unknown>;
    const id = typeof o.id === "string" ? o.id.trim() : "";
    const title = typeof o.title === "string" ? o.title.trim() : "";
    const q = typeof o.quantity === "number" ? o.quantity : Number(o.quantity);
    const priceByn =
      typeof o.priceByn === "number" ? o.priceByn : Number(o.priceByn);
    const priceRub =
      typeof o.priceRub === "number" ? o.priceRub : Number(o.priceRub);
    if (!id || !title) return null;
    if (!Number.isFinite(q) || q < 1 || q > 99 || !Number.isInteger(q))
      return null;
    if (!Number.isFinite(priceByn) || priceByn < 0 || priceByn > 1_000_000)
      return null;
    if (!Number.isFinite(priceRub) || priceRub < 0 || priceRub > 50_000_000)
      return null;
    const cqRaw =
      typeof o.copyQuantity === "number"
        ? o.copyQuantity
        : Number(o.copyQuantity);
    const copyQuantity =
      Number.isFinite(cqRaw) && cqRaw > 0 && Number.isInteger(cqRaw)
        ? Math.min(99, cqRaw)
        : 0;
    const lineKeyRaw =
      typeof o.lineKey === "string" ? o.lineKey.trim().slice(0, 80) : "";
    const lineOut: OrderLineIn = {
      id: id.slice(0, 120),
      ...(lineKeyRaw ? { lineKey: lineKeyRaw } : {}),
      title: title.slice(0, 300),
      quantity: q,
      ...(copyQuantity > 0 ? { copyQuantity } : {}),
      priceByn,
      priceRub: Math.round(priceRub),
    };
    const img = sanitizeOrderLineImageUrl(o.frontImage);
    if (img) lineOut.frontImage = img;
    const catRaw = o.category;
    if (typeof catRaw === "string") {
      const cat = catRaw.trim().slice(0, 120);
      if (cat) lineOut.category = cat;
    }
    if (typeof o.rarity === "string" && o.rarity.trim()) {
      lineOut.rarity = parseCardRarity(o.rarity);
    }
    const customOrder = sanitizeCustomOrderLineMeta(o.customOrder ?? o.custom_order);
    if (customOrder) lineOut.customOrder = customOrder;
    out.push(lineOut);
  }
  return out;
}

const TOTAL_EPS = 0.05;

export function parseClientOrderId(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const id = v.trim();
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      id,
    )
  ) {
    return undefined;
  }
  return id;
}

export type PersistOrderInput = {
  orderId?: string;
  deliveryCountry: DeliveryCountry;
  items: OrderLineIn[];
  userId?: number;
  username?: string | null;
  clientTotalByn: number;
};

export type PersistOrderResult =
  | {
      ok: true;
      orderId: string;
      totalByn: number;
      buyerSeq?: number;
      reused?: boolean;
    }
  | { ok: false; error: string; status: number };

/** Сохраняет заказ в ORDERS и на диск. */
export async function persistOrder(
  input: PersistOrderInput,
): Promise<PersistOrderResult> {
  const {
    orderId: requestedOrderId,
    deliveryCountry,
    items,
    userId,
    username,
    clientTotalByn,
  } = input;

  if (!Number.isFinite(clientTotalByn) || clientTotalByn < 0) {
    return { ok: false, error: "Некорректная сумма заказа", status: 400 };
  }

  const goodsByn =
    Math.round(
      items.reduce((s, l) => s + cartLineGoodsTotal(l).byn, 0) * 100,
    ) / 100;
  const d = deliveryCharge(deliveryCountry);
  const orderBynCharged = Math.round((goodsByn + d.amountByn) * 100) / 100;

  if (Math.abs(orderBynCharged - clientTotalByn) > TOTAL_EPS) {
    return { ok: false, error: "Сумма заказа не совпадает с корзиной", status: 400 };
  }

  if (requestedOrderId) {
    const existing = await getOrder(requestedOrderId);
    if (existing) {
      const sameUser =
        userId == null ||
        existing.user_id == null ||
        existing.user_id === userId;
      if (!sameUser) {
        return { ok: false, error: "Заказ уже существует", status: 409 };
      }
      return {
        ok: true,
        orderId: requestedOrderId,
        totalByn:
          typeof existing.total === "number" && Number.isFinite(existing.total)
            ? existing.total
            : orderBynCharged,
        buyerSeq:
          existing.buyer_seq != null && existing.buyer_seq > 0
            ? existing.buyer_seq
            : undefined,
        reused: true,
      };
    }
  }

  const orderId = requestedOrderId ?? randomUUID();
  const buyer_seq =
    userId != null && userId > 0
      ? await assignBuyerSeqForNewOrder(userId)
      : undefined;

  const record: OrderRecord = {
    ...(userId != null && userId > 0 ? { user_id: userId } : {}),
    username: username ?? null,
    items,
    total: orderBynCharged,
    delivery: deliveryCountry,
    status: "new",
    ...(buyer_seq != null && buyer_seq > 0 ? { buyer_seq } : {}),
  };

  await saveOrderRecord(orderId, record);

  return {
    ok: true,
    orderId,
    totalByn: orderBynCharged,
    buyerSeq: buyer_seq != null && buyer_seq > 0 ? buyer_seq : undefined,
  };
}
