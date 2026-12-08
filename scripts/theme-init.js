// Inlined at the top of <body> (app.html in production, index.html in dev) so the logged-in area
// paints in the saved theme straight away. Website paths are left untouched.
if (/^\/(app|login|dev)(\/|$)/.test(location.pathname)) {
  var theme = "dark";
  try {
    if (JSON.parse(localStorage.getItem("mira-ui")).state.theme === "light") theme = "light";
  } catch {
    // nothing saved yet, or storage is blocked: keep the dark default
  }
  document.documentElement.dataset.theme = theme;
  document.body.className = "";
  document.body.dataset.app = "";
}
