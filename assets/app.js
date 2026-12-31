/* ============================================================
   Shared behaviour: nav, cart, checkout, filters, forms.
   No inline handlers, no eval, no innerHTML with user data.
   ============================================================ */
(function () {
  "use strict";

  var CFG = window.SITE || {};
  var KEY = "cart:" + (CFG.key || "demo");
  var CURRENCY = CFG.currency || "ج.م";

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function money(n) {
    var v = Math.round(Number(n) * 100) / 100;
    return v.toLocaleString("en-US", { maximumFractionDigits: 2 }) + " " + CURRENCY;
  }

  /* ---------- toast ---------- */
  var toastEl = null, toastTimer = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 2600);
  }

  /* ---------- mobile nav ---------- */
  var burger = $(".hamburger");
  if (burger) {
    burger.addEventListener("click", function () {
      var open = document.body.classList.toggle("nav-open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
    });
    $$(".main-nav a").forEach(function (a) {
      a.addEventListener("click", function () { document.body.classList.remove("nav-open"); });
    });
  }

  /* ---------- cart storage ---------- */
  function readCart() {
    var raw;
    try { raw = window.localStorage.getItem(KEY); } catch (e) { return []; }
    if (!raw) return [];
    var parsed;
    try { parsed = JSON.parse(raw); } catch (e) { return []; }
    if (!Array.isArray(parsed)) return [];
    var items = CFG.items || {};
    return parsed.map(function (row) {
      var id = row && typeof row.id === "string" ? row.id : "";
      var qty = row && Number(row.qty);
      if (!items[id] || !isFinite(qty)) return null;
      qty = Math.floor(qty);
      if (qty < 1) return null;
      return { id: id, qty: Math.min(qty, 99) };
    }).filter(Boolean);
  }

  function writeCart(lines) {
    try { window.localStorage.setItem(KEY, JSON.stringify(lines)); } catch (e) { /* storage full or blocked */ }
    syncCount();
  }

  function syncCount() {
    var n = readCart().reduce(function (sum, l) { return sum + l.qty; }, 0);
    $$(".cart-count").forEach(function (badge) {
      badge.textContent = String(n);
      badge.hidden = n === 0;
    });
  }

  function addToCart(id, qty) {
    var items = CFG.items || {};
    if (!items[id]) return;
    qty = Math.max(1, Math.min(99, parseInt(qty, 10) || 1));
    var lines = readCart();
    var found = null;
    for (var i = 0; i < lines.length; i++) { if (lines[i].id === id) { found = lines[i]; break; } }
    if (found) { found.qty = Math.min(99, found.qty + qty); }
    else { lines.push({ id: id, qty: qty }); }
    writeCart(lines);
    toast("اتضاف للسلة: " + items[id].name);
  }

  function setQty(id, qty) {
    var lines = readCart();
    for (var i = 0; i < lines.length; i++) {
      if (lines[i].id === id) {
        lines[i].qty = Math.max(0, Math.min(99, qty));
        if (lines[i].qty === 0) lines.splice(i, 1);
        break;
      }
    }
    writeCart(lines);
  }

  function totals(lines, zoneIndex) {
    var items = CFG.items || {};
    var sub = 0;
    lines.forEach(function (l) { sub += items[l.id].price * l.qty; });
    var zones = CFG.shipZones || [];
    var zone = zones[zoneIndex] || zones[0] || { fee: 0, label: "" };
    var fee = sub > 0 ? Number(zone.fee) || 0 : 0;
    var freeOver = Number(CFG.freeOver) || 0;
    if (freeOver > 0 && sub >= freeOver) fee = 0;
    return { sub: sub, fee: fee, total: sub + fee, zone: zone, freeOver: freeOver };
  }

  /* ---------- add buttons ---------- */
  document.addEventListener("click", function (ev) {
    var addBtn = ev.target.closest ? ev.target.closest("[data-add]") : null;
    if (addBtn) {
      ev.preventDefault();
      addToCart(addBtn.getAttribute("data-add"), addBtn.getAttribute("data-qty") || 1);
      return;
    }
    var inc = ev.target.closest ? ev.target.closest("[data-inc]") : null;
    if (inc) {
      ev.preventDefault();
      var row = inc.closest(".cart-row");
      var id = row ? row.getAttribute("data-id") : "";
      var cur = 0;
      readCart().forEach(function (l) { if (l.id === id) cur = l.qty; });
      setQty(id, cur + 1);
      renderCart();
      return;
    }
    var dec = ev.target.closest ? ev.target.closest("[data-dec]") : null;
    if (dec) {
      ev.preventDefault();
      var row2 = dec.closest(".cart-row");
      var id2 = row2 ? row2.getAttribute("data-id") : "";
      var cur2 = 0;
      readCart().forEach(function (l) { if (l.id === id2) cur2 = l.qty; });
      setQty(id2, cur2 - 1);
      renderCart();
      return;
    }
    var rem = ev.target.closest ? ev.target.closest("[data-remove]") : null;
    if (rem) {
      ev.preventDefault();
      setQty(rem.getAttribute("data-remove"), 0);
      renderCart();
      toast("اتشال من السلة");
    }
  });

  /* ---------- cart page ---------- */
  function renderCart() {
    var host = $("#cart-lines");
    if (!host) return;
    var items = CFG.items || {};
    var lines = readCart();
    host.textContent = "";

    if (!lines.length) {
      var empty = document.createElement("div");
      empty.className = "empty-state";
      var b = document.createElement("b");
      b.textContent = "السلة فاضية";
      var p = document.createElement("p");
      p.textContent = "اختار اللي يعجبك من القائمة وارجع هنا تكمل الطلب.";
      empty.appendChild(b);
      empty.appendChild(p);
      host.appendChild(empty);
      var summ = $("#cart-summary");
      if (summ) summ.hidden = true;
      return;
    }

    lines.forEach(function (line) {
      var item = items[line.id];
      var row = document.createElement("div");
      row.className = "cart-row";
      row.setAttribute("data-id", line.id);

      var img = document.createElement("img");
      img.className = "thumb";
      img.src = item.img;
      img.alt = item.name;
      img.loading = "lazy";
      img.width = 78; img.height = 78;

      var meta = document.createElement("div");
      var h = document.createElement("h4");
      h.textContent = item.name;
      var sub = document.createElement("div");
      sub.className = "meta";
      sub.textContent = money(item.price) + (item.unit ? " / " + item.unit : "");
      meta.appendChild(h);
      meta.appendChild(sub);

      var right = document.createElement("div");
      right.className = "right";
      var lineTotal = document.createElement("div");
      lineTotal.className = "price";
      lineTotal.textContent = money(item.price * line.qty);

      var qty = document.createElement("div");
      qty.className = "qty";
      var minus = document.createElement("button");
      minus.type = "button";
      minus.setAttribute("data-dec", "");
      minus.setAttribute("aria-label", "قلل الكمية");
      minus.textContent = "−";
      var out = document.createElement("output");
      out.textContent = String(line.qty);
      out.setAttribute("aria-label", "الكمية");
      var plus = document.createElement("button");
      plus.type = "button";
      plus.setAttribute("data-inc", "");
      plus.setAttribute("aria-label", "زود الكمية");
      plus.textContent = "+";
      qty.appendChild(minus); qty.appendChild(out); qty.appendChild(plus);

      var rm = document.createElement("button");
      rm.type = "button";
      rm.className = "remove";
      rm.setAttribute("data-remove", line.id);
      rm.textContent = "شيل";

      right.appendChild(lineTotal);
      right.appendChild(qty);
      right.appendChild(rm);

      row.appendChild(img);
      row.appendChild(meta);
      row.appendChild(right);
      host.appendChild(row);
    });

    updateSummary();
  }

  function zoneSelect() { return $("#zone"); }

  function updateSummary() {
    var lines = readCart();
    var items = CFG.items || {};
    var sel = zoneSelect();
    var idx = sel ? parseInt(sel.value, 10) || 0 : 0;
    var t = totals(lines, idx);

    var subEl = $("#sum-sub"), feeEl = $("#sum-fee"), totEl = $("#sum-total"), noteEl = $("#sum-note");
    if (subEl) subEl.textContent = money(t.sub);
    if (feeEl) feeEl.textContent = t.fee ? money(t.fee) : "مجانًا";
    if (totEl) totEl.textContent = money(t.total);
    if (noteEl) {
      if (t.freeOver > 0 && t.sub > 0 && t.sub < t.freeOver) {
        noteEl.textContent = "باقي " + money(t.freeOver - t.sub) + " وتوصيلك يبقى مجاني.";
        noteEl.hidden = false;
      } else {
        noteEl.hidden = true;
      }
    }
    $$("[data-summary-count]").forEach(function (n) {
      n.textContent = String(lines.reduce(function (s, l) { return s + l.qty; }, 0));
    });
  }

  var zsel = zoneSelect();
  if (zsel) zsel.addEventListener("change", updateSummary);

  /* ---------- product detail ---------- */
  function renderProduct() {
    var host = $("#product");
    if (!host) return;
    var items = CFG.items || {};
    var params = new URLSearchParams(window.location.search);
    var id = params.get("id") || "";
    if (!items[id]) {
      var keys = Object.keys(items);
      id = keys.length ? keys[0] : "";
    }
    if (!id) return;
    var item = items[id];
    document.title = item.name + " | " + (CFG.brand || "");

    var img = $("#product-img");
    if (img) { img.src = item.img; img.alt = item.name; }
    var name = $("#product-name"); if (name) name.textContent = item.name;
    var price = $("#product-price"); if (price) price.textContent = money(item.price);
    var unit = $("#product-unit"); if (unit) unit.textContent = item.unit || "";
    var desc = $("#product-desc"); if (desc) desc.textContent = item.desc || "";
    var long = $("#product-long"); if (long) long.textContent = item.long || "";
    var cat = $("#product-cat"); if (cat) cat.textContent = item.cat || "";
    var add = $("#product-add");
    if (add) { add.setAttribute("data-add", id); }
    var crumb = $("#crumb-name"); if (crumb) crumb.textContent = item.name;

    var specs = $("#product-specs");
    if (specs && item.specs) {
      specs.textContent = "";
      item.specs.forEach(function (pair) {
        var tr = document.createElement("tr");
        var th = document.createElement("td");
        th.textContent = pair[0];
        var td = document.createElement("td");
        td.textContent = pair[1];
        tr.appendChild(th); tr.appendChild(td);
        specs.appendChild(tr);
      });
    }

    var related = $("#related");
    if (related) {
      related.textContent = "";
      Object.keys(items).filter(function (k) { return k !== id; }).slice(0, 3).forEach(function (k) {
        related.appendChild(cardNode(k, items[k]));
      });
    }
  }

  function cardNode(k, item) {
    var a = document.createElement("a");
    a.className = "card";
    a.href = "product.html?id=" + encodeURIComponent(k);
    var media = document.createElement("div");
    media.className = "card-media";
    var img = document.createElement("img");
    img.src = item.img; img.alt = item.name; img.loading = "lazy";
    media.appendChild(img);
    var body = document.createElement("div");
    body.className = "card-body";
    var h = document.createElement("h3");
    h.textContent = item.name;
    var p = document.createElement("p");
    p.textContent = item.short || item.desc || "";
    var foot = document.createElement("div");
    foot.className = "card-foot";
    var pr = document.createElement("span");
    pr.className = "price";
    pr.textContent = money(item.price);
    var cta = document.createElement("span");
    cta.className = "pill";
    cta.textContent = "اعرف أكتر";
    foot.appendChild(pr); foot.appendChild(cta);
    body.appendChild(h); body.appendChild(p); body.appendChild(foot);
    a.appendChild(media); a.appendChild(body);
    return a;
  }

  /* ---------- filters / search ---------- */
  var searchInput = $("#shop-search");
  var catButtons = $$("[data-cat-filter]");
  var activeCat = "all";

  function applyFilters() {
    var q = (searchInput && searchInput.value ? searchInput.value : "").trim().toLowerCase();
    var cards = $$("#shop-grid .card");
    var shown = 0;
    cards.forEach(function (card) {
      var cat = card.getAttribute("data-cat") || "";
      var name = (card.getAttribute("data-name") || "").toLowerCase();
      var okCat = activeCat === "all" || cat === activeCat;
      var okQ = !q || name.indexOf(q) !== -1;
      var show = okCat && okQ;
      card.hidden = !show;
      if (show) shown++;
    });
    var countEl = $("#result-count");
    if (countEl) countEl.textContent = String(shown);
    var none = $("#no-results");
    if (none) none.hidden = shown !== 0;
  }

  if (searchInput) {
    searchInput.addEventListener("input", applyFilters);
  }
  catButtons.forEach(function (b) {
    b.addEventListener("click", function () {
      activeCat = b.getAttribute("data-cat-filter") || "all";
      catButtons.forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      applyFilters();
    });
  });

  /* ---------- forms -> WhatsApp (or phone when the site has no wa number) ---------- */
  function digits(s) { return String(s || "").replace(/[^\d+]/g, ""); }

  function waLink(text) {
    var number = CFG.wa || "";
    return "https://wa.me/" + number + "?text=" + encodeURIComponent(text);
  }

  function buildResultCard() {
    var form = $("#contact-form") || $("#booking-form") || $("#checkout-form");
    var host = form ? form.parentNode : document.body;
    var card = document.createElement("div");
    card.className = "form-card mt-3";
    card.id = "result-card";
    card.hidden = true;
    var h = document.createElement("h3");
    h.textContent = "الرسالة جاهزة";
    var p = document.createElement("p");
    p.className = "muted mt-1";
    p.textContent = "دي الرسالة اللي هتقولها للمحل. اضغط الزرار تحت وكلّمنا، أو انسخها وابعتها.";
    var pre = document.createElement("pre");
    pre.id = "result-text";
    pre.style.cssText = "white-space:pre-wrap;background:var(--surface-2);border:1px solid var(--line);border-radius:12px;padding:14px;font-family:inherit;font-size:.88rem;margin:14px 0";
    var send = document.createElement("a");
    send.id = "result-send";
    send.className = "btn btn-ghost btn-block";
    send.href = "#";
    card.appendChild(h); card.appendChild(p); card.appendChild(pre); card.appendChild(send);
    if (form && form.nextSibling) { host.insertBefore(card, form.nextSibling); }
    else { host.appendChild(card); }
    return card;
  }

  function showResult(text, note) {
    var card = $("#result-card"), pre = $("#result-text"), send = $("#result-send");
    if ((!card || !pre || !send) && CFG.wa) { window.open(waLink(text), "_blank", "noopener"); return; }
    if (!card || !pre || !send) { card = buildResultCard(); pre = $("#result-text"); send = $("#result-send"); }
    pre.textContent = text;
    if (CFG.wa) {
      send.href = waLink(text);
      send.textContent = "ابعت الرسالة";
    } else {
      send.href = "tel:" + (CFG.tel || "");
      send.textContent = "اتصل بينا";
      if (!$("#result-copy")) {
        var cp = document.createElement("button");
        cp.type = "button";
        cp.id = "result-copy";
        cp.className = "btn btn-ghost btn-sm mt-1";
        cp.textContent = "انسخ الرسالة";
        cp.addEventListener("click", function () {
          try { navigator.clipboard.writeText(text); toast("اتنسخت — الصقها في أي رسالة"); }
          catch (e) { toast("مش قادر أنسخ — علّم على النص وانسخه"); }
        });
        send.parentNode.insertBefore(cp, send.nextSibling);
      }
    }
    card.hidden = false;
    if (card.scrollIntoView) { card.scrollIntoView({ behavior: "smooth", block: "start" }); }
    toast(note || readyNote());
  }

  function readyNote() {
    return CFG.wa ? "جاهز — اضغط واتساب وابعته" : "جاهز — اتصل بينا وقوله";
  }

  function fieldError(field, msg) {
    var holder = field.closest(".field");
    if (!holder) return;
    holder.classList.toggle("invalid", !!msg);
    var err = holder.querySelector(".err");
    if (err) err.textContent = msg || "";
  }

  function validPhone(v) {
    var d = digits(v).replace(/\D/g, "");
    return d.length >= 10 && d.length <= 15;
  }

  function orderMessage(lines, t, customer) {
    var items = CFG.items || {};
    var out = [];
    out.push("طلب جديد من " + (CFG.brand || "الموقع"));
    out.push("----------------");
    lines.forEach(function (l) {
      var it = items[l.id];
      out.push("• " + it.name + " × " + l.qty + " = " + money(it.price * l.qty));
    });
    out.push("----------------");
    out.push("الإجمالي: " + money(t.sub));
    out.push("التوصيل (" + (t.zone.label || "—") + "): " + (t.fee ? money(t.fee) : "مجانًا"));
    out.push("المطلوب: " + money(t.total));
    out.push("----------------");
    out.push("الاسم: " + customer.name);
    out.push("الموبايل: " + customer.phone);
    if (customer.address) out.push("العنوان: " + customer.address);
    if (customer.note) out.push("ملاحظات: " + customer.note);
    return out.join("\n");
  }

  var checkoutForm = $("#checkout-form");
  if (checkoutForm) {
    checkoutForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var name = $("#f-name"), phone = $("#f-phone"), addr = $("#f-address"), note = $("#f-note");
      var ok = true;
      if (!name.value.trim() || name.value.trim().length < 3) { fieldError(name, "اكتب الاسم بالكامل"); ok = false; } else fieldError(name, "");
      if (!validPhone(phone.value)) { fieldError(phone, "رقم موبايل مش صحيح"); ok = false; } else fieldError(phone, "");
      if (addr && !addr.value.trim()) { fieldError(addr, "اكتب العنوان بالتفصيل"); ok = false; } else if (addr) fieldError(addr, "");
      if (!ok) { toast("راجع البيانات الناقصة"); return; }

      var lines = readCart();
      if (!lines.length) { toast("السلة فاضية"); return; }
      var sel = zoneSelect();
      var t = totals(lines, sel ? parseInt(sel.value, 10) || 0 : 0);
      var msg = orderMessage(lines, t, {
        name: name.value.trim().slice(0, 80),
        phone: digits(phone.value).slice(0, 20),
        address: addr ? addr.value.trim().slice(0, 200) : "",
        note: note ? note.value.trim().slice(0, 300) : ""
      });
      showResult(msg, CFG.wa ? "الطلب جاهز — اضغط واتساب وابعته" : "الطلب جاهز — اتصل بينا وقوله");
    });
  }

  var bookingForm = $("#booking-form");
  if (bookingForm) {
    bookingForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var name = $("#f-name"), phone = $("#f-phone"), service = $("#f-service"), day = $("#f-day"), time = $("#f-time");
      var ok = true;
      if (!name.value.trim() || name.value.trim().length < 3) { fieldError(name, "اكتب اسمك"); ok = false; } else fieldError(name, "");
      if (!validPhone(phone.value)) { fieldError(phone, "رقم موبايل مش صحيح"); ok = false; } else fieldError(phone, "");
      if (!service.value) { fieldError(service, "اختار الخدمة"); ok = false; } else fieldError(service, "");
      if (!day.value) { fieldError(day, "اختار اليوم"); ok = false; } else fieldError(day, "");
      if (!time.value) { fieldError(time, "اختار الميعاد"); ok = false; } else fieldError(time, "");
      if (!ok) { toast("راجع البيانات الناقصة"); return; }

      var msg = [
        "حجز ميعاد في " + (CFG.brand || ""),
        "----------------",
        "الخدمة: " + service.value,
        "اليوم: " + day.value,
        "الميعاد: " + time.value,
        "الاسم: " + name.value.trim().slice(0, 80),
        "الموبايل: " + digits(phone.value).slice(0, 20)
      ].join("\n");
      showResult(msg, CFG.wa ? "الحجز جاهز — اضغط واتساب وابعته" : "الحجز جاهز — اتصل بينا وقوله");
    });
  }

  var contactForm = $("#contact-form");
  if (contactForm) {
    contactForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var name = $("#f-name"), phone = $("#f-phone"), msgEl = $("#f-message");
      var ok = true;
      if (!name.value.trim()) { fieldError(name, "اكتب اسمك"); ok = false; } else fieldError(name, "");
      if (!validPhone(phone.value)) { fieldError(phone, "رقم موبايل مش صحيح"); ok = false; } else fieldError(phone, "");
      if (!msgEl.value.trim() || msgEl.value.trim().length < 5) { fieldError(msgEl, "اكتب رسالتك"); ok = false; } else fieldError(msgEl, "");
      if (!ok) { toast("راجع البيانات الناقصة"); return; }
      var text = [
        "رسالة من موقع " + (CFG.brand || ""),
        "----------------",
        "الاسم: " + name.value.trim().slice(0, 80),
        "الموبايل: " + digits(phone.value).slice(0, 20),
        "الرسالة: " + msgEl.value.trim().slice(0, 500)
      ].join("\n");
      showResult(text, CFG.wa ? "الرسالة جاهزة — اضغط واتساب وابعتها" : "الرسالة جاهزة — اتصل بينا وقولها");
    });
  }

  /* ---------- hours badge ---------- */
  var openEls = $$("[data-open-now]");
  if (openEls.length) {
    var now = new Date();
    var h = now.getHours() + now.getMinutes() / 60;
    var from = parseFloat(document.body.getAttribute("data-open-from") || "10");
    var to = parseFloat(document.body.getAttribute("data-open-to") || "24");
    var isOpen = to > from ? (h >= from && h < to) : (h >= from || h < to);
    openEls.forEach(function (el) {
      el.textContent = isOpen ? "مفتوح دلوقتي" : "مقفول دلوقتي";
      if (!isOpen) el.style.color = "var(--muted)";
    });
  }

  /* ---------- year ---------- */
  $$("[data-year]").forEach(function (el) { el.textContent = String(new Date().getFullYear()); });

  /* ---------- init ---------- */
  syncCount();
  renderCart();
  renderProduct();
  if (searchInput) applyFilters();
  updateSummary();
})();
