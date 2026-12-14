// Shared by every page: theme and language buttons, the menus, footer details and the
// configured API host. Also the small helpers the other scripts use (window.G).
(function () {
  "use strict";
  var CFG = window.GITAMBI_SITE || {};
  var root = document.documentElement;
  var $ = function (id) { return document.getElementById(id); };
  var all = function (sel, from) { return Array.prototype.slice.call((from || document).querySelectorAll(sel)); };
  var el = function (tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  // One string in both languages; CSS shows the one that matches <html data-lang>.
  function bi(ne, en) {
    var frag = document.createDocumentFragment();
    frag.appendChild(el("span", "l-ne", ne));
    frag.appendChild(el("span", "l-en", en == null ? ne : en));
    return frag;
  }
  function put(node, content) {
    if (!node) return;
    node.textContent = "";
    if (content != null) node.appendChild(typeof content === "string" ? document.createTextNode(content) : content);
  }
  var api = (CFG.api || "").replace(/\/+$/, "");
  window.G = { cfg: CFG, api: api, $: $, all: all, el: el, bi: bi, put: put,
    pct: function (x) { return (x * 100).toFixed(2) + "%"; } };

  // ------------------------------------------------------ theme, language
  $("theme").addEventListener("click", function () {
    var dark = root.dataset.theme ? root.dataset.theme === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches;
    root.dataset.theme = dark ? "light" : "dark";
    try { localStorage.setItem("gitambi-theme", root.dataset.theme); } catch (e) {}
  });
  function applyLang() {
    var en = root.dataset.lang === "en";
    root.lang = en ? "en" : "ne";
    all("[data-ph-ne]").forEach(function (input) {
      input.placeholder = en ? input.dataset.phEn : input.dataset.phNe;
    });
  }
  $("lang").addEventListener("click", function () {
    root.dataset.lang = root.dataset.lang === "en" ? "ne" : "en";
    try { localStorage.setItem("gitambi-lang", root.dataset.lang); } catch (e) {}
    applyLang();
  });
  applyLang();

  // ---------------------------------------------------------------- menus
  var menuButtons = all(".menu-btn");
  function closeMenus(except) {
    menuButtons.forEach(function (b) { if (b !== except) b.setAttribute("aria-expanded", "false"); });
  }
  menuButtons.forEach(function (button) {
    button.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = button.getAttribute("aria-expanded") === "true";
      closeMenus(button);
      button.setAttribute("aria-expanded", open ? "false" : "true");
    });
  });
  document.addEventListener("click", function (e) {
    if (!e.target.closest || !e.target.closest(".menu")) closeMenus();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    var open = menuButtons.filter(function (b) { return b.getAttribute("aria-expanded") === "true"; })[0];
    closeMenus();
    if (open) open.focus();
    if ($("nav").classList.contains("open")) { toggleNav(false); $("burger").focus(); }
  });
  function toggleNav(open) {
    $("nav").classList.toggle("open", open);
    $("burger").setAttribute("aria-expanded", open ? "true" : "false");
    document.body.classList.toggle("nav-open", open);
  }
  $("burger").addEventListener("click", function () { toggleNav(!$("nav").classList.contains("open")); });
  all("#nav a").forEach(function (a) { a.addEventListener("click", function () { toggleNav(false); }); });

  // --------------------------------------------------------------- footer
  $("year").textContent = String(new Date().getFullYear());
  all(".contact").forEach(function (node) {
    if (!CFG.contact) return;
    node.href = "mailto:" + CFG.contact;
    node.textContent = CFG.contact;
    node.hidden = false;
  });
  all(".no-contact").forEach(function (node) { node.hidden = !!CFG.contact; });
  all(".needs-contact").forEach(function (node) { node.hidden = !CFG.contact; });

  // Example requests name the configured API host.
  var host = api ? api.replace(/^https?:\/\//, "") : "API_HOST";
  all("pre.code code").forEach(function (node) {
    node.textContent = node.textContent.split("API_HOST").join(host);
  });
  all(".api-host").forEach(function (node) {
    node.textContent = host === "API_HOST" ? "https://API_HOST" : "https://" + host;
  });

  // Copy buttons on code blocks.
  all("pre.code").forEach(function (pre) {
    if (!navigator.clipboard) return;
    var button = el("button", "copy");
    button.type = "button";
    button.appendChild(bi("Copy", "Copy"));
    button.addEventListener("click", function () {
      navigator.clipboard.writeText(pre.querySelector("code").textContent).then(function () {
        put(button, bi("Copy भयो", "Copied"));
        setTimeout(function () { put(button, bi("Copy", "Copy")); }, 1500);
      });
    });
    pre.appendChild(button);
  });
})();
