// Runs before the page paints: applies the saved theme and language. A ?lang=en or
// ?lang=ne link picks the language for that visit without changing the saved choice.
(function () {
  var root = document.documentElement;
  var lang = null;
  try {
    var theme = localStorage.getItem("gitambi-theme");
    if (theme === "light" || theme === "dark") root.dataset.theme = theme;
    lang = localStorage.getItem("gitambi-lang");
  } catch (e) {}
  var asked = /[?&]lang=(en|ne)\b/.exec(location.search);
  if (asked) lang = asked[1];
  if (lang === "en" || lang === "ne") { root.dataset.lang = lang; root.lang = lang; }
})();
