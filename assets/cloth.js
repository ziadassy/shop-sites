/* ============================================================
   Clothing store behaviour: variants, cart, checkout, tracking, admin.
   ============================================================ */
(function () {
  "use strict";

  var C = window.CATALOG || { products: {}, shipZones: [], freeOver: 0 };
  var KEY = "cart:clothing:v1";
  var CURRENCY = "ج.م";

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function money(n) { return (Math.round(Number(n) * 100) / 100).toLocaleString("en-US") + " " + CURRENCY; }

  var toastEl = null, timer = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "toast";
      toastEl.setAttribute("role", "status");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(timer);
    timer = setTimeout(function () { toastEl.classList.remove("show"); }, 2600);
  }

  /* ---------------- cart ---------------- */
  function readCart() {
    try {
      var raw = window.localStorage.getItem(KEY);
      var list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) return [];
      return list.map(function (l) {
        var p = l && C.products[l.id];
        var qty = Math.floor(Number(l && l.qty));
        if (!p || !isFinite(qty) || qty < 1) return null;
        var color = p.colors.some(function (c) { return c[0] === l.color; }) ? l.color : p.colors[0][0];
        var size = p.sizes.indexOf(l.size) !== -1 ? l.size : p.sizes[0];
        return { id: l.id, size: size, color: color, qty: Math.min(qty, 10) };
      }).filter(Boolean);
    } catch (e) { return []; }
  }

  function writeCart(lines) {
    try { window.localStorage.setItem(KEY, JSON.stringify(lines)); } catch (e) { /* ignore */ }
    syncCount();
  }

  function syncCount() {
    var n = readCart().reduce(function (s, l) { return s + l.qty; }, 0);
    $$("[data-cart-count]").forEach(function (el) {
      el.textContent = String(n);
      el.hidden = n === 0;
    });
  }

  function addLine(id, size, color, qty) {
    var lines = readCart();
    var found = null;
    lines.forEach(function (l) { if (l.id === id && l.size === size && l.color === color) found = l; });
    if (found) found.qty = Math.min(10, found.qty + qty);
    else lines.push({ id: id, size: size, color: color, qty: qty });
    writeCart(lines);
    toast("اتضاف للسلة");
  }

  function setQty(id, size, color, qty) {
    var lines = readCart();
    lines.forEach(function (l, i) {
      if (l.id === id && l.size === size && l.color === color) {
        if (qty <= 0) lines.splice(i, 1); else l.qty = Math.min(10, qty);
      }
    });
    writeCart(lines);
  }

  function zoneFee(sub, idx) {
    var zone = C.shipZones[idx] || C.shipZones[0] || { fee: 0, label: "" };
    var fee = Number(zone.fee) || 0;
    if (C.freeOver && sub >= C.freeOver) fee = 0;
    return { fee: fee, zone: zone };
  }

  function totals(lines, idx) {
    var sub = 0;
    lines.forEach(function (l) { sub += C.products[l.id].price * l.qty; });
    var z = zoneFee(sub, idx);
    return { sub: sub, fee: z.fee, total: sub + z.fee, zone: z.zone };
  }

  /* ---------------- product page ---------------- */
  var pdp = $("#pdp");
  if (pdp) {
    var pid = pdp.getAttribute("data-id");
    var product = C.products[pid];
    var state = { size: product.sizes[0], color: product.colors[0][0] };
    var garment = $$("#garment-shape .g-body");
    var media = $(".pdp-media");

    function paint(colorHex) {
      garment.forEach(function (el) { el.setAttribute("fill", colorHex); });
      if (media) media.style.background = "rgba(" + hexRgb(colorHex) + ",.16)";
    }
    function hexRgb(h) {
      var v = String(h || "").replace("#", "");
      if (v.length !== 6) return "230,222,210";
      return parseInt(v.slice(0, 2), 16) + "," + parseInt(v.slice(2, 4), 16) + "," + parseInt(v.slice(4, 6), 16);
    }

    $$("[data-size]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.size = b.getAttribute("data-size");
        $$("[data-size]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      });
    });
    $$("[data-color]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.color = b.getAttribute("data-color");
        paint(b.getAttribute("data-hex"));
        $$("[data-color]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      });
    });
    var addBtn = $("#pdp-add");
    if (addBtn) {
      addBtn.addEventListener("click", function () {
        addLine(pid, state.size, state.color, 1);
      });
    }
  }

  /* ---------------- shop filters ---------------- */
  var grid = $("#shop-grid");
  if (grid) {
    var f = { cat: "all", size: "all", color: "all", max: 0, q: "" };
    var maxInput = $("#price-max");
    if (maxInput) f.max = Number(maxInput.value);

    function apply() {
      var shown = 0;
      $$(".pcard", grid).forEach(function (card) {
        var okCat = f.cat === "all" || card.getAttribute("data-cat") === f.cat;
        var sizes = (card.getAttribute("data-sizes") || "").split(",");
        var colors = (card.getAttribute("data-colors") || "").split(",");
        var okSize = f.size === "all" || sizes.indexOf(f.size) !== -1;
        var okColor = f.color === "all" || colors.indexOf(f.color) !== -1;
        var price = Number(card.getAttribute("data-price")) || 0;
        var okPrice = !f.max || price <= f.max;
        var name = (card.getAttribute("data-name") || "").toLowerCase();
        var okQ = !f.q || name.indexOf(f.q) !== -1;
        var show = okCat && okSize && okColor && okPrice && okQ;
        card.hidden = !show;
        if (show) shown++;
      });
      var count = $("#result-count");
      if (count) count.textContent = String(shown);
      var none = $("#no-results");
      if (none) none.hidden = shown !== 0;
    }

    $$("[data-filter-cat]").forEach(function (b) {
      b.addEventListener("click", function () {
        f.cat = b.getAttribute("data-filter-cat");
        $$("[data-filter-cat]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        apply();
      });
    });
    $$("[data-filter-size]").forEach(function (b) {
      b.addEventListener("click", function () {
        f.size = b.getAttribute("data-filter-size");
        $$("[data-filter-size]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        apply();
      });
    });
    $$("[data-filter-color]").forEach(function (b) {
      b.addEventListener("click", function () {
        f.color = b.getAttribute("data-filter-color");
        $$("[data-filter-color]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        apply();
      });
    });
    if (maxInput) {
      maxInput.addEventListener("input", function () {
        f.max = Number(maxInput.value);
        var out = $("#price-max-out");
        if (out) out.textContent = money(f.max);
        apply();
      });
    }
    var search = $("#shop-search");
    if (search) search.addEventListener("input", function () { f.q = search.value.trim().toLowerCase(); apply(); });
    apply();
  }

  /* ---------------- cart page ---------------- */
  function renderCart() {
    var host = $("#cart-lines");
    if (!host) return;
    var lines = readCart();
    host.textContent = "";

    if (!lines.length) {
      var empty = document.createElement("div");
      empty.className = "empty-state";
      var b = document.createElement("b");
      b.textContent = "السلة فاضية";
      var p = document.createElement("p");
      p.textContent = "اختار قطعة من المتجر وارجع هنا تكمل الطلب.";
      empty.appendChild(b); empty.appendChild(p);
      host.appendChild(empty);
      var sum = $("#cart-summary");
      if (sum) sum.hidden = true;
      return;
    }

    lines.forEach(function (line) {
      var prod = C.products[line.id];
      var row = document.createElement("div");
      row.className = "cart-row";

      var dot = document.createElement("div");
      dot.className = "thumb";
      dot.style.background = colorHex(prod, line.color);
      dot.style.borderRadius = "10px";

      var meta = document.createElement("div");
      var h = document.createElement("h4");
      var link = document.createElement("a");
      link.href = "product-" + line.id + ".html";
      link.textContent = prod.name;
      h.appendChild(link);
      var sub = document.createElement("div");
      sub.className = "meta";
      sub.textContent = "مقاس " + line.size + " · " + line.color + " · " + money(prod.price);
      meta.appendChild(h); meta.appendChild(sub);

      var right = document.createElement("div");
      right.className = "right";
      var total = document.createElement("div");
      total.className = "price";
      total.textContent = money(prod.price * line.qty);

      var qty = document.createElement("div");
      qty.className = "qty";
      var minus = document.createElement("button");
      minus.type = "button"; minus.textContent = "−"; minus.setAttribute("aria-label", "قلل");
      minus.addEventListener("click", function () { setQty(line.id, line.size, line.color, line.qty - 1); renderCart(); });
      var out = document.createElement("output");
      out.textContent = String(line.qty);
      var plus = document.createElement("button");
      plus.type = "button"; plus.textContent = "+"; plus.setAttribute("aria-label", "زود");
      plus.addEventListener("click", function () { setQty(line.id, line.size, line.color, line.qty + 1); renderCart(); });
      qty.appendChild(minus); qty.appendChild(out); qty.appendChild(plus);

      var rm = document.createElement("button");
      rm.type = "button"; rm.className = "remove"; rm.textContent = "شيل";
      rm.addEventListener("click", function () { setQty(line.id, line.size, line.color, 0); renderCart(); toast("اتشال من السلة"); });

      right.appendChild(total); right.appendChild(qty); right.appendChild(rm);
      row.appendChild(dot); row.appendChild(meta); row.appendChild(right);
      host.appendChild(row);
    });

    updateSummary();
  }

  function colorHex(prod, name) {
    var found = prod.colors.filter(function (c) { return c[0] === name; })[0];
    return found ? found[1] : "#e6ded2";
  }

  function zoneIndex() {
    var sel = $("#zone");
    return sel ? parseInt(sel.value, 10) || 0 : 0;
  }

  function updateSummary() {
    var t = totals(readCart(), zoneIndex());
    var set = function (id, v) { var el = $(id); if (el) el.textContent = v; };
    set("#sum-sub", money(t.sub));
    set("#sum-fee", t.fee ? money(t.fee) : "مجانًا");
    set("#sum-total", money(t.total));
    var note = $("#sum-note");
    if (note) {
      if (C.freeOver && t.sub > 0 && t.sub < C.freeOver) {
        note.textContent = "باقي " + money(C.freeOver - t.sub) + " والشحن مجاني.";
        note.hidden = false;
      } else { note.hidden = true; }
    }
  }

  var zoneSel = $("#zone");
  if (zoneSel) zoneSel.addEventListener("change", updateSummary);

  /* ---------------- checkout ---------------- */
  var form = $("#checkout-form");
  if (form) {
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var name = $("#f-name"), phone = $("#f-phone"), addr = $("#f-address"), city = $("#zone"), note = $("#f-note");
      var ok = true;
      function err(el, msg) {
        var holder = el.closest(".field");
        if (!holder) return;
        holder.classList.toggle("invalid", !!msg);
        var e = holder.querySelector(".err");
        if (e) e.textContent = msg || "";
      }
      if (!name.value.trim() || name.value.trim().length < 3) { err(name, "اكتب الاسم بالكامل"); ok = false; } else err(name, "");
      var d = window.Orders.digits(phone.value);
      if (d.length < 10 || d.length > 15) { err(phone, "رقم موبايل مش صحيح"); ok = false; } else err(phone, "");
      if (!addr.value.trim() || addr.value.trim().length < 8) { err(addr, "اكتب العنوان بالتفصيل"); ok = false; } else err(addr, "");
      if (!ok) { toast("راجع البيانات الناقصة"); return; }

      var lines = readCart();
      if (!lines.length) { toast("السلة فاضية"); return; }
      var t = totals(lines, zoneIndex());
      var items = lines.map(function (l) {
        var p = C.products[l.id];
        return { id: l.id, name: p.name, size: l.size, color: l.color, qty: l.qty, price: p.price };
      });

      var btn = form.querySelector("button[type=submit]");
      if (btn) { btn.disabled = true; btn.textContent = "بنجهّز الطلب…"; }

      window.Orders.submit({
        customer: {
          name: name.value.trim().slice(0, 80),
          phone: d,
          city: t.zone.label || "",
          address: addr.value.trim().slice(0, 200),
          note: (note && note.value.trim().slice(0, 300)) || ""
        },
        items: items,
        totals: { sub: t.sub, ship: t.fee, total: t.total }
      }).then(function (res) {
        try { window.sessionStorage.setItem("lastOrderPhone", d); } catch (e) { /* ignore */ }
        writeCart([]);
        window.location.href = "order.html?id=" + encodeURIComponent(res.order.id) + (res.demo ? "&demo=1" : "");
      }).catch(function (e) {
        if (btn) { btn.disabled = false; btn.textContent = "أكد الطلب"; }
        toast(e.message || "حصلت مشكلة، جرّب تاني");
      });
    });
  }

  /* ---------------- order confirmation ---------------- */
  var orderBox = $("#order-view");
  if (orderBox) {
    var params = new URLSearchParams(window.location.search);
    var oid = params.get("id") || "";
    var phone = "";
    try { phone = window.sessionStorage.getItem("lastOrderPhone") || ""; } catch (e) { /* ignore */ }
    var order = window.Orders.getLocal(oid);
    if (order) renderOrder(order);
    else if (oid) {
      window.Orders.track(oid, phone).then(renderOrder).catch(function (e) {
        orderBox.textContent = "";
        var p = document.createElement("p");
        p.className = "notice";
        p.textContent = e.message || "مش لاقيين الأوردر";
        orderBox.appendChild(p);
      });
    }
  }

  function renderOrder(o) {
    var box = $("#order-view");
    if (!box) return;
    box.textContent = "";

    var head = document.createElement("div");
    head.className = "order-head";
    var left = document.createElement("div");
    var lab = document.createElement("div");
    lab.className = "muted";
    lab.style.fontSize = ".82rem";
    lab.textContent = "رقم الأوردر";
    var code = document.createElement("div");
    code.className = "order-code";
    code.textContent = o.id;
    left.appendChild(lab); left.appendChild(code);
    var pill = document.createElement("span");
    pill.className = "status-pill";
    pill.textContent = o.statusLabel || window.Orders.labels[o.status] || o.status;
    head.appendChild(left); head.appendChild(pill);
    box.appendChild(head);

    var grid = document.createElement("div");
    grid.className = "grid g2 mt-2";
    var itemsCard = document.createElement("div");
    itemsCard.className = "card";
    itemsCard.style.padding = "18px";
    var h3 = document.createElement("h3");
    h3.textContent = "القطع";
    itemsCard.appendChild(h3);
    var ul = document.createElement("ul");
    ul.className = "mt-1";
    (o.items || []).forEach(function (it) {
      var li = document.createElement("li");
      li.style.display = "flex";
      li.style.justifyContent = "space-between";
      li.style.gap = "10px";
      li.style.padding = "7px 0";
      li.style.borderBottom = "1px dashed var(--line)";
      var nm = document.createElement("span");
      nm.textContent = it.name + " · " + it.size + " · " + it.color + " × " + it.qty;
      var pr = document.createElement("b");
      pr.textContent = money(it.price * it.qty);
      li.appendChild(nm); li.appendChild(pr);
      ul.appendChild(li);
    });
    itemsCard.appendChild(ul);

    var tot = document.createElement("div");
    tot.className = "mt-2";
    [["الإجمالي الفرعي", o.totals && o.totals.sub], ["الشحن", o.totals && o.totals.ship], ["الإجمالي", o.totals && o.totals.total]].forEach(function (row, i) {
      var line = document.createElement("div");
      line.style.display = "flex";
      line.style.justifyContent = "space-between";
      line.style.padding = "6px 0";
      if (i === 2) { line.style.fontWeight = "900"; line.style.borderTop = "1px solid var(--line)"; line.style.marginTop = "6px"; }
      var a = document.createElement("span");
      a.textContent = row[0];
      var b2 = document.createElement("span");
      b2.textContent = (row[0] === "الشحن" && !row[1]) ? "مجانًا" : money(row[1] || 0);
      line.appendChild(a); line.appendChild(b2);
      tot.appendChild(line);
    });
    itemsCard.appendChild(tot);
    grid.appendChild(itemsCard);

    var trackCard = document.createElement("div");
    trackCard.className = "card";
    trackCard.style.padding = "18px";
    var h4 = document.createElement("h3");
    h4.textContent = "حالة الطلب";
    trackCard.appendChild(h4);
    trackCard.appendChild(timelineEl(o));
    var go = document.createElement("a");
    go.className = "btn btn-ghost btn-block mt-2";
    go.href = "track.html?id=" + encodeURIComponent(o.id);
    go.textContent = "تابع الطلب في أي وقت";
    trackCard.appendChild(go);
    grid.appendChild(trackCard);
    box.appendChild(grid);

    var note = document.createElement("p");
    note.className = "muted mt-2";
    note.style.fontSize = ".84rem";
    note.textContent = "احفظ رقم الأوردر ده. تقدر تتابع الطلب بيه وبالموبايل اللي طلبت بيه.";
    box.appendChild(note);
  }

  function timelineEl(o) {
    var steps = ["new", "confirmed", "preparing", "shipped", "delivered"];
    var done = {};
    (o.timeline || []).forEach(function (t) { done[t.status] = t.at; });
    var current = steps.indexOf(o.status);
    var wrap = document.createElement("div");
    wrap.className = "timeline";
    steps.forEach(function (s, i) {
      var row = document.createElement("div");
      row.className = "step" + (i <= current ? " done" : "");
      var dot = document.createElement("div");
      dot.className = "dot";
      dot.textContent = i <= current ? "✓" : String(i + 1);
      var body = document.createElement("div");
      var b = document.createElement("b");
      b.textContent = window.Orders.labels[s] || s;
      var sp = document.createElement("span");
      sp.textContent = done[s] ? new Date(done[s]).toLocaleString("ar-EG", { dateStyle: "medium", timeStyle: "short" }) : (i <= current ? "" : "لسه");
      body.appendChild(b); body.appendChild(sp);
      row.appendChild(dot); row.appendChild(body);
      wrap.appendChild(row);
    });
    return wrap;
  }

  /* ---------------- track page ---------------- */
  var trackForm = $("#track-form");
  if (trackForm) {
    var qp = new URLSearchParams(window.location.search);
    if (qp.get("id") && $("#t-id")) $("#t-id").value = qp.get("id");
    trackForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var id = $("#t-id"), phone = $("#t-phone");
      var out = $("#track-result");
      out.textContent = "";
      window.Orders.track(id.value, phone.value).then(function (res) {
        var card = document.createElement("div");
        card.className = "card";
        card.style.padding = "20px";
        var head = document.createElement("div");
        head.style.display = "flex";
        head.style.justifyContent = "space-between";
        head.style.flexWrap = "wrap";
        head.style.gap = "10px";
        var b = document.createElement("b");
        b.textContent = res.order.id;
        var pill = document.createElement("span");
        pill.className = "status-pill";
        pill.textContent = res.order.statusLabel;
        head.appendChild(b); head.appendChild(pill);
        card.appendChild(head);
        card.appendChild(timelineEl(res.order));
        var more = document.createElement("a");
        more.className = "btn btn-ghost btn-sm";
        more.href = "order.html?id=" + encodeURIComponent(res.order.id);
        more.textContent = "تفاصيل الطلب";
        card.appendChild(more);
        out.appendChild(card);
      }).catch(function (e) {
        var p = document.createElement("p");
        p.className = "notice";
        p.textContent = e.message || "مش لاقيين الأوردر";
        out.appendChild(p);
      });
    });
  }

  /* ---------------- admin ---------------- */
  var adminForm = $("#admin-login");
  if (adminForm) {
    var token = "";
    try { token = window.sessionStorage.getItem("adminToken") || ""; } catch (e) { /* ignore */ }
    if (token) loadAdmin(token);

    adminForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var pass = $("#admin-pass").value;
      loadAdmin(pass);
    });

    function loadAdmin(pass) {
      window.Orders.adminList(pass).then(function (res) {
        token = pass;
        try { window.sessionStorage.setItem("adminToken", pass); } catch (e) { /* ignore */ }
        $("#admin-login").hidden = true;
        $("#admin-panel").hidden = false;
        $("#admin-mode").textContent = res.demo ? "وضع ديمو — الأوردرات محفوظة على المتصفح ده بس" : "متصل بقاعدة البيانات";
        renderAdmin(res.orders);
      }).catch(function (e) {
        var el = $("#admin-err");
        if (el) el.textContent = e.message || "كلمة السر غلط";
      });
    }

    function renderAdmin(orders) {
      var body = $("#admin-rows");
      body.textContent = "";
      var stats = { total: orders.length, new: 0, ship: 0, sum: 0 };
      orders.forEach(function (o) {
        if (o.status === "new") stats.new++;
        if (o.status === "shipped") stats.ship++;
        stats.sum += (o.totals && o.totals.total) || 0;
      });
      var s = $("#admin-stats");
      if (s) {
        s.textContent = "";
        [["إجمالي الأوردرات", stats.total], ["جديد", stats.new], ["تم الشحن", stats.ship], ["إجمالي المبيعات", money(stats.sum)]].forEach(function (pair) {
          var d = document.createElement("div");
          d.className = "stat";
          var b = document.createElement("b");
          b.textContent = String(pair[1]);
          var sp = document.createElement("span");
          sp.textContent = pair[0];
          d.appendChild(b); d.appendChild(sp);
          s.appendChild(d);
        });
      }

      if (!orders.length) {
        var tr = document.createElement("tr");
        var td = document.createElement("td");
        td.colSpan = 5;
        td.className = "muted";
        td.textContent = "مفيش أوردرات لسه. اعمل أوردر تجريبي من المتجر.";
        tr.appendChild(td);
        body.appendChild(tr);
        return;
      }

      orders.forEach(function (o) {
        var tr = document.createElement("tr");

        var c1 = document.createElement("td");
        var b = document.createElement("b");
        b.textContent = o.id;
        c1.appendChild(b);
        var when = document.createElement("div");
        when.className = "muted";
        when.style.fontSize = ".78rem";
        when.textContent = o.createdAt ? new Date(o.createdAt).toLocaleString("ar-EG") : "";
        c1.appendChild(when);

        var c2 = document.createElement("td");
        c2.textContent = (o.customer && o.customer.name) || "";
        var ph = document.createElement("div");
        ph.className = "muted";
        ph.style.fontSize = ".78rem";
        ph.textContent = (o.customer && o.customer.phone) || "";
        c2.appendChild(ph);

        var c3 = document.createElement("td");
        c3.textContent = (o.items || []).map(function (i) { return i.name + " (" + i.size + "/" + i.color + ") ×" + i.qty; }).join(" · ");

        var c4 = document.createElement("td");
        c4.textContent = money((o.totals && o.totals.total) || 0);

        var c5 = document.createElement("td");
        var sel = document.createElement("select");
        ["new", "confirmed", "preparing", "shipped", "delivered", "canceled"].forEach(function (s2) {
          var opt = document.createElement("option");
          opt.value = s2;
          opt.textContent = window.Orders.labels[s2] || s2;
          if (o.status === s2) opt.selected = true;
          sel.appendChild(opt);
        });
        sel.addEventListener("change", function () {
          window.Orders.adminUpdate(token, o.id, sel.value).then(function () {
            toast("اتحدثت الحالة");
            loadAdmin(token);
          }).catch(function (e) { toast(e.message || "مش قادر أحدّث"); });
        });
        c5.appendChild(sel);

        tr.appendChild(c1); tr.appendChild(c2); tr.appendChild(c3); tr.appendChild(c4); tr.appendChild(c5);
        body.appendChild(tr);
      });
    }
  }

  /* ---------------- year ---------------- */
  $$("[data-year]").forEach(function (el) { el.textContent = String(new Date().getFullYear()); });
  syncCount();
  renderCart();
})();
