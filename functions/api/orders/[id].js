// GET /api/orders/:id?phone=010... — public order status.
// Requires the phone the order was placed with; never returns the full address.
import { digits, fail, json, publicView, rateLimited } from "../../_lib.js";

export async function onRequestGet({ request, env, params }) {
  if (!env.ORDERS) return fail(503, "قاعدة البيانات مش متظبطة");
  if (await rateLimited(env, request, "track", 20)) return fail(429, "محاولات كتير، جرّب بعد دقيقة");

  const id = String((params && params.id) || "").trim().toUpperCase().slice(0, 24);
  if (!/^KH-\d{6}-[A-Z0-9]{4}$/.test(id)) return fail(400, "رقم الأوردر مش صحيح");

  const phone = digits(new URL(request.url).searchParams.get("phone"));
  if (phone.length < 10) return fail(400, "رقم الموبايل مطلوب");

  const raw = await env.ORDERS.get("order:" + id);
  if (!raw) return fail(404, "مش لاقيين أوردر بالرقم ده");

  const order = JSON.parse(raw);
  if (digits(order.customer && order.customer.phone) !== phone) {
    return fail(404, "مش لاقيين أوردر بالرقم ده");
  }
  return json(publicView(order));
}
