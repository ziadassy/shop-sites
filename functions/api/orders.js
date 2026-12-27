// POST /api/orders — create an order.
// Prices, shipping and totals are computed here from the server catalog.
import { buildOrder, fail, json, publicView, rateLimited } from "../_lib.js";

export async function onRequestPost({ request, env }) {
  if (!env.ORDERS) return fail(503, "قاعدة البيانات مش متظبطة");

  if (await rateLimited(env, request, "order")) {
    return fail(429, "محاولات كتير في وقت قصير، جرّب بعد دقيقة");
  }

  let payload;
  try {
    const raw = await request.text();
    if (raw.length > 20000) return fail(413, "الطلب كبير جدًا");
    payload = JSON.parse(raw);
  } catch (e) {
    return fail(400, "صيغة الطلب غلط");
  }

  const built = buildOrder(payload);
  if (built.error) return fail(400, built.error);

  const order = built.order;
  await env.ORDERS.put("order:" + order.id, JSON.stringify(order), {
    metadata: { status: order.status, total: order.totals.total, createdAt: order.createdAt }
  });

  return json(publicView(order), 201);
}

export async function onRequestGet() {
  return fail(405, "استخدم POST");
}
