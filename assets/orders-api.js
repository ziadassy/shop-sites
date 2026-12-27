/* ============================================================
   Orders client for the clothing demo.
   - Demo mode (default): orders are stored in this browser only.
   - Live mode: set window.SHOP_API = {enabled:true, base:''}
     and deploy functions/api (Cloudflare Pages Functions + KV).
   No secrets live in this file.
   ============================================================ */
(function () {
  "use strict";

  var CFG = window.SHOP_API || {};
  var LIVE = !!CFG.enabled;
  var BASE = (CFG.base || "").replace(/\/$/, "");
  var KEY = "orders:clothing:v1";
  var STATUSES = ["new", "confirmed", "preparing", "shipped", "delivered"];
  var LABELS = {
    new: "تم استلام الطلب",
    confirmed: "تم تأكيد الطلب",
    preparing: "جاري التحضير",
    shipped: "تم الشحن",
    delivered: "تم التسليم",
    canceled: "ملغي"
  };

  function readAll() {
    try {
      var raw = window.localStorage.getItem(KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }

  function writeAll(list) {
    try { window.localStorage.setItem(KEY, JSON.stringify(list.slice(-200))); } catch (e) { /* ignore */ }
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  function makeId() {
    var d = new Date();
    var stamp = String(d.getFullYear()).slice(2) + pad(d.getMonth() + 1) + pad(d.getDate());
    var alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    var rand = "";
    var buf = new Uint8Array(4);
    if (window.crypto && window.crypto.getRandomValues) { window.crypto.getRandomValues(buf); }
    for (var i = 0; i < 4; i++) { rand += alphabet[(buf[i] || Math.floor(Math.random() * 256)) % alphabet.length]; }
    return "KH-" + stamp + "-" + rand;
  }

  function nowIso() { return new Date().toISOString(); }

  function publicView(o) {
    return {
      id: o.id,
      createdAt: o.createdAt,
      status: o.status,
      statusLabel: LABELS[o.status] || o.status,
      customer: { name: maskName(o.customer && o.customer.name), city: (o.customer && o.customer.city) || "" },
      items: (o.items || []).map(function (l) {
        return { name: l.name, size: l.size, color: l.color, qty: l.qty, price: l.price };
      }),
      totals: o.totals,
      timeline: o.timeline || []
    };
  }

  function maskName(name) {
    var s = String(name || "").trim();
    if (s.length <= 2) return s;
    var parts = s.split(/\s+/);
    return parts.map(function (p) { return p.charAt(0) + "•••"; }).join(" ");
  }

  function digits(v) { return String(v || "").replace(/\D/g, ""); }

  /* ---------------- submit ---------------- */
  function submit(payload) {
    if (LIVE) {
      return fetch(BASE + "/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (body) {
          if (!r.ok) throw new Error(body.error || "تعذر إنشاء الطلب");
          return { ok: true, demo: false, order: body };
        });
      });
    }

    var order = {
      id: makeId(),
      createdAt: nowIso(),
      status: "new",
      demo: true,
      customer: payload.customer,
      items: payload.items,
      totals: payload.totals,
      timeline: [{ status: "new", at: nowIso() }]
    };
    var all = readAll();
    all.push(order);
    writeAll(all);
    return Promise.resolve({ ok: true, demo: true, order: publicView(order) });
  }

  /* ---------------- track ---------------- */
  function track(id, phone) {
    var cleanId = String(id || "").trim().toUpperCase();
    var cleanPhone = digits(phone);
    if (!cleanId) return Promise.reject(new Error("اكتب رقم الأوردر"));
    if (cleanPhone.length < 10) return Promise.reject(new Error("اكتب رقم الموبايل اللي طلبت بيه"));

    if (LIVE) {
      return fetch(BASE + "/api/orders/" + encodeURIComponent(cleanId) + "?phone=" + encodeURIComponent(cleanPhone))
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (body) {
            if (!r.ok) throw new Error(body.error || "مش لاقيين الأوردر");
            return { ok: true, demo: false, order: body };
          });
        });
    }

    var found = readAll().filter(function (o) {
      return String(o.id).toUpperCase() === cleanId && digits(o.customer && o.customer.phone) === cleanPhone;
    })[0];
    if (!found) return Promise.reject(new Error("مش لاقيين أوردر بالرقم ده. راجع رقم الأوردر والموبايل."));
    return Promise.resolve({ ok: true, demo: true, order: publicView(found) });
  }

  function getLocal(id) {
    var clean = String(id || "").trim().toUpperCase();
    var found = readAll().filter(function (o) { return String(o.id).toUpperCase() === clean; })[0];
    return found ? publicView(found) : null;
  }

  /* ---------------- admin ---------------- */
  function adminList(token) {
    if (LIVE) {
      return fetch(BASE + "/api/admin/orders", { headers: { Authorization: "Bearer " + token } })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (body) {
            if (!r.ok) throw new Error(body.error || "التوكن غلط");
            return { ok: true, demo: false, orders: body.orders || [] };
          });
        });
    }
    if (String(token) !== "demo1234") return Promise.reject(new Error("كلمة السر غلط (في الديمو: demo1234)"));
    var orders = readAll().slice().reverse().map(function (o) {
      var copy = JSON.parse(JSON.stringify(o));
      copy.statusLabel = LABELS[o.status] || o.status;
      return copy;
    });
    return Promise.resolve({ ok: true, demo: true, orders: orders });
  }

  function adminUpdate(token, id, status) {
    if (LIVE) {
      return fetch(BASE + "/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ id: id, status: status })
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (body) {
          if (!r.ok) throw new Error(body.error || "مش قادر أحدّث الطلب");
          return { ok: true };
        });
      });
    }
    var all = readAll();
    var changed = false;
    all.forEach(function (o) {
      if (o.id === id) {
        o.status = status;
        o.timeline = o.timeline || [];
        if (!o.timeline.some(function (t) { return t.status === status; })) {
          o.timeline.push({ status: status, at: nowIso() });
        }
        changed = true;
      }
    });
    if (changed) writeAll(all);
    return Promise.resolve({ ok: changed });
  }

  window.Orders = {
    live: LIVE,
    statuses: STATUSES,
    labels: LABELS,
    submit: submit,
    track: track,
    getLocal: getLocal,
    adminList: adminList,
    adminUpdate: adminUpdate,
    digits: digits
  };
})();
