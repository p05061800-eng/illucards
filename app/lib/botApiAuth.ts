import { NextResponse } from "next/server";
import { timingSafeEqualUtf8 } from "@/app/lib/adminSession";

/** Секреты, которыми бот на Render авторизуется к API сайта. */
export function botSyncSecrets(): string[] {
  const out: string[] = [];
  const order = process.env.ILLUCARDS_ORDER_UPDATE_SECRET?.trim();
  const sync = process.env.TELEGRAM_SYNC_API_SECRET?.trim();
  const login = process.env.ILLUCARDS_LOGIN_CODE_SYNC_SECRET?.trim();
  if (order) out.push(order);
  if (sync && !out.includes(sync)) out.push(sync);
  if (login && !out.includes(login)) out.push(login);
  return out;
}

export function botApiAuthRequired(): boolean {
  return botSyncSecrets().length > 0;
}

/** Секрет обязателен: без него эндпоинты бота раньше были открыты. */
export function rejectUnlessOrderUpdateSecret(request: Request): NextResponse | null {
  const status = orderUpdateSecretStatus(request);
  if (status === "ok") return null;
  if (status === "missing") {
    return NextResponse.json(
      { error: "Сервер: не задан ILLUCARDS_ORDER_UPDATE_SECRET" },
      { status: 503 },
    );
  }
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

export function orderUpdateSecretStatus(
  request: Request,
): "ok" | "missing" | "denied" {
  const secret = process.env.ILLUCARDS_ORDER_UPDATE_SECRET?.trim();
  if (!secret) return "missing";
  const auth = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  return timingSafeEqualUtf8(auth, expected) ? "ok" : "denied";
}

export function botBearerAuthorized(request: Request): boolean {
  const secrets = botSyncSecrets();
  if (!secrets.length) return false;
  const auth = (request.headers.get("authorization") || "").trim();
  if (!auth.toLowerCase().startsWith("bearer ")) return false;
  const tok = auth.slice(7).trim();
  return secrets.some((s) => timingSafeEqualUtf8(tok, s));
}
