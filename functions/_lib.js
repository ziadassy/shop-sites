// Shared helpers for the order API (Cloudflare Pages Functions).
import { CATALOG } from "./_catalog.js";

export const STATUSES = ["new", "confirmed", "preparing", "shipped", "delivered", "canceled"];
export const LABELS = {
  new: "تم استلام الطلب",
  confirmed: "تم تأكيد الطلب",
  preparing: "جاري التحضير",
  shipped: "تم الشحن",
  delivered: "تم التسليم",
  canceled: "ملغي"
};

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    }
  });
}

export function fail(status, message) {
  return json({ error: message }, status);
}

export function digits(v) {
  return String(v == null ? "" : v).replace(/\D/g, "");
}

export function text(v, max) {
  return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
}

export function makeId() {
  const d = new Date();
  const p = (n) => (n < 10 ? "0" + n : "" + n);
  const stamp = String(d.getUTCFullYear()).slice(2) + p(d.getUTCMonth() + 1) + p(d.getUTCDate());
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  let rand = "";
  for (let i = 0; i < 4; i++) rand += alphabet[bytes[i] % alphabet.length];
  return "KH-" + stamp + "-" + rand;
}

/** Validate a client order against the server price table. Returns {order} or {error}. */
export function buildOrder(payload) {
  if (!payload || typeof payload !== "object") return { error: "الطلب مش مكتمل" };
  const c = payload.customer || {};
  const name = text(c.name, 80);
  const phone = digits(c.phone);
  const address = text(c.address, 200);
  const city = text(c.city, 40);
  const note = text(c.note, 300);

  if (name.length < 3) return { error: "الاسم ناقص" };
  if (phone.length < 10 || phone.length > 15) return { error: "رقم الموبايل مش صحيح" };
  if (address.length < 8) return { error: "العنوان ناقص" };

  const zoneEntry = Object.entries(CATALOG.zones).find(([, z]) => z.label === city);
  if (!zoneEntry) return { error: "منطقة الشحن غير معروفة" };

  const rawItems = Array.isArray(payload.items) ? payload.items : [];
  if (!rawItems.length || rawItems.length > 20) return { error: "الطلب فاضي أو كبير" };

  const items = [];
  let sub = 0;
  for (const raw of rawItems) {
    const id = text(raw && raw.id, 40);
    const product = CATALOG.products[id];
    if (!product) return { error: "فيه منتج مش موجود" };
    const size = text(raw.size, 6);
    const color = text(raw.color, 20);
    const qty = Math.floor(Number(raw.qty));
    if (!product.sizes.includes(size)) return { error: "المقاس مش متاح للمنتج " + product.name };
    if (!product.colors.includes(color)) return { error: "اللون مش متاح للمنتج " + product.name };
    if (!isFinite(qty) || qty < 1 || qty > 10) return { error: "الكمية غير صحيحة" };
    const line = product.price * qty;
    sub += line;
    items.push({ id, name: product.name, size, color, qty, price: product.price });
  }

  let ship = Number(zoneEntry[1].fee) || 0;
  if (CATALOG.freeOver && sub >= CATALOG.freeOver) ship = 0;

  return {
    order: {
      id: makeId(),
      createdAt: new Date().toISOString(),
      status: "new",
      customer: { name, phone, city, address, note },
      items,
      totals: { sub, ship, total: sub + ship },
      timeline: [{ status: "new", at: new Date().toISOString() }]
    }
  };
}

export function publicView(order) {
  return {
    id: order.id,
    createdAt: order.createdAt,
    status: order.status,
    statusLabel: LABELS[order.status] || order.status,
    customer: { name: maskName(order.customer && order.customer.name), city: (order.customer && order.customer.city) || "" },
    items: (order.items || []).map((l) => ({ name: l.name, size: l.size, color: l.color, qty: l.qty, price: l.price })),
    totals: order.totals,
    timeline: order.timeline || []
  };
}

export function maskName(name) {
  const s = String(name || "").trim();
  if (s.length <= 2) return s;
  return s.split(/\s+/).map((p) => p.charAt(0) + "•••").join(" ");
}

/** Constant-time-ish comparison for the admin token. */
export function sameToken(a, b) {
  const x = String(a || "");
  const y = String(b || "");
  if (!x || !y || x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

/** Very small per-IP rate limit backed by KV (5 writes / minute). */
export async function rateLimited(env, request, bucket, limit = 5) {
  if (!env.ORDERS) return false;
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const minute = Math.floor(Date.now() / 60000);
  const key = `rl:${bucket}:${ip}:${minute}`;
  const current = Number((await env.ORDERS.get(key)) || 0);
  if (current >= limit) return true;
  await env.ORDERS.put(key, String(current + 1), { expirationTtl: 120 });
  return false;
}
