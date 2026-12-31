/* Light/dark theme with a saved choice.
   Runs in <head> so the saved theme applies before the first paint. */
(function () {
  "use strict";
  var root = document.documentElement;
  var KEY = root.getAttribute("data-theme-key") || "site-theme";
  var ALT = "light";
  function isAlt() { return root.getAttribute("data-theme") === ALT; }
  try { if (window.localStorage.getItem(KEY) === ALT) { root.setAttribute("data-theme", ALT); } } catch (e) { /* storage blocked */ }
  function paint(btn) {
    btn.setAttribute("aria-pressed", isAlt() ? "true" : "false");
    btn.setAttribute("aria-label", isAlt() ? "الوضع الليلي" : "الوضع النهاري");
  }
  document.addEventListener("DOMContentLoaded", function () {
    var btns = document.querySelectorAll("[data-theme-toggle]");
    for (var i = 0; i < btns.length; i++) {
      (function (btn) {
        paint(btn);
        btn.addEventListener("click", function () {
          var next = isAlt() ? "dark" : ALT;
          if (next === ALT) { root.setAttribute("data-theme", ALT); }
          else { root.removeAttribute("data-theme"); }
          try { window.localStorage.setItem(KEY, next); } catch (e) { /* storage blocked */ }
          paint(btn);
        });
      })(btns[i]);
    }
  });
})();
