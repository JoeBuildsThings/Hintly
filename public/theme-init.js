/*
 * Applies the saved theme before the first paint, so light-mode visitors never
 * see a dark flash. Served from this origin (allowed by script-src 'self').
 * Dark is the default, set on <html> by the server; only an explicit "light"
 * choice changes anything.
 */
(function () {
  try {
    if (localStorage.getItem("hintly-theme") === "light") {
      document.documentElement.dataset.theme = "light";
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", "#f7f6f2");
    }
  } catch {
    // Storage blocked (private mode, policy): stay on the default theme.
  }
})();
