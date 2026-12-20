/*
 * Applies the saved theme before the first paint, so dark-mode visitors never
 * see a light flash. Served from this origin (allowed by script-src 'self').
 * Light is the default; only an explicit "dark" choice changes anything.
 */
(function () {
  try {
    if (localStorage.getItem("hintly-theme") === "dark") {
      document.documentElement.dataset.theme = "dark";
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", "#121110");
    }
  } catch {
    // Storage blocked (private mode, policy): stay on the default theme.
  }
})();
