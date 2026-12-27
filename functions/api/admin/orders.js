// /api/admin/orders — list orders and change status.
// Auth: Authorization: Bearer <ADMIN_TOKEN> (set as an env var in Cloudflare Pages).
import { fail, json, sameToken, STATUSES } from "../../_lib.js";

function authorized(request, env) {
  if (!env.ADMIN_TOKEN) return false;
  const header = request.headers.get("authorization") || "";
  const token = header.replace(/^Bearer\s+/i, "").trim();
  return sameToken(token, env.ADMIN_TOKEN);
}

export async function onRequestGet({ request, env }) {
  if (!env.ORDERS) return fail(503, "قاعدة البيانات مش متظبطة");
  if (!authorized(request, env)) return fail(401, "توكن غلط");

  const orders = [];
  let cursor;
  do {
    const page = await env.ORDERS.list({ prefix: "order:", cursor, limit: 100 });
    for (const key of page.keys) {
      const raw = await env.ORDERS.get(key.name);
      if (!raw) continue;
      const o = JSON.parse(raw);
      orders.push({
        id: o.id,
        createdAt: o.createdAt,
        status: o.status,
        customer: o.customer,
        items: o.items,
        totals: o.totals,
        timeline: o.timeline || []
      });
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);

  orders.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return json({ orders: orders.slice(0, 200) });
}

export async function onRequestPatch({ request, env }) {
  if (!env.ORDERS) return fail(503, "قاعدة البيانات مش متظبطة");
  if (!authorized(request, env)) return fail(401, "توكن غلط");

  let body;
  try { body = await request.json(); } catch (e) { return fail(400, "صيغة الطلب غلط"); }

  const id = String((body && body.id) || "").trim().toUpperCase();
  const status = String((body && body.status) || "").trim();
  if (!/^KH-\d{6}-[A-Z0-9]{4}$/.test(id)) return fail(400, "رقم الأوردر مش صحيح");
  if (!STATUSES.includes(status)) return fail(400, "حالة غير معروفة");

  const raw = await env.ORDERS.get("order:" + id);
  if (!raw) return fail(404, "الأوردر مش موجود");

  const order = JSON.parse(raw);
  order.status = status;
  order.timeline = Array.isArray(order.timeline) ? order.timeline : [];
  if (!order.timeline.some((t) => t.status === status)) {
    order.timeline.push({ status, at: new Date().toISOString() });
  }
  await env.ORDERS.put("order:" + id, JSON.stringify(order), {
    metadata: { status: order.status, total: order.totals.total, createdAt: order.createdAt }
  });
  return json({ ok: true, id, status });
}
