// Light or dark for the website: the sun/moon button (top right). Follows this device until you pick one.
(function () {
  var h = document.documentElement, KEY = "sc.weblook", saved = null; try { saved = localStorage.getItem(KEY); } catch (e) {}
  function set(l) { h.classList.toggle("light", l); var m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = l ? "#F7FAF6" : "#000000"; var b = document.getElementById("look"); if (b) b.setAttribute("aria-label", l ? "Switch to dark" : "Switch to light"); }
  set(saved ? saved === "light" : matchMedia("(prefers-color-scheme: light)").matches);
  addEventListener("DOMContentLoaded", function () {
    set(h.classList.contains("light")); var b = document.getElementById("look"); if (!b) return;
    b.addEventListener("click", function (e) { var l = !h.classList.contains("light"), r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; try { localStorage.setItem(KEY, l ? "light" : "dark"); } catch (er) {}
      if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return set(l);
      h.classList.add("wiping"); var v = document.startViewTransition(function () { set(l); }), R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      v.ready.then(function () { h.animate({ clipPath: ["circle(0 at " + x + "px " + y + "px)", "circle(" + R + "px at " + x + "px " + y + "px)"] }, { duration: 560, easing: "cubic-bezier(.4,0,.2,1)", pseudoElement: "::view-transition-new(root)" }); }).catch(function () {});
      v.finished.then(function () { h.classList.remove("wiping"); }, function () { h.classList.remove("wiping"); }); });
  });
})();
