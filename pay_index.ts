// Supabase Edge Function "pay": покупки за Telegram Stars и за GRAM из кошелька игрока (проверка по блокчейну через toncenter)
// Секреты: BOT_TOKEN, PAY_WEBHOOK_SECRET; необязательно TONCENTER_API_KEY (бесплатный ключ из @tonapibot, снимает лимит 1 запрос/сек). Verify JWT выключить.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const BOT_TOKEN = Deno.env.get("BOT_TOKEN")!;
const WEBHOOK_SECRET = Deno.env.get("PAY_WEBHOOK_SECRET");
const TONCENTER_KEY = Deno.env.get("TONCENTER_API_KEY") || "";
const PROJECT_ADDR = "UQAX72keyBmirp-zfWBQPDNVKHNqNHo0xcaY_4sVPBxDE0bx"; // адрес проекта для приёма GRAM
const GRAM_WINDOW_MS = 2 * 3600_000; // заказ за GRAM ждёт оплату 2 часа

// Каталог на сервере: цены и награды нельзя подделать с телефона
const ITEMS: Record<string, { method: "stars" | "gram"; price: number; title: string; desc: string; reward: Record<string, number> }> = {
  stars_coins200: { method: "stars", price: 40, title: "200 млн монет", desc: "Мгновенное пополнение монет", reward: { coins: 200_000_000 } },
  pack05: { method: "gram", price: 0.5, title: "200 млн монет", desc: "Пополнение монет", reward: { coins: 200_000_000 } },
  pack1: { method: "gram", price: 1, title: "450 млн монет", desc: "Пополнение монет", reward: { coins: 450_000_000 } },
  pack2: { method: "gram", price: 2, title: "1 млрд монет", desc: "Пополнение монет", reward: { coins: 1_000_000_000 } },
  coinPack: { method: "gram", price: 15, title: "10 млрд монет", desc: "Пополнение монет", reward: { coins: 10_000_000_000 } },
  energyBoost: { method: "gram", price: 0.3, title: "x5 энергия 24 часа", desc: "Ускоренная регенерация", reward: { energyBoostHours: 24 } },
  maxEnergyBoost: { method: "gram", price: 0.5, title: "+500 макс. энергия", desc: "Навсегда", reward: { maxEnergy: 500 } },
  premiumBoost: { method: "gram", price: 5, title: "Премиум 30 дней", desc: "x1.5 добыча + x3 энергия", reward: { premiumDays: 30 } },
  walletFee: { method: "gram", price: 0.1, title: "Подключение кошелька", desc: "Единоразовый платёж", reward: { walletFee: 1 } },
};

const toNano = (p: number) => BigInt(Math.round(p * 1e9));

// Ищем среди последних транзакций проекта входящий перевод с нужным комментарием и суммой
export function findPayment(txs: any[], payload: string, nano: bigint): string | null {
  for (const t of txs || []) {
    const m = t?.in_msg;
    if (!m || t?.description?.aborted === true) continue;
    let val = 0n;
    try { val = BigInt(m.value ?? "0"); } catch { continue; }
    if (val < nano) continue;
    let ok = m.message_content?.decoded?.comment === payload;
    if (!ok && typeof m.message_content?.body === "string") {
      try { ok = atob(m.message_content.body).includes(payload); } catch { /* ignore */ }
    }
    if (ok && t.hash) return String(t.hash);
  }
  return null;
}

async function fetchTxs(): Promise<any[] | null> {
  const headers: Record<string, string> = {};
  if (TONCENTER_KEY) headers["X-API-Key"] = TONCENTER_KEY;
  for (let i = 0; i < 2; i++) {
    const r = await fetch(`https://toncenter.com/api/v3/transactions?account=${PROJECT_ADDR}&limit=100&sort=desc`, { headers });
    if (r.status === 429) { await new Promise((x) => setTimeout(x, 1200)); continue; }
    if (!r.ok) return null;
    const j = await r.json().catch(() => null);
    return Array.isArray(j?.transactions) ? j.transactions : null;
  }
  return null;
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const fail = (error: string, s = 400) => json({ ok: false, error }, s);

const enc = new TextEncoder();
async function hmac(key: Uint8Array, msg: string): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(msg)));
}
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");

async function verify(initData: string) {
  const p = new URLSearchParams(initData);
  const hash = p.get("hash");
  if (!hash) return null;
  p.delete("hash");
  const check = [...p.entries()].map(([k, v]) => `${k}=${v}`).sort().join("\n");
  const secret = await hmac(enc.encode("WebAppData"), BOT_TOKEN);
  if (hex(await hmac(secret, check)) !== hash) return null;
  if (Date.now() / 1000 - Number(p.get("auth_date") || 0) > 86400) return null;
  let user: any = null;
  try { user = JSON.parse(p.get("user") || "null"); } catch { /* ignore */ }
  return user?.id ? user : null;
}

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function tg(method: string, body: unknown) {
  const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return await r.json();
}

