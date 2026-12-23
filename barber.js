(function () {
  var d = document;

  /* mobile drawer */
  var burger = d.querySelector('.burger');
  var drawer = d.querySelector('.drawer');
  if (burger && drawer) {
    var open = function () { drawer.setAttribute('open', ''); d.body.style.overflow = 'hidden'; };
    var close = function () { drawer.removeAttribute('open'); d.body.style.overflow = ''; };
    burger.addEventListener('click', open);
    d.querySelectorAll('[data-close-drawer]').forEach(function (b) { b.addEventListener('click', close); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }

  /* scroll reveal */
  var items = d.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && items.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('in'); });
  }

  /* menu filters */
  var chips = d.querySelectorAll('.chip[data-filter]');
  if (chips.length) {
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        var cat = chip.getAttribute('data-filter');
        chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c === chip)); });
        d.querySelectorAll('[data-cat]').forEach(function (group) {
          group.hidden = !(cat === 'all' || group.getAttribute('data-cat') === cat);
        });
      });
    });
  }

  /* lightbox */
  var lb = d.querySelector('.lightbox');
  if (lb) {
    var lbImg = lb.querySelector('img');
    var lbCap = lb.querySelector('.lb-cap');
    d.querySelectorAll('.tile').forEach(function (tile) {
      tile.addEventListener('click', function () {
        var img = tile.querySelector('img');
        lbImg.src = img.getAttribute('src');
        lbImg.alt = img.getAttribute('alt') || '';
        if (lbCap) lbCap.textContent = img.getAttribute('alt') || '';
        lb.setAttribute('open', '');
        d.body.style.overflow = 'hidden';
      });
    });
    var lbClose = function () { lb.removeAttribute('open'); d.body.style.overflow = ''; };
    lb.addEventListener('click', function (e) { if (e.target === lb || e.target.classList.contains('lb-close')) lbClose(); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') lbClose(); });
  }

  /* demo-only controls */
  var toast = d.createElement('div');
  toast.className = 'toast';
  toast.setAttribute('role', 'status');
  d.body.appendChild(toast);
  var tId = null;
  d.querySelectorAll('[data-demo]').forEach(function (el) {
    el.addEventListener('click', function (e) {
      e.preventDefault();
      toast.textContent = 'دي نسخة تجريبية للعرض';
      toast.classList.add('show');
      if (tId) clearTimeout(tId);
      tId = setTimeout(function () { toast.classList.remove('show'); }, 2600);
    });
  });

  /* year */
  d.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = String(new Date().getFullYear()); });
})();
