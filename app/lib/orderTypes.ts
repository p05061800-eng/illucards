import type { DeliveryCountry } from "@/app/lib/delivery";
import type { CardRarity } from "@/app/lib/cardRarityTags";
import type { OrderPaymentMethod } from "@/app/lib/orderPayment";
import type { CustomOrderLineMeta } from "@/app/lib/customOrderDraft";

export type OrderLineIn = {
  id: string;
  lineKey?: string;
  title: string;
  quantity: number;
  /** Дополнительные копии макета (скидка 50%). */
  copyQuantity?: number;
  priceByn: number;
  priceRub: number;
  /** Лицевая картинка как в корзине (опционально для старых заказов). */
  frontImage?: string;
  category?: string;
  rarity?: CardRarity;
  /** Заполнено на сайте (/create) — бот не спрашивает фото и персонажей повторно. */
  customOrder?: CustomOrderLineMeta;
};

export type OrderStatus =
  | "new"
  | "confirmed"
  /** Клиент отправил чек оплаты — тогда заказ в ЛК, корзина очищается. */
  | "paid"
  | "shipped"
  | "sent"
  | "delivered"
  | "cancelled";

/** Запись в хранилище ORDERS (и ответ GET /api/order/:id). */
export type OrderRecord = {
  user_id?: number;
  username: string | null;
  items: OrderLineIn[];
  total: number;
  delivery: DeliveryCountry;
  status: OrderStatus;
  /** message_id уведомления админу в Telegram (пишет бот после подтверждения). */
  telegram_admin_message_id?: number;
  /** Способ оплаты, выбранный покупателем в Telegram после подтверждения заказа. */
  payment_method?: OrderPaymentMethod;
  /** Покупателю уже отправлено сообщение с заказом в Telegram (с сайта). */
  telegram_buyer_notified?: boolean;
  /** Адрес СДЭК, ФИО и телефон — из Telegram-бота после оплаты. */
  delivery_details?: string;
  /** Порядковый номер заказа покупателя (miheevlil1 → 1) — общий с ботом. */
  buyer_seq?: number;
  /** file_id скрина оплаты в Telegram (для синка между инстансами бота). */
  telegram_payment_proof_file_id?: string;
};