// ---------- Telegram webhook (pre_checkout_query и successful_payment) ----------
async function handleTelegram(update: any) {
  const pre = update.pre_checkout_query;
  if (pre) {
    const { data: o } = await db.from("ce_orders").select("tg_id,price,status,method").eq("payload", String(pre.invoice_payload || "")).maybeSingle();
    const ok = !!o && o.method === "stars" && o.status === "created" && o.tg_id === pre.from?.id &&
      pre.currency === "XTR" && Number(pre.total_amount) === Number(o.price);
    await tg("answerPreCheckoutQuery", ok
      ? { pre_checkout_query_id: pre.id, ok: true }
      : { pre_checkout_query_id: pre.id, ok: false, error_message: "Заказ не найден или устарел. Открой магазин в игре и попробуй снова." });
    return;
  }
  const sp = update.message?.successful_payment;
  if (sp) {
    const from = update.message.from?.id;
    const { data: row, error } = await db.from("ce_orders")
      .update({ status: "paid", paid_at: new Date().toISOString(), charge_id: String(sp.telegram_payment_charge_id) })
      .eq("payload", String(sp.invoice_payload || "")).eq("status", "created").eq("tg_id", from)
      .eq("price", Number(sp.total_amount)).select("item").maybeSingle();
    if (error) throw error; // Telegram повторит доставку
    if (row) {
      await tg("sendMessage", { chat_id: from, text: "✅ Оплата получена! Открой игру — награда уже ждёт тебя." });
    }
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return fail("method", 405);

  // запрос от Telegram: проверяем секретный заголовок
  const tgSecret = req.headers.get("x-telegram-bot-api-secret-token");
  if (tgSecret !== null) {
    if (!WEBHOOK_SECRET || tgSecret !== WEBHOOK_SECRET) return new Response("forbidden", { status: 403 });
    try { await handleTelegram(await req.json()); } catch (e) { console.error(e); return new Response("error", { status: 500 }); }
    return new Response("ok");
  }

  // запрос из игры
  let body: any;
  try { body = await req.json(); } catch { return fail("bad_json"); }
  const user = await verify(String(body.initData || ""));
  if (!user) return fail("unauthorized", 401);
  const id: number = user.id;
  const action = String(body.action || "");

  try {
    if (action === "stars_invoice") {
      const item = ITEMS[String(body.item || "")];
      if (!item || item.method !== "stars") return fail("bad_item");
      const { count } = await db.from("ce_orders").select("id", { count: "exact", head: true })
        .eq("tg_id", id).gte("created_at", new Date(Date.now() - 600000).toISOString());
      if ((count ?? 0) >= 10) return fail("too_many");
      const payload = "ce_" + crypto.randomUUID();
      const { error } = await db.from("ce_orders").insert({ tg_id: id, item: String(body.item), method: "stars", price: item.price, payload });
      if (error) throw error;
      const r = await tg("createInvoiceLink", {
        title: item.title, description: item.desc, payload, currency: "XTR",
        prices: [{ label: item.title, amount: item.price }],
      });
      if (!r.ok) { console.error(r); return fail("invoice_failed", 502); }
      return json({ ok: true, link: r.result });
    }

    if (action === "gram_order") {
      const key = String(body.item || "");
      const item = ITEMS[key];
      if (!item || item.method !== "gram") return fail("bad_item");
      if (key === "walletFee") {
        const { count: done } = await db.from("ce_orders").select("id", { count: "exact", head: true })
          .eq("tg_id", id).eq("item", "walletFee").in("status", ["paid", "claimed"]);
        if ((done ?? 0) > 0) return fail("already_paid");
      }
      const { count } = await db.from("ce_orders").select("id", { count: "exact", head: true })
        .eq("tg_id", id).gte("created_at", new Date(Date.now() - 600000).toISOString());
      if ((count ?? 0) >= 10) return fail("too_many");
      const payload = "ce_" + crypto.randomUUID();
      const { error } = await db.from("ce_orders").insert({ tg_id: id, item: key, method: "gram", price: item.price, payload });
      if (error) throw error;
      return json({ ok: true, payload, to: PROJECT_ADDR, nano: toNano(item.price).toString() });
    }

    if (action === "gram_verify") {
      const { data: open, error: e1 } = await db.from("ce_orders").select("id,item,payload,price")
        .eq("tg_id", id).eq("method", "gram").eq("status", "created")
        .gte("created_at", new Date(Date.now() - GRAM_WINDOW_MS).toISOString()).order("id").limit(10);
      if (e1) throw e1;
      if (!open || !open.length) return json({ ok: true, paid: 0, pending: 0 });
      const txs = await fetchTxs();
      if (!txs) return json({ ok: true, paid: 0, pending: open.length, retry: true });
      let paid = 0;
      for (const o of open) {
        const hash = findPayment(txs, String(o.payload), toNano(Number(o.price)));
        if (!hash) continue;
        const { data: row, error } = await db.from("ce_orders")
          .update({ status: "paid", paid_at: new Date().toISOString(), charge_id: hash })
          .eq("id", o.id).eq("status", "created").select("id").maybeSingle();
        if (error) { console.error(error); continue; }
        if (row) paid++;
      }
      return json({ ok: true, paid, pending: open.length - paid });
    }

    if (action === "orders") {
      const { data, error } = await db.from("ce_orders").select("id,item").eq("tg_id", id).eq("status", "paid").order("id").limit(50);
      if (error) throw error;
      const list = (data ?? []).filter((o: any) => ITEMS[o.item]).map((o: any) => ({ id: o.id, item: o.item, reward: ITEMS[o.item].reward }));
      return json({ ok: true, list });
    }

    if (action === "ack") {
      const ids = (Array.isArray(body.ids) ? body.ids : []).map((x: any) => Math.floor(Number(x))).filter((x: number) => Number.isFinite(x) && x > 0).slice(0, 50);
      if (ids.length) {
        const { error } = await db.from("ce_orders").update({ status: "claimed", claimed_at: new Date().toISOString() })
          .in("id", ids).eq("tg_id", id).eq("status", "paid");
        if (error) throw error;
      }
      return json({ ok: true });
    }

    return fail("unknown_action");
  } catch (e) {
    console.error(e);
    return fail("server", 500);
  }
});
