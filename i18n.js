/* A'ali landing page — language engine.
   Arabic is the source: the page ships in Arabic and every other language is
   applied on top of it from i18n-data.js. */
(function () {
  "use strict";

  var D = window.AALI_DATA || {};
  var CODES = ["ar", "en", "fr", "de", "ru"];
  var LANGS = D.langs || {};
  var DEFAULT = "ar";
  var STORE = "aali_lang";

  function norm(s) { return String(s).replace(/[\s\u00a0\u202f]+/g, " ").trim(); }

  function paramLang() {
    var m = /[?&]lang=([A-Za-z]{2})(?:&|#|$)/.exec(location.search || "");
    return m ? m[1].toLowerCase() : null;
  }
  function storedLang() {
    try { return localStorage.getItem(STORE); } catch (e) { return null; }
  }
  function saveLang(v) {
    try { localStorage.setItem(STORE, v); } catch (e) {}
  }

  var lang = paramLang();
  if (!lang || CODES.indexOf(lang) < 0) lang = storedLang();
  if (!lang || CODES.indexOf(lang) < 0) lang = DEFAULT;

  var L = LANGS[lang] || { htmlLang: lang, dir: lang === "ar" ? "rtl" : "ltr", native: lang, locale: lang };
  var dir = L.dir || (lang === "ar" ? "rtl" : "ltr");
  var root = document.documentElement;

  root.setAttribute("lang", L.htmlLang || lang);
  root.setAttribute("dir", dir);
  root.className = (root.className || "").replace(/\blang-[a-z]{2}\b/g, "").replace(/\s+/g, " ").trim();
  root.className = (root.className ? root.className + " " : "") + "lang-" + lang;
  saveLang(lang);

  /* ---------- urls ---------- */
  function withLang(href) {
    if (!href) return href;
    if (/^(https?:|mailto:|tel:|data:|javascript:|\/\/)/i.test(href)) return href;
    if (href.charAt(0) === "#") return href;
    var hash = "", i = href.indexOf("#");
    if (i >= 0) { hash = href.slice(i); href = href.slice(0, i); }
    var q = href.indexOf("?"), path = q >= 0 ? href.slice(0, q) : href, search = q >= 0 ? href.slice(q + 1) : "";
    var keep = search ? search.split("&").filter(function (p) { return p && !/^lang=/.test(p); }) : [];
    if (lang !== DEFAULT) keep.push("lang=" + lang);
    return path + (keep.length ? "?" + keep.join("&") : "") + hash;
  }

  function urlFor(code) {
    var params = (location.search || "").replace(/^\?/, "").split("&").filter(function (p) { return p && !/^lang=/.test(p); });
    if (code !== DEFAULT) params.push("lang=" + code);
    return location.pathname + (params.length ? "?" + params.join("&") : "") + (location.hash || "");
  }

  /* ---------- numbers ---------- */
  function fmt(n) {
    var v = Math.round(n);
    if (lang === "ar") {
      return v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",").replace(/[0-9]/g, function (d) {
        return "٠١٢٣٤٥٦٧٨٩"[+d];
      });
    }
    try { return new Intl.NumberFormat(L.locale || lang, { maximumFractionDigits: 0 }).format(v); }
    catch (e) { return v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  }

  /* ---------- lookup tables ---------- */
  var map = {};
  var src = (D.strings || {})[lang] || {};
  for (var k in src) if (Object.prototype.hasOwnProperty.call(src, k)) map[norm(k)] = src[k];

  function skipEl(el) {
    if (!el || !el.nodeName) return true;
    var t = el.nodeName;
    if (t === "SCRIPT" || t === "STYLE" || t === "NOSCRIPT" || t === "TEXTAREA") return true;
    if (el.closest && el.closest("[data-no-i18n]")) return true;
    return false;
  }

  function translateTexts(scope) {
    if (lang === DEFAULT) return;
    var walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT, null, false);
    var nodes = [], n;
    while ((n = walker.nextNode())) nodes.push(n);
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i], raw = node.nodeValue;
      if (!raw || !/\S/.test(raw)) continue;
      if (skipEl(node.parentNode)) continue;
      var val = map[norm(raw)];
      if (val === undefined) continue;
      var lead = (raw.match(/^\s*/) || [""])[0], trail = (raw.match(/\s*$/) || [""])[0];
      node.nodeValue = lead + val + trail;
    }
  }

  function translateAttrs(scope) {
    if (lang === DEFAULT) return;
    var els = scope.querySelectorAll("[alt],[placeholder],[aria-label],[title]");
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (skipEl(el)) continue;
      for (var j = 0; j < 4; j++) {
        var a = ["alt", "placeholder", "aria-label", "title"][j];
        if (!el.hasAttribute(a)) continue;
        var val = map[norm(el.getAttribute(a))];
        if (val !== undefined) el.setAttribute(a, val);
      }
    }
  }

  function applyFragments() {
    if (lang === DEFAULT) return;
    var els = document.querySelectorAll("[data-i18n-html]");
    for (var i = 0; i < els.length; i++) {
      var key = els[i].getAttribute("data-i18n-html");
      var f = (D.fragments || {})[key];
      var v = f && f[lang];
      if (v) els[i].innerHTML = v;
    }
  }

  function setMeta(attr, key, value) {
    if (!value) return;
    var el = document.head.querySelector('meta[' + attr + '="' + key + '"]');
    if (el) el.setAttribute("content", value);
  }

  function applyMeta() {
    if (lang === DEFAULT) return;
    var m = (D.meta || {})[lang];
    if (!m) return;
    setMeta("name", "description", m.desc);
    setMeta("property", "og:title", m.ogTitle);
    setMeta("property", "og:description", m.ogDesc);
    setMeta("property", "og:locale", m.ogLocale);
    setMeta("property", "og:site_name", m.siteName);
    setMeta("property", "og:image:alt", m.ogAlt);
    setMeta("name", "twitter:title", m.twTitle);
    setMeta("name", "twitter:description", m.twDesc);
  }

  /* ---------- language switcher ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function buildSwitcher() {
    var host = document.getElementById("lang");
    if (!host) return;
    var btn = host.querySelector(".lang-btn");
    var menu = host.querySelector(".lang-menu");
    var name = host.querySelector(".lang-name");
    if (!btn || !menu) return;

    if (name) name.textContent = (LANGS[lang] || {}).native || lang;
    btn.setAttribute("aria-label", (D.ui && D.ui.langLabel && (D.ui.langLabel[lang] || D.ui.langLabel.ar) || "Language") + ": " + ((LANGS[lang] || {}).native || lang));

    var html = "";
    for (var i = 0; i < CODES.length; i++) {
      var c = CODES[i];
      if (c === lang) continue;
      var o = LANGS[c] || {};
      html += '<li role="none"><a role="menuitem" href="' + esc(urlFor(c)) + '" hreflang="' + c +
        '" lang="' + esc(o.htmlLang || c) + '" data-lang="' + c + '" data-keep-href="1">' + esc(o.native || c) + "</a></li>";
    }
    menu.innerHTML = html;

    function close() {
      menu.hidden = true;
      btn.setAttribute("aria-expanded", "false");
    }
    function open() {
      menu.hidden = false;
      btn.setAttribute("aria-expanded", "true");
    }
    btn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (menu.hidden) open(); else close();
    });
    menu.addEventListener("click", function (e) {
      var a = e.target.closest ? e.target.closest("a[data-lang]") : null;
      if (!a) return;
      saveLang(a.getAttribute("data-lang"));
    });
    document.addEventListener("click", function (e) {
      if (!host.contains(e.target)) close();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !menu.hidden) { close(); btn.focus(); }
    });
    menu.hidden = true;
    btn.setAttribute("aria-expanded", "false");
  }

  /* ---------- internal links carry the language ---------- */
  function fixLinks() {
    var as = document.querySelectorAll("a[href]");
    for (var i = 0; i < as.length; i++) {
      var a = as[i], h = a.getAttribute("href");
      if (!h || a.hasAttribute("data-keep-href")) continue;
      if (/^(https?:|mailto:|tel:|data:|javascript:|\/\/)/i.test(h)) continue;
      a.setAttribute("href", withLang(h));
    }
  }

  function apply() {
    applyFragments();
    translateTexts(document.documentElement);
    translateAttrs(document.documentElement);
    applyMeta();
    buildSwitcher();
    fixLinks();
  }

  window.AALI = {
    lang: lang,
    dir: dir,
    isRTL: dir === "rtl",
    url: withLang,
    urlFor: urlFor,
    fmt: fmt,
    t: function (key) {
      var u = (D.ui || {})[key];
      return (u && (u[lang] || u.ar)) || "";
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", apply);
  } else {
    apply();
  }
})();
