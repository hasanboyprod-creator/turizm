/* NvTour — frontend */
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const I18N = window.NV_I18N;
  const LANGS = ["uz", "ru", "en"];
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const icon = (id, cls = "ico") => `<svg class="${cls}"><use href="#i-${id}"/></svg>`;
  const img = (id, w) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=75`;

  /* ======================= STATE ======================= */
  const state = {
    lang: "uz",
    countries: [],
    cities: new Map(),
    trip: "round",
    from: "TAS",
    to: "IST",
    depart: "",
    ret: "",
    adults: 1, children: 0, infants: 0,
    cabin: "economy",
    results: null, searchParams: null, sort: "best", stopFilter: "all", payment: "",
    offer: null, fare: "standard",
    tour: null, people: 2,
    config: Object.assign({}, window.NVTOUR_CONFIG || {}),
  };

  /* ======================= I18N ======================= */
  function detectLang() {
    const saved = localStorage.getItem("nv-lang");
    if (LANGS.includes(saved)) return saved;
    const q = new URLSearchParams(location.search).get("lang");
    if (LANGS.includes(q)) return q;
    const nav = (navigator.language || "uz").slice(0, 2).toLowerCase();
    return nav === "ru" ? "ru" : nav === "en" ? "en" : "uz";
  }

  function t(key, vars) {
    let s = (I18N[state.lang] && I18N[state.lang][key]) ?? I18N.uz[key] ?? key;
    if (vars) for (const k in vars) s = s.replace(new RegExp(`\\{${k}\\}`, "g"), vars[k]);
    return s;
  }

  function plural(n, forms) {
    if (state.lang === "ru") {
      const a = n % 10, b = n % 100;
      if (a === 1 && b !== 11) return forms[0];
      if (a >= 2 && a <= 4 && (b < 10 || b >= 20)) return forms[1];
      return forms[2];
    }
    if (state.lang === "en") return n === 1 ? forms[0] : forms[2];
    return forms[0];
  }
  const stopsWord = (n) => state.lang === "uz" ? `${n} ta ${t("stops.one")}` : `${n} ${plural(n, [t("stops.one"), t("stops.few"), t("stops.many")])}`;
  const paxWord = (n) => `${n} ${plural(n, [t("pax.one"), t("pax.few"), t("pax.many")])}`;
  const nightsWord = (n) => {
    if (state.lang === "ru") return `${n} ${plural(n, ["ночь", "ночи", "ночей"])}`;
    if (state.lang === "en") return `${n} ${n === 1 ? "night" : "nights"}`;
    return t("tours.nights", { n });
  };
  const money = (v) => "$" + Number(v).toLocaleString("en-US");
  const priceFrom = (v) => (state.lang === "uz" ? `${money(v)} ${t("tours.from")}` : `${t("tours.from")} ${money(v)}`);

  let regionNames = {};
  function countryName(code) {
    const c = state.countries.find((x) => x.code === code);
    if (state.lang === "uz" || !window.Intl || !Intl.DisplayNames) return c ? c.name : code;
    try {
      regionNames[state.lang] = regionNames[state.lang] || new Intl.DisplayNames([state.lang], { type: "region" });
      return regionNames[state.lang].of(code) || (c ? c.name : code);
    } catch { return c ? c.name : code; }
  }
  const cityName = (code) => {
    const c = state.cities.get(code);
    return c ? c[state.lang] || c.uz : code;
  };
  const segCity = (s) => (s.names && s.names[state.lang]) || s.name;

  function fmtDate(iso, withDay = true) {
    if (!iso) return "—";
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const months = t("months").split(",");
    const days = t("days").split(",");
    const base = state.lang === "en" ? `${months[m - 1]} ${d}` : `${d} ${months[m - 1]}`;
    return withDay ? `${base}, ${days[dt.getUTCDay()]}` : base;
  }
  const fmtDur = (min) => t("dur", { h: Math.floor(min / 60), m: String(min % 60).padStart(2, "0") });

  function applyI18n() {
    document.documentElement.lang = state.lang;
    document.title = t("meta.title");
    $$("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $$("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    $$("[data-i18n-aria]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
    $(".lang__cur").textContent = state.lang.toUpperCase();
    $$("[data-lang]").forEach((b) => b.classList.toggle("is-active", b.dataset.lang === state.lang));
    renderStatic();
    renderSearchFields();
    if (state.results) renderResults();
    if (!$("#bookingModal").hidden) renderBooking();
    if (!$("#tourModal").hidden && state.tour) $("#tourTitle").textContent = state.tour.title[state.lang];
    $$(".input.is-error").forEach((el) => validateField(el));
    moveGlider();
    if ($("#themeBtn")) updateThemeLabel();
  }

  function setLang(lang) {
    if (!LANGS.includes(lang)) return;
    state.lang = lang;
    localStorage.setItem("nv-lang", lang);
    applyI18n();
  }

  /* ======================= API ======================= */
  async function api(path, opts = {}) {
    let res;
    try {
      res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...opts });
    } catch {
      const e = new Error(t("err.network")); e.status = 0; throw e;
    }
    let data = null;
    try { data = await res.json(); } catch { /* bo'sh */ }
    if (!res.ok || !data || data.ok === false) {
      const map = { 429: "err.rate", 409: "err.offer", 0: "err.network" };
      const e = new Error(map[res.status] ? t(map[res.status]) : (state.lang === "uz" && data && data.error) || t("err.server"));
      e.status = res.status; e.field = data && data.field; throw e;
    }
    return data;
  }

  /* ======================= TOAST ======================= */
  let toastTimer;
  function toast(msg, isError = false) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.toggle("is-error", isError);
    el.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-show"), 4200);
  }

  /* ======================= SCROLL LOCK & MODALS ======================= */
  let lockCount = 0, lockY = 0;
  function lockScroll() {
    if (lockCount++ > 0) return;
    lockY = window.scrollY;
    document.body.style.position = "fixed";
    document.body.style.top = `-${lockY}px`;
    document.body.style.left = "0";
    document.body.style.right = "0";
    document.body.classList.add("is-locked");
  }
  function unlockScroll() {
    if (--lockCount > 0) return;
    lockCount = 0;
    document.body.style.position = "";
    document.body.style.top = "";
    document.body.style.left = "";
    document.body.style.right = "";
    document.body.classList.remove("is-locked");
    const html = document.documentElement;
    const prev = html.style.scrollBehavior;
    html.style.scrollBehavior = "auto";
    window.scrollTo(0, lockY);
    html.style.scrollBehavior = prev;
  }

  const openStack = [];
  function openLayer(el, focusSel) {
    if (!el.hidden) return;
    el._returnFocus = document.activeElement;
    el.hidden = false;
    el.classList.remove("is-closing");
    lockScroll();
    openStack.push(el);
    const target = (focusSel && $(focusSel, el)) || $("[data-close].icon-btn", el);
    if (target) setTimeout(() => target.focus({ preventScroll: true }), focusSel ? 60 : 30);
  }
  function closeLayer(el) {
    if (el.hidden || el.classList.contains("is-closing")) return;
    el.classList.add("is-closing");
    const done = () => {
      el.hidden = true;
      el.classList.remove("is-closing");
      unlockScroll();
      const i = openStack.indexOf(el);
      if (i > -1) openStack.splice(i, 1);
      if (el._returnFocus && el._returnFocus.focus) el._returnFocus.focus({ preventScroll: true });
    };
    if (reduceMotion) done(); else setTimeout(done, 260);
  }
  document.addEventListener("click", (e) => {
    const c = e.target.closest("[data-close]");
    if (c) { const layer = c.closest(".modal, .sheet"); if (layer) closeLayer(layer); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !openStack.length && $("#mnav").classList.contains("is-open")) $("#burger").click();
    if (e.key === "Escape" && openStack.length) closeLayer(openStack[openStack.length - 1]);
    if (e.key === "Tab" && openStack.length) {
      const layer = openStack[openStack.length - 1];
      const f = $$('button:not([disabled]), [href], input:not([disabled]):not(.hp), textarea, [tabindex]:not([tabindex="-1"])', layer).filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ======================= INTRO ======================= */
  function runIntro() {
    const intro = $("#intro");
    const fast = sessionStorage.getItem("nv-intro") === "1";
    sessionStorage.setItem("nv-intro", "1");
    const finish = () => {
      intro.classList.add("is-done");
      document.body.classList.remove("is-loading");
      setTimeout(() => $(".hero").classList.add("is-in"), 250);
      setTimeout(() => intro.remove(), 1100);
      startHeroPlane();
    };
    if (reduceMotion) { intro.remove(); document.body.classList.remove("is-loading"); $(".hero").classList.add("is-in"); return; }
    if (fast) intro.classList.add("is-fast");

    const path = $("#intro-path");
    const plane = $(".intro__plane");
    const len = path.getTotalLength();
    // Iz samolyot ortidan chiziladi (SVG mask orqali)
    const NS = "http://www.w3.org/2000/svg";
    const maskEl = document.createElementNS(NS, "mask");
    maskEl.setAttribute("id", "intro-mask");
    maskEl.setAttribute("maskUnits", "userSpaceOnUse");
    const mask = document.createElementNS(NS, "path");
    mask.setAttribute("d", path.getAttribute("d"));
    mask.style.cssText = `fill:none;stroke:#fff;stroke-width:6;stroke-dasharray:${len} ${len};stroke-dashoffset:${len}`;
    maskEl.appendChild(mask);
    path.parentNode.insertBefore(maskEl, path);
    path.setAttribute("mask", "url(#intro-mask)");
    const dur = fast ? 900 : 1800;
    const t0 = performance.now();
    plane.style.opacity = 1;
    (function frame(now) {
      const p = Math.min(1, (now - t0) / dur);
      const e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      const pt = path.getPointAtLength(e * len);
      const pt2 = path.getPointAtLength(Math.min(len, e * len + 1));
      const ang = Math.atan2(pt2.y - pt.y, pt2.x - pt.x) * 180 / Math.PI;
      plane.setAttribute("transform", `translate(${pt.x} ${pt.y}) rotate(${ang})`);
      mask.style.strokeDashoffset = len - e * len;
      plane.style.opacity = p > .92 ? String((1 - p) / .08) : "1";
      if (p < 1) requestAnimationFrame(frame);
    })(t0);
    setTimeout(finish, fast ? 1150 : 2300);
    intro.addEventListener("click", () => { if (!intro.classList.contains("is-done")) finish(); }, { once: true });
  }

  function startHeroPlane() {
    if (reduceMotion) return;
    const path = $("#hero-path");
    const plane = $(".hero__plane");
    const svg = $(".hero__route");
    if (!path || !plane) return;
    // SVG preserveAspectRatio="none" bo'lgani uchun samolyot shaklini saqlash uchun koordinatalarni qayta hisoblaymiz
    const len = path.getTotalLength();
    const dur = 14000;
    let t0 = performance.now() + 600;
    let visible = true;
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(svg);
    (function frame(now) {
      if (visible && now > t0) {
        const p = ((now - t0) % dur) / dur;
        const pt = path.getPointAtLength(p * len);
        const pt2 = path.getPointAtLength(Math.min(len, p * len + 2));
        const ctm = svg.getBoundingClientRect();
        const sx = ctm.width / 1440, sy = ctm.height / 600;
        const ang = Math.atan2((pt2.y - pt.y) * sy, (pt2.x - pt.x) * sx) * 180 / Math.PI;
        plane.setAttribute("transform", `translate(${pt.x} ${pt.y}) scale(${1 / sx} ${1 / sy}) rotate(${ang})`);
        plane.style.opacity = p < .05 ? p / .05 : p > .9 ? (1 - p) / .1 : 1;
      }
      requestAnimationFrame(frame);
    })(performance.now());
  }

  /* ======================= HEADER ======================= */
  function initHeader() {
    const header = $("#header");
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      header.classList.toggle("is-scrolled", y > 30);
      if (document.body.classList.contains("is-locked")) return;
      if (y > 700 && y > lastY + 4) header.classList.add("is-hidden");
      else if (y < lastY - 4 || y <= 700) header.classList.remove("is-hidden");
      lastY = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    // Aktiv bo'lim
    const links = $$(".nav a");
    const map = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          links.forEach((l) => l.classList.remove("is-active"));
          const a = map.get(en.target.id === "results" ? "search" : en.target.id);
          if (a) a.classList.add("is-active");
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    ["search", "results", "destinations", "fares", "tours", "payment", "faq", "contact"].forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el); });

    // Til
    const lang = $("#lang");
    $(".lang__btn", lang).addEventListener("click", (e) => {
      e.stopPropagation();
      const open = lang.classList.toggle("is-open");
      $(".lang__btn", lang).setAttribute("aria-expanded", open);
    });
    document.addEventListener("click", () => { lang.classList.remove("is-open"); $(".lang__btn", lang).setAttribute("aria-expanded", "false"); });
    $$("[data-lang]").forEach((b) => b.addEventListener("click", () => setLang(b.dataset.lang)));

    // Mobil menyu
    const burger = $("#burger"), mnav = $("#mnav");
    const toggleMenu = (open) => {
      mnav.classList.toggle("is-open", open);
      burger.setAttribute("aria-expanded", open);
      mnav.setAttribute("aria-hidden", !open);
      header.classList.remove("is-hidden");
      if (open) lockScroll(); else unlockScroll();
    };
    burger.addEventListener("click", () => toggleMenu(!mnav.classList.contains("is-open")));
    $$("a", mnav).forEach((a) => a.addEventListener("click", (e) => {
      const href = a.getAttribute("href");
      if (!href || !href.startsWith("#")) return;
      e.preventDefault();
      toggleMenu(false);
      setTimeout(() => document.querySelector(href)?.scrollIntoView({ behavior: "smooth" }), 80);
    }));
    window.addEventListener("resize", () => { if (window.innerWidth > 1024 && mnav.classList.contains("is-open")) toggleMenu(false); });
  }

  /* ======================= DATES ======================= */
  const isoOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const addDays = (iso, n) => { const [y, m, d] = iso.split("-").map(Number); return isoOf(new Date(y, m - 1, d + n)); };
  const todayIso = () => isoOf(new Date());

  function initDates() {
    const dep = $("#departDate"), ret = $("#returnDate");
    const today = todayIso();
    const max = addDays(today, 365);
    state.depart = addDays(today, 7);
    state.ret = addDays(today, 14);
    dep.min = today; dep.max = max; dep.value = state.depart;
    ret.min = state.depart; ret.max = max; ret.value = state.ret;

    dep.addEventListener("change", () => {
      if (!dep.value) { dep.value = state.depart; return; }
      state.depart = dep.value < today ? today : dep.value;
      dep.value = state.depart;
      ret.min = state.depart;
      if (!state.ret || state.ret < state.depart) { state.ret = addDays(state.depart, 7) > max ? max : addDays(state.depart, 7); ret.value = state.ret; }
      clearSearchError();
      renderSearchFields();
    });
    ret.addEventListener("change", () => {
      if (!ret.value) { state.ret = ""; } else state.ret = ret.value < state.depart ? state.depart : ret.value;
      ret.value = state.ret;
      clearSearchError();
      renderSearchFields();
    });
    [dep, ret].forEach((inp) => inp.addEventListener("click", () => { try { inp.showPicker && inp.showPicker(); } catch { /* ignore */ } }));

    // Bir tomonga / borib-qaytish
    $$(".seg__btn").forEach((b) => b.addEventListener("click", () => {
      state.trip = b.dataset.trip;
      $$(".seg__btn").forEach((x) => { x.classList.toggle("is-active", x === b); x.setAttribute("aria-checked", x === b); });
      if (state.trip === "round" && !state.ret) { state.ret = addDays(state.depart, 7); ret.value = state.ret; }
      moveGlider();
      renderSearchFields();
    }));
    window.addEventListener("resize", moveGlider);
    $("#returnField").addEventListener("click", () => {
      if (state.trip === "oneway") $('.seg__btn[data-trip="round"]').click();
    });
  }

  function moveGlider() {
    const active = $(".seg__btn.is-active"), g = $(".seg__glider");
    if (!active || !g) return;
    g.style.width = active.offsetWidth + "px";
    g.style.transform = `translateX(${active.offsetLeft}px)`;
  }

  /* ======================= SEARCH FIELDS ======================= */
  function renderSearchFields() {
    for (const k of ["from", "to"]) {
      const code = state[k];
      const c = state.cities.get(code);
      $(`[data-value="${k}"]`).innerHTML = c ? `${esc(cityName(code))}<b>${code}</b>` : esc(t("search.choose"));
      $(`[data-sub="${k}"]`).textContent = c ? countryName(c.country) : "";
    }
    $("#departText").textContent = fmtDate(state.depart);
    const rf = $("#returnField");
    const oneway = state.trip === "oneway";
    rf.classList.toggle("is-disabled", oneway);
    $("#returnDate").disabled = oneway;
    $("#returnText").textContent = oneway ? t("search.noReturn") : fmtDate(state.ret);
    const pax = state.adults + state.children + state.infants;
    $("#paxText").textContent = paxWord(pax);
    $("#cabinText").textContent = t("cabin." + state.cabin);
  }

  function clearSearchError() {
    $("#searchError").textContent = "";
    $$(".search .field.is-error").forEach((f) => f.classList.remove("is-error"));
  }
  function searchError(msg, fieldSel) {
    $("#searchError").textContent = msg;
    if (fieldSel) {
      const f = $(fieldSel);
      f.classList.remove("is-error"); void f.offsetWidth; f.classList.add("is-error");
    }
  }

  /* ======================= CITY PICKER ======================= */
  const norm = (s) => String(s || "").toLowerCase().replace(/['’ʻʼ`‘]/g, "").replace(/ё/g, "е").normalize("NFD").replace(/[̀-ͯ]/g, "");
  let pickTarget = "from", hlIndex = -1, flatOpts = [];

  function buildCityIndex(countries) {
    state.countries = countries;
    state.cities.clear();
    for (const c of countries) for (const city of c.cities) state.cities.set(city.code, { ...city, country: c.code });
  }

  function cityHaystack(code) {
    const c = state.cities.get(code);
    const country = state.countries.find((x) => x.code === c.country);
    let names = [c.uz, c.ru, c.en, code, country ? country.name : ""];
    try {
      for (const l of ["ru", "en"]) names.push(new Intl.DisplayNames([l], { type: "region" }).of(c.country));
    } catch { /* ignore */ }
    return norm(names.join(" | "));
  }
  const hayCache = new Map();

  function highlight(text, q) {
    if (!q) return esc(text);
    const n = norm(text);
    const i = n.indexOf(q);
    if (i < 0 || n.length !== text.length) return esc(text);
    return esc(text.slice(0, i)) + "<mark>" + esc(text.slice(i, i + q.length)) + "</mark>" + esc(text.slice(i + q.length));
  }

  function renderCityList() {
    const q = norm($("#cityQuery").value.trim());
    const list = $("#cityList");
    const other = pickTarget === "from" ? state.to : state.from;
    let html = "";
    flatOpts = [];
    const order = [...state.countries];
    for (const country of order) {
      const cities = country.cities.filter((c) => {
        if (!q) return true;
        if (!hayCache.has(c.code)) hayCache.set(c.code, cityHaystack(c.code));
        return hayCache.get(c.code).includes(q);
      });
      if (!cities.length) continue;
      html += `<li class="grp" role="presentation">${esc(countryName(country.code))}</li>`;
      for (const c of cities) {
        const idx = flatOpts.length;
        flatOpts.push(c.code);
        const sel = state[pickTarget] === c.code;
        html += `<li class="opt${sel ? " is-sel" : ""}" role="option" id="opt-${c.code}" data-code="${c.code}" data-idx="${idx}" aria-selected="${sel}">
          <span class="opt__ico">${icon(c.code === other ? "swap" : "pin")}</span>
          <span class="opt__txt"><b>${highlight(c[state.lang] || c.uz, q)}</b><small>${esc(countryName(country.code))}</small></span>
          <span class="opt__code">${c.code}</span></li>`;
      }
    }
    list.innerHTML = html || `<li class="empty">${esc(t("search.noresults"))}</li>`;
    hlIndex = q && flatOpts.length ? 0 : -1;
    updateHighlight(false);
  }

  function updateHighlight(scroll = true) {
    $$("#cityList .opt").forEach((o) => o.classList.toggle("is-hl", Number(o.dataset.idx) === hlIndex));
    const el = $(`#cityList .opt[data-idx="${hlIndex}"]`);
    $("#cityQuery").setAttribute("aria-activedescendant", el ? el.id : "");
    if (el && scroll) el.scrollIntoView({ block: "nearest" });
  }

  function openCityPicker(which) {
    pickTarget = which;
    $("#citySheetTitle").textContent = t(which === "from" ? "search.from" : "search.to");
    $("#cityQuery").value = "";
    renderCityList();
    openLayer($("#citySheet"), "#cityQuery");
    const sel = $("#cityList .opt.is-sel");
    if (sel) setTimeout(() => sel.scrollIntoView({ block: "center" }), 20);
  }

  function chooseCity(code) {
    const other = pickTarget === "from" ? "to" : "from";
    if (state[other] === code) state[other] = state[pickTarget];
    state[pickTarget] = code;
    clearSearchError();
    renderSearchFields();
    closeLayer($("#citySheet"));
  }

  function initCityPicker() {
    $$("[data-combo]").forEach((b) => b.addEventListener("click", () => openCityPicker(b.dataset.combo)));
    $("#cityQuery").addEventListener("input", renderCityList);
    $("#cityQuery").addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); hlIndex = Math.min(flatOpts.length - 1, hlIndex + 1); updateHighlight(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); hlIndex = Math.max(0, hlIndex - 1); updateHighlight(); }
      else if (e.key === "Enter") { e.preventDefault(); if (flatOpts[hlIndex]) chooseCity(flatOpts[hlIndex]); }
    });
    $("#cityList").addEventListener("click", (e) => {
      const o = e.target.closest(".opt");
      if (o) chooseCity(o.dataset.code);
    });
    $("#swapBtn").addEventListener("click", () => {
      [state.from, state.to] = [state.to, state.from];
      const b = $("#swapBtn");
      b.classList.toggle("is-spin");
      renderSearchFields();
    });
  }

  /* ======================= PASSENGERS ======================= */
  const CABINS = ["economy", "premium", "business", "first"];
  function renderPax() {
    const lim = {
      adults: [1, Math.min(9, 9 - state.children)],
      children: [0, Math.min(8, 9 - state.adults)],
      infants: [0, state.adults],
    };
    if (state.infants > state.adults) state.infants = state.adults;
    $$("[data-pax]").forEach((st) => {
      const k = st.dataset.pax;
      $("output", st).textContent = state[k];
      $('[data-step="-1"]', st).disabled = state[k] <= lim[k][0];
      $('[data-step="1"]', st).disabled = state[k] >= lim[k][1];
    });
    $("#cabinPick").innerHTML = CABINS.map((c) => `<button type="button" data-cabin="${c}" class="${state.cabin === c ? "is-active" : ""}" aria-pressed="${state.cabin === c}"><b>${esc(t("cabin." + c))}</b><small>${esc(t("cabin." + c + ".d"))}</small></button>`).join("");
    renderSearchFields();
  }
  function initPax() {
    $("#paxBtn").addEventListener("click", () => { renderPax(); openLayer($("#paxSheet")); });
    $$("[data-pax]").forEach((st) => st.addEventListener("click", (e) => {
      const b = e.target.closest("[data-step]");
      if (!b || b.disabled) return;
      state[st.dataset.pax] += Number(b.dataset.step);
      renderPax();
    }));
    $("#cabinPick").addEventListener("click", (e) => {
      const b = e.target.closest("[data-cabin]");
      if (!b) return;
      state.cabin = b.dataset.cabin;
      renderPax();
    });
  }

  /* ======================= SEARCH ======================= */
  function currentParams() {
    return {
      from: state.from, to: state.to, date: state.depart,
      returnDate: state.trip === "round" ? state.ret : "",
      adults: state.adults, children: state.children, infants: state.infants, cabin: state.cabin,
    };
  }

  let searchSeq = 0;
  async function doSearch(scroll = true) {
    clearSearchError();
    if (!state.cities.has(state.from)) return searchError(t("err.from"), '[data-field="from"]');
    if (!state.cities.has(state.to)) return searchError(t("err.to"), '[data-field="to"]');
    if (state.from === state.to) return searchError(t("err.same"), '[data-field="to"]');
    if (!state.depart) return searchError(t("err.date"), "#departField");
    if (state.trip === "round" && (!state.ret || state.ret < state.depart)) return searchError(t("err.return"), "#returnField");

    const params = currentParams();
    const seq = ++searchSeq;
    const section = $("#results");
    section.hidden = false;
    state.results = null;
    state.stopFilter = "all";
    $("#stopFilter").hidden = true;
    renderRouteHead(params);
    $("#resultsList").innerHTML = `<p class="results__loading">${icon("plane")}${esc(t("results.loading"))}</p>` + '<div class="skel"></div>'.repeat(4);
    if (scroll) requestAnimationFrame(() => section.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" }));
    const btn = $(".search__submit");
    btn.classList.add("is-busy");
    try {
      const qs = new URLSearchParams(params).toString();
      const [data] = await Promise.all([api("/api/flights?" + qs), new Promise((r) => setTimeout(r, reduceMotion ? 0 : 650))]);
      if (seq !== searchSeq) return;
      state.results = data;
      state.searchParams = params;
      renderResults();
    } catch (err) {
      if (seq !== searchSeq) return;
      $("#resultsList").innerHTML = `<div class="results__empty">${esc(err.message)}</div>`;
    } finally {
      btn.classList.remove("is-busy");
    }
  }

  function renderRouteHead(p) {
    $("#resultsRoute").innerHTML = `${esc(cityName(p.from))} ${icon(p.returnDate ? "swap" : "arrow")} ${esc(cityName(p.to))}`;
    const pax = p.adults + p.children + p.infants;
    const dates = p.returnDate ? `${fmtDate(p.date, false)} — ${fmtDate(p.returnDate, false)}` : fmtDate(p.date);
    $("#resultsMeta").textContent = `${dates} · ${paxWord(pax)} · ${t("cabin." + p.cabin)}`;
  }

  const AIR_COLORS = { HY: "#0f4c9c", TK: "#c8102e", EK: "#b8860b", QR: "#5c0632", FZ: "#e2561d", KC: "#0b6e8a", LH: "#0a1d3d", EY: "#a1793a", PC: "#f2a900", KE: "#2b6cb0", CZ: "#1767b1", G9: "#cc1f2f", SQ: "#1d3c78" };

  function segHtml(s, label) {
    const nextDay = s.arriveDate !== s.departDate;
    return `<div class="seg-row">
      <div class="seg-row__t"><b>${s.departTime}</b><small>${s.from.code} · ${esc(segCity(s.from))}</small></div>
      <div class="seg-row__mid">
        <small>${label ? `<b>${esc(label)}</b> · ` : ""}<span class="dur">${fmtDur(s.duration)}</span></small>
        <div class="track">${(s.vias || []).map((v, i) => `<span class="stop-dot" style="left:${((i + 1) * 100) / (s.vias.length + 1)}%" title="${esc(segCity(v))}"></span>`).join("")}<svg class="pl"><use href="#i-plane"/></svg></div>
        <small class="stops--${s.stops}">${s.stops ? esc(stopsWord(s.stops)) : esc(t("results.direct"))}</small>
        ${s.stops ? `<small class="lay">${s.vias.map((v) => `${esc(segCity(v))} · ${fmtDur(v.layover)}`).join("<br>")}</small>` : ""}
      </div>
      <div class="seg-row__t seg-row__t--end"><b>${s.arriveTime}${nextDay ? "<sup>+1</sup>" : ""}</b><small>${s.to.code} · ${esc(segCity(s.to))}</small></div>
    </div>`;
  }

  function sortedOffers() {
    const offers = [...state.results.offers];
    const dur = (o) => o.outbound.duration + (o.inbound ? o.inbound.duration : 0);
    if (state.sort === "cheap") offers.sort((a, b) => a.price.total - b.price.total);
    else if (state.sort === "fast") offers.sort((a, b) => dur(a) - dur(b));
    else {
      const minP = Math.min(...offers.map((o) => o.price.total)), minD = Math.min(...offers.map(dur));
      const score = (o) => o.price.total / minP + (dur(o) / minD) * 0.7;
      offers.sort((a, b) => score(a) - score(b));
    }
    return offers;
  }

  function renderStopFilter() {
    const box = $("#stopFilter");
    const offers = state.results ? state.results.offers : [];
    box.hidden = !offers.length;
    if (!offers.length) return;
    const groups = [["all", offers], ...[0, 1, 2].map((n) => [String(n), offers.filter((o) => o.stops === n)])];
    $(".filters__list", box).innerHTML = groups.map(([key, list]) => {
      const label = key === "all" ? t("filter.all") : key === "0" ? t("results.direct") : stopsWord(Number(key));
      const active = state.stopFilter === key;
      const price = list.length ? priceFrom(Math.min(...list.map((o) => o.price.total))) : "—";
      return `<button type="button" class="fchip${active ? " is-active" : ""}" data-stops="${key}" role="radio" aria-checked="${active}" ${list.length ? "" : "disabled"}>
        <b>${esc(label)}</b><small>${esc(price)}</small></button>`;
    }).join("");
  }

  function renderResults() {
    if (!state.results) return;
    const p = state.searchParams;
    renderRouteHead(p);
    renderStopFilter();
    const list = $("#resultsList");
    if (!state.results.offers.length) { list.innerHTML = `<div class="results__empty">${esc(t("results.empty"))}</div>`; return; }
    const pax = p.adults + p.children + p.infants;
    const shown = sortedOffers().filter((o) => state.stopFilter === "all" || o.stops === Number(state.stopFilter));
    if (!shown.length) { list.innerHTML = `<div class="results__empty">${esc(t("filter.empty"))}</div>`; return; }
    list.innerHTML = shown.map((o, i) => `
      <article class="offer" style="--i:${i}">
        ${o.badge ? `<span class="offer__badge offer__badge--${o.badge}">${esc(t("results.badge." + o.badge))}</span>` : ""}
        <div class="offer__air">
          <span class="air-logo" style="--c:${AIR_COLORS[o.airline.code] || "#1b2a52"}">${o.airline.code}</span>
          <div><b>${esc(o.airline.name)}</b><small>${esc(o.outbound.flightNo)} · ${esc(t("cabin." + o.cabin.key))}</small></div>
        </div>
        <div class="offer__segs">
          ${segHtml(o.outbound, o.inbound ? t("results.outbound") : "")}
          ${o.inbound ? segHtml(o.inbound, t("results.inbound")) : ""}
        </div>
        <div class="offer__price">
          <div><b>${money(o.price.total)}</b><small>${esc(t("results.total", { pax: paxWord(pax) }))}</small></div>
          <button type="button" class="btn btn--dark btn--sm" data-offer="${esc(o.id)}">${esc(t("results.select"))}${icon("arrow")}</button>
          <div class="offer__tags">
            <span class="tag">${icon("bag")}${o.cabin.bag[0]}×${o.cabin.bag[1]}kg</span>
            ${o.seatsLeft <= 4 ? `<span class="tag seats">${esc(t("results.seats", { n: o.seatsLeft }))}</span>` : ""}
          </div>
        </div>
      </article>`).join("");
  }

  function initSearch() {
    $("#searchForm").addEventListener("submit", (e) => { e.preventDefault(); doSearch(); });
    $("#sortChips").addEventListener("click", (e) => {
      const c = e.target.closest("[data-sort]");
      if (!c) return;
      state.sort = c.dataset.sort;
      $$("#sortChips .chip").forEach((x) => x.classList.toggle("is-active", x === c));
      renderResults();
    });
    $("#stopFilter").addEventListener("click", (e) => {
      const b = e.target.closest("[data-stops]");
      if (!b || b.disabled) return;
      state.stopFilter = b.dataset.stops;
      renderResults();
    });
    $("#resultsList").addEventListener("click", (e) => {
      const b = e.target.closest("[data-offer]");
      if (!b) return;
      state.offer = state.results.offers.find((o) => o.id === b.dataset.offer);
      state.fare = "standard";
      if (state.offer) openBooking();
    });
  }

  /* ======================= PAYMENT ======================= */
  const PAY_ICONS = { payme: "mobile", click: "mobile", uzum: "wallet", card: "card", cash: "money", transfer: "bank" };
  const payMethods = () => (state.config.payments || Object.keys(PAY_ICONS)).filter((k) => PAY_ICONS[k]);
  function renderPayMethods() {
    $("#payMethods").innerHTML = payMethods().map((k, i) => `
      <div class="pay-tile" data-reveal style="--d:${i % 3}">
        <span class="pay-tile__ico">${icon(PAY_ICONS[k])}</span>
        <b>${esc(t("pay.m." + k))}</b><small>${esc(t("pay.m." + k + ".d"))}</small>
      </div>`).join("");
  }
  function renderPayPick() {
    const list = payMethods();
    if (!list.includes(state.payment)) state.payment = list.includes("card") ? "card" : list[0];
    $("#payPick").innerHTML = list.map((k) => `
      <button type="button" class="pay-opt${state.payment === k ? " is-active" : ""}" data-pay="${k}" role="radio" aria-checked="${state.payment === k}">
        <span class="pay-opt__ico">${icon(PAY_ICONS[k])}</span><span><b>${esc(t("pay.m." + k))}</b><small>${esc(t("pay.m." + k + ".d"))}</small></span>
      </button>`).join("");
  }

  /* ======================= BOOKING ======================= */
  const FARE_KEYS = ["lite", "standard", "flex"];
  function fareFeatures(key, cabin) {
    const bag = key !== "lite";
    const items = [
      [bag, bag ? t("fare.bag", { n: cabin.bag[0], kg: cabin.bag[1] }) : t("fare.noBag"), "bag"],
      [true, t("fare.hand", { kg: cabin.hand }), "hand"],
      [key !== "lite", key === "flex" ? t("fare.changeFree") : key === "standard" ? t("fare.changeFee") : t("fare.changeNone"), "refresh"],
      [key === "flex", key === "flex" ? t("fare.refundYes") : t("fare.refundNo"), "money"],
    ];
    return `<ul class="feat">${items.map(([ok, txt]) => `<li class="${ok ? "yes" : "no"}">${icon(ok ? "check" : "x")}<span>${esc(txt)}</span></li>`).join("")}</ul>`;
  }

  function renderBooking() {
    const o = state.offer;
    if (!o) return;
    const row = (s, label) => `<div class="bsum__row">
      <span class="bsum__tag">${esc(label)}</span>
      <span class="bsum__route">${esc(segCity(s.from))} → ${esc(segCity(s.to))}<small>${fmtDate(s.departDate)} · ${s.stops ? esc(stopsWord(s.stops)) : esc(t("results.direct"))}</small>
        ${s.stops ? `<span class="bsum__lay">${s.vias.map((v) => `<span>${icon("clock")}${esc(segCity(v))} (${v.code}) · ${fmtDur(v.layover)}</span>`).join("")}</span>` : ""}</span>
      <span class="bsum__time">${s.departTime} – ${s.arriveTime}<small>${fmtDur(s.duration)}</small></span></div>`;
    const p = state.searchParams;
    $("#bookingSummary").innerHTML =
      row(o.outbound, t("results.outbound")) + (o.inbound ? row(o.inbound, t("results.inbound")) : "") +
      `<div class="bsum__air"><span class="air-logo" style="--c:${AIR_COLORS[o.airline.code] || "#1b2a52"};width:32px;height:32px;font-size:11px;border-radius:9px">${o.airline.code}</span><b>${esc(o.airline.name)}</b> · ${esc(t("cabin." + o.cabin.key))} · ${esc(paxWord(p.adults + p.children + p.infants))}</div>`;
    $("#farePick").innerHTML = FARE_KEYS.map((k) => `
      <button type="button" class="fare-opt${state.fare === k ? " is-active" : ""}" data-fare="${k}" aria-pressed="${state.fare === k}">
        ${k === "standard" ? `<span class="fare-opt__badge">${esc(t("fare.recommended"))}</span>` : ""}
        <span class="fare-opt__radio"></span>
        <span class="fare-opt__top"><span class="fare-opt__name">${esc(t("fare." + k))}</span><span class="fare-opt__price">${money(o.fares[k].total)}</span></span>
        <span class="fare-opt__desc">${esc(t("fare." + k + ".d"))}</span>
        ${fareFeatures(k, o.cabin)}
      </button>`).join("");
    $("#bookingTotal").textContent = money(o.fares[state.fare].total);
    renderPayPick();
  }

  function openBooking() {
    renderBooking();
    resetFormState($("#bookingForm"));
    openLayer($("#bookingModal"));
  }

  function initBooking() {
    $("#farePick").addEventListener("click", (e) => {
      const b = e.target.closest("[data-fare]");
      if (!b) return;
      state.fare = b.dataset.fare;
      $$("#farePick .fare-opt").forEach((x) => { x.classList.toggle("is-active", x === b); x.setAttribute("aria-pressed", x === b); });
      const total = $("#bookingTotal");
      total.textContent = money(state.offer.fares[state.fare].total);
      total.animate?.([{ transform: "scale(1.08)", color: "#a87a3c" }, { transform: "none" }], { duration: 400, easing: "ease-out" });
    });
    $("#payPick").addEventListener("click", (e) => {
      const b = e.target.closest("[data-pay]");
      if (!b) return;
      state.payment = b.dataset.pay;
      $$("#payPick .pay-opt").forEach((x) => { x.classList.toggle("is-active", x === b); x.setAttribute("aria-checked", x === b); });
    });
    const form = $("#bookingForm");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!validateForm(form)) return;
      const btn = $('button[type="submit"]', form);
      btn.classList.add("is-busy");
      try {
        const data = await api("/api/booking", {
          method: "POST",
          body: JSON.stringify({
            offerId: state.offer.id, fare: state.fare, payment: state.payment, search: state.searchParams, lang: state.lang,
            name: form.name.value.trim(), phone: phoneDigits(form.phone.value), email: form.email.value.trim(),
            comment: form.comment.value.trim(), website: form.website.value,
          }),
        });
        closeLayer($("#bookingModal"));
        form.reset();
        const payText = t("success.pay", { m: t("pay.m." + state.payment) });
        setTimeout(() => showSuccess(t("success.title"), `${t("success.text")} ${payText}`, data.code), 280);
      } catch (err) {
        handleFormError(form, err);
        if (err.status === 409) { closeLayer($("#bookingModal")); doSearch(); }
      } finally {
        btn.classList.remove("is-busy");
      }
    });
  }

  function showSuccess(title, text, code) {
    $("#successTitle").textContent = title;
    $("#successText").textContent = text;
    const box = $("#successCode");
    box.hidden = !code;
    if (code) $("b", box).textContent = code;
    const m = $("#successModal");
    // animatsiyani qayta ishga tushirish
    const icon = $(".success__icon", m);
    icon.replaceWith(icon.cloneNode(true));
    openLayer(m, ".btn");
  }

  /* ======================= FORMS & VALIDATION ======================= */
  const phoneDigits = (v) => {
    let d = String(v || "").replace(/\D/g, "");
    if (d.length > 9 && d.startsWith("998")) d = d.slice(3);
    return d.slice(0, 9);
  };
  const fmtPhone = (d) => [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(" ");

  function initPhoneInputs() {
    $$("[data-phone]").forEach((inp) => {
      inp.addEventListener("input", () => {
        const caret = inp.selectionStart ?? inp.value.length;
        const digitsBefore = inp.value.slice(0, caret).replace(/\D/g, "").length;
        const raw = inp.value.replace(/\D/g, "");
        const d = phoneDigits(inp.value);
        const shift = raw.length > 9 && raw.startsWith("998") ? 3 : 0;
        inp.value = fmtPhone(d);
        let pos = 0, seen = 0;
        const target = Math.max(0, Math.min(d.length, digitsBefore - shift));
        while (pos < inp.value.length && seen < target) { if (/\d/.test(inp.value[pos])) seen++; pos++; }
        if (document.activeElement === inp) inp.setSelectionRange(pos, pos);
        const wrap = inp.closest(".input");
        if (wrap.classList.contains("is-error") || d.length === 9) validateField(wrap);
      });
      inp.addEventListener("keydown", (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
        if (!/\d/.test(e.key)) e.preventDefault();
        else if (phoneDigits(inp.value).length >= 9 && inp.selectionStart === inp.selectionEnd) e.preventDefault();
      });
      inp.addEventListener("blur", () => { if (inp.value) validateField(inp.closest(".input")); });
    });
  }

  const NAME_RE = /^[\p{L}\s'’ʻʼ`.-]{2,80}$/u;
  function validateField(wrap) {
    const inp = $("input:not(.hp), textarea", wrap);
    if (!inp) return true;
    const v = inp.value.trim();
    let err = "";
    if (inp.name === "name") { if (!NAME_RE.test(v) || v.replace(/[^\p{L}]/gu, "").length < 2) err = t("err.name"); }
    else if (inp.name === "phone") { if (phoneDigits(v).length !== 9) err = t("err.phone"); }
    else if (inp.name === "email") {
      if ((inp.required || v) && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) err = t("err.email");
    }
    wrap.classList.toggle("is-error", !!err);
    wrap.classList.toggle("is-ok", !err && !!v && (inp.name === "phone"));
    const small = $(".input__err", wrap);
    if (small) small.textContent = err;
    return !err;
  }

  function validateForm(form) {
    let firstBad = null;
    $$(".input", form).forEach((w) => { if (!validateField(w) && !firstBad) firstBad = w; });
    if (firstBad) {
      const inp = $("input, textarea", firstBad);
      inp.focus({ preventScroll: true });
      firstBad.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
      return false;
    }
    return true;
  }
  function resetFormState(form) {
    $$(".input", form).forEach((w) => { w.classList.remove("is-error", "is-ok"); const s = $(".input__err", w); if (s) s.textContent = ""; });
  }
  function handleFormError(form, err) {
    if (err.field && form[err.field]) {
      const w = form[err.field].closest(".input");
      if (w) { w.classList.add("is-error"); $(".input__err", w).textContent = t("err." + err.field) || err.message; }
    }
    toast(err.message, true);
  }

  function initForms() {
    $$(".card-form, #tourForm, #bookingForm").forEach((f) => {
      $$(".input input, .input textarea", f).forEach((inp) => inp.addEventListener("input", () => {
        const w = inp.closest(".input");
        if (w.classList.contains("is-error") && inp.name !== "phone") validateField(w);
      }));
    });

    // Aloqa
    const cf = $("#contactForm");
    cf.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!validateForm(cf)) return;
      const btn = $('button[type="submit"]', cf);
      btn.classList.add("is-busy");
      try {
        await api("/api/lead", { method: "POST", body: JSON.stringify({
          type: "contact", lang: state.lang, name: cf.name.value.trim(), phone: phoneDigits(cf.phone.value), message: cf.message.value.trim(), website: cf.website.value,
        }) });
        cf.reset(); resetFormState(cf);
        showSuccess(t("lead.title"), t("lead.text"));
      } catch (err) { handleFormError(cf, err); }
      finally { btn.classList.remove("is-busy"); }
    });

    // Tur arizasi
    const tf = $("#tourForm");
    const pplStep = $('[data-simple="people"]', tf);
    const renderPeople = () => {
      $("output", pplStep).textContent = state.people;
      $('[data-step="-1"]', pplStep).disabled = state.people <= 1;
      $('[data-step="1"]', pplStep).disabled = state.people >= 20;
    };
    pplStep.addEventListener("click", (e) => {
      const b = e.target.closest("[data-step]");
      if (!b || b.disabled) return;
      state.people += Number(b.dataset.step);
      renderPeople();
    });
    renderPeople();
    tf.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!validateForm(tf)) return;
      const btn = $('button[type="submit"]', tf);
      btn.classList.add("is-busy");
      try {
        await api("/api/lead", { method: "POST", body: JSON.stringify({
          type: "tour", lang: state.lang, name: tf.name.value.trim(), phone: phoneDigits(tf.phone.value), people: state.people,
          tour: state.tour ? `${state.tour.title.uz} (${state.tour.nights} kecha, $${state.tour.price} dan)` : "", website: tf.website.value,
        }) });
        closeLayer($("#tourModal"));
        tf.reset(); resetFormState(tf);
        setTimeout(() => showSuccess(t("lead.title"), t("lead.text")), 280);
      } catch (err) { handleFormError(tf, err); }
      finally { btn.classList.remove("is-busy"); }
    });

    // Obuna
    const nf = $("#newsForm");
    nf.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = nf.email.value.trim();
      const errEl = $("#newsErr");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { errEl.textContent = t("err.email"); nf.email.focus(); return; }
      errEl.textContent = "";
      const btn = $('button[type="submit"]', nf);
      btn.classList.add("is-busy");
      try {
        await api("/api/lead", { method: "POST", body: JSON.stringify({ type: "subscribe", email, lang: state.lang, website: nf.website.value }) });
        nf.reset();
        showSuccess(t("sub.title"), t("sub.text"));
      } catch (err) { errEl.textContent = err.message; }
      finally { btn.classList.remove("is-busy"); }
    });
  }

  /* ======================= STATIC SECTIONS ======================= */
  function renderStatic() {
    // Marquee
    const names = ["DXB", "IST", "CDG", "MLE", "DPS", "HND", "FCO", "JFK", "BCN", "LHR", "JTR", "SKD", "BHK", "SIN"];
    const items = [t("marquee"), ...names.map((c) => cityName(c))].map((x) => `<span>${esc(x)}</span>`).join("");
    $("#marquee").innerHTML = items + items;

    // Yo'nalishlar
    $("#destGrid").innerHTML = (window.NV_DESTINATIONS || []).filter((d) => state.cities.has(d.city)).map((d, i) => {
      const c = state.cities.get(d.city);
      const w = d.size === "wide" ? 1000 : 620;
      return `<button type="button" class="dest${d.size ? " dest--" + d.size : ""}" data-dest="${d.city}" data-reveal style="--d:${i % 4}" aria-label="${esc(t("dest.cta"))}: ${esc(cityName(d.city))}">
        <img src="${img(d.img, w)}" alt="${esc(cityName(d.city))}" loading="lazy" decoding="async">
        <span class="dest__code">${d.city}</span>
        <span class="dest__body"><span class="dest__name">${esc(cityName(d.city))}<span class="dest__country">${esc(countryName(c.country))}</span></span>
        <span class="dest__go">${icon("arrow")}</span></span></button>`;
    }).join("");

    // Klasslar
    const cabinIcons = { economy: "seat", premium: "star", business: "wine", first: "crown" };
    const bags = { economy: "1 × 23 kg", premium: "2 × 23 kg", business: "2 × 32 kg", first: "3 × 32 kg" };
    $("#cabins").innerHTML = CABINS.map((c, i) => `
      <article class="cabin${i >= 2 ? " cabin--lux" : ""}" data-reveal style="--d:${i}">
        <span class="cabin__ico">${icon(cabinIcons[c])}</span>
        <div><h3 class="cabin__name">${esc(t("cabin." + c))}</h3><p class="cabin__desc">${esc(t("cabin." + c + ".d"))}</p></div>
        <div class="cabin__price">${"$".repeat(i + 1)}<i>${"$".repeat(3 - i)}</i></div>
        <ul class="cabin__list">
          <li><span>${esc(t("cabin.f.seat"))}</span><b>${esc(t("cabin." + c + ".seat"))}</b></li>
          <li><span>${esc(t("cabin.f.bag"))}</span><b>${bags[c]}</b></li>
          <li><span>${esc(t("cabin.f.meal"))}</span><b>${esc(t("cabin." + c + ".meal"))}</b></li>
          <li><span>${esc(t("cabin.f.lounge"))}</span><b>${i >= 2 ? esc(t("yes")) : esc(t("no"))}</b></li>
        </ul>
        <button type="button" class="btn ${i >= 2 ? "btn--gold" : "btn--ghost"} btn--sm btn--block" data-cabin-cta="${c}">${esc(t("nav.cta"))}</button>
      </article>`).join("");

    // Tariflar
    const demoCabin = { bag: [1, 23], hand: 8 };
    $("#fareCards").innerHTML = FARE_KEYS.map((k, i) => `
      <article class="fare-card${k === "standard" ? " fare-card--rec" : ""}" data-reveal style="--d:${i}">
        ${k === "standard" ? `<span class="fare-card__badge">${esc(t("fare.recommended"))}</span>` : ""}
        <h4>${esc(t("fare." + k))}</h4><p>${esc(t("fare." + k + ".d"))}</p>
        ${fareFeatures(k, demoCabin)}
        <div class="fare-card__idx" title="${esc(t("fares.priceIndex"))}">${[0, 1, 2].map((n) => `<i class="${n <= i ? "on" : ""}"></i>`).join("")}</div>
      </article>`).join("");

    // Turlar
    $("#toursGrid").innerHTML = (window.NV_TOURS || []).map((tour, i) => `
      <article class="tour" data-reveal style="--d:${i % 3}">
        <div class="tour__img"><img src="${img(tour.img, 720)}" alt="${esc(tour.title[state.lang])}" loading="lazy" decoding="async">
          <span class="tour__nights">${esc(nightsWord(tour.nights))}</span>
          <span class="tour__stars">${icon("star").repeat(tour.stars)}</span></div>
        <div class="tour__body">
          <h3 class="tour__title">${esc(tour.title[state.lang])}</h3>
          <div class="tour__incl"><span class="tag">${icon("plane")}${esc(t("tours.incl.flight"))}</span><span class="tag">${icon("hotel")}${esc(t("tours.incl.hotel"))}</span><span class="tag">${icon("car")}${esc(t("tours.incl.transfer"))}</span></div>
          <div class="tour__foot">
            <div class="tour__price"><b>${esc(priceFrom(tour.price))}</b><small>${esc(t("tours.person"))}</small></div>
            <button type="button" class="btn btn--dark btn--sm" data-tour="${tour.id}">${esc(t("tours.btn"))}</button>
          </div>
        </div>
      </article>`).join("");

    renderSocial();
    renderPayMethods();
    observeReveal();
  }

  function renderSocial() {
    const c = state.config;
    const social = [
      ["telegram", c.telegramChannel, t("contact.channel")],
      ["instagram", c.instagram, t("contact.instagram")],
      ["bot", c.telegramBot, t("contact.bot")],
    ].filter((x) => x[1]);
    const row = social.map(([ic, url, label]) => `<a href="${esc(url)}" target="_blank" rel="noopener" aria-label="${esc(label)}" title="${esc(label)}">${icon(ic)}</a>`).join("");
    $$(".social-row").forEach((el) => { el.innerHTML = row; });

    const pretty = (url) => {
      try { const u = new URL(url); return u.pathname.length > 1 ? "@" + u.pathname.replace(/^\/+|\/+$/g, "") : u.host; } catch { return url; }
    };
    const cards = [
      ["bot", c.telegramBot, t("contact.bot"), pretty(c.telegramBot || "")],
      ["telegram", c.telegramChannel, t("contact.channel"), pretty(c.telegramChannel || "")],
      ["instagram", c.instagram, t("contact.instagram"), pretty(c.instagram || "")],
      ["phone", c.phone ? "tel:" + c.phone.replace(/[^\d+]/g, "") : "", t("contact.phone"), c.phone],
      ["mail", c.email ? "mailto:" + c.email : "", t("contact.email"), c.email],
    ].filter((x) => x[1]);
    $("#contactCards").innerHTML = cards.map(([ic, href, label, value]) => `
      <a class="ccard" href="${esc(href)}" ${href.startsWith("http") ? 'target="_blank" rel="noopener"' : ""}>
        <span class="ccard__ico">${icon(ic)}</span><span class="ccard__txt"><small>${esc(label)}</small><b>${esc(value)}</b></span></a>`).join("");
  }

  function initStaticActions() {
    $("#destGrid").addEventListener("click", (e) => {
      const d = e.target.closest("[data-dest]");
      if (!d) return;
      const code = d.dataset.dest;
      if (state.from === code) state.from = state.to === "TAS" ? "IST" : "TAS";
      state.to = code;
      renderSearchFields();
      $("#search").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
      const f = $('[data-field="to"]');
      f.animate?.([{ boxShadow: "0 0 0 0 rgba(217,176,106,.8)" }, { boxShadow: "0 0 0 14px rgba(217,176,106,0)" }], { duration: 1200, delay: 500 });
    });
    $("#cabins").addEventListener("click", (e) => {
      const b = e.target.closest("[data-cabin-cta]");
      if (!b) return;
      state.cabin = b.dataset.cabinCta;
      renderSearchFields();
      $("#search").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    });
    $("#toursGrid").addEventListener("click", (e) => {
      const b = e.target.closest("[data-tour]");
      if (!b) return;
      state.tour = (window.NV_TOURS || []).find((x) => x.id === b.dataset.tour);
      if (!state.tour) return;
      $("#tourTitle").textContent = state.tour.title[state.lang];
      resetFormState($("#tourForm"));
      openLayer($("#tourModal"));
    });
  }

  /* ======================= EFFECTS ======================= */
  let revealIO;
  function observeReveal() {
    if (!("IntersectionObserver" in window) || reduceMotion) { $$("[data-reveal], .steps").forEach((el) => el.classList.add("is-in")); return; }
    revealIO = revealIO || new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("is-in"); revealIO.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    $("[data-reveal]:not(.is-in)") && $$("[data-reveal]:not(.is-in), .steps:not(.is-in)").forEach((el) => revealIO.observe(el));
  }

  function initCounters() {
    $("#statCountries").dataset.count = state.countries.length || 41;
    $("#statCities").dataset.count = state.cities.size || 99;
    const run = (el) => {
      const to = Number(el.dataset.count), d = 1600, t0 = performance.now();
      (function f(now) {
        const p = Math.min(1, (now - t0) / d);
        el.textContent = Math.round(to * (1 - Math.pow(1 - p, 4)));
        if (p < 1) requestAnimationFrame(f);
      })(t0);
    };
    if (reduceMotion) { $$("[data-count]").forEach((el) => { el.textContent = el.dataset.count; }); return; }
    setTimeout(() => $$("[data-count]").forEach(run), document.body.classList.contains("is-loading") ? 2600 : 400);
  }

  function initEffects() {
    // Hero parallax
    const bg = $("#heroBg");
    if (!reduceMotion) {
      let ticking = false;
      window.addEventListener("scroll", () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
          const y = window.scrollY;
          if (y < window.innerHeight * 1.2) bg.style.transform = `translate3d(0, ${y * 0.28}px, 0)`;
          ticking = false;
        });
      }, { passive: true });
    }
    if (!finePointer || reduceMotion) return;

    // Kursor nuri
    const glow = $("#cursorGlow");
    let gx = 0, gy = 0, tx = 0, ty = 0, on = false;
    document.addEventListener("pointermove", (e) => {
      tx = e.clientX; ty = e.clientY;
      const dark = e.target.closest && e.target.closest(".hero, .section--dark, .footer, .marquee");
      if (!!dark !== on) { on = !!dark; glow.classList.toggle("is-on", on); }
    }, { passive: true });
    (function loop() {
      gx += (tx - gx) * 0.12; gy += (ty - gy) * 0.12;
      glow.style.transform = `translate3d(${gx}px, ${gy}px, 0)`;
      requestAnimationFrame(loop);
    })();

    // Magnit tugmalar
    document.addEventListener("pointermove", (e) => {
      const b = e.target.closest && e.target.closest(".magnetic");
      $$(".magnetic.is-mag").forEach((m) => { if (m !== b) { m.classList.remove("is-mag"); m.style.transform = ""; } });
      if (!b) return;
      const r = b.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) * 0.18, y = (e.clientY - r.top - r.height / 2) * 0.3;
      b.classList.add("is-mag");
      b.style.transform = `translate(${x}px, ${y}px)`;
    }, { passive: true });

    // 3D tilt va yorug'lik
    document.addEventListener("pointermove", (e) => {
      const card = e.target.closest && e.target.closest(".tilt, .cabin");
      if (!card) return;
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      card.style.setProperty("--mx", px * 100 + "%");
      card.style.setProperty("--my", py * 100 + "%");
      if (card.classList.contains("tilt")) card.style.transform = `perspective(900px) rotateX(${(0.5 - py) * 6}deg) rotateY(${(px - 0.5) * 8}deg) translateY(-4px)`;
    }, { passive: true });
    document.addEventListener("pointerout", (e) => {
      const card = e.target.closest && e.target.closest(".tilt");
      if (card && !card.contains(e.relatedTarget)) card.style.transform = "";
    });
  }

  /* ======================= THEME ======================= */
  function currentTheme() { return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light"; }
  function updateThemeLabel() {
    const btn = $("#themeBtn");
    const next = currentTheme() === "dark" ? "theme.light" : "theme.dark";
    btn.title = t(next);
    btn.setAttribute("aria-label", t(next));
    btn.setAttribute("aria-pressed", currentTheme() === "dark");
  }
  function setTheme(theme, origin) {
    const apply = () => {
      document.documentElement.setAttribute("data-theme", theme);
      updateThemeLabel();
    };
    if (!document.startViewTransition || reduceMotion || !origin) { apply(); return; }
    const x = origin.x, y = origin.y;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const tr = document.startViewTransition(apply);
    tr.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 750, easing: "cubic-bezier(.65,0,.35,1)", pseudoElement: "::view-transition-new(root)" }
      );
    }).catch(() => {});
  }
  function initTheme() {
    const btn = $("#themeBtn");
    updateThemeLabel();
    btn.addEventListener("click", () => {
      const next = currentTheme() === "dark" ? "light" : "dark";
      try { localStorage.setItem("nv-theme", next); } catch { /* ignore */ }
      const r = btn.getBoundingClientRect();
      setTheme(next, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
    });
    // Foydalanuvchi o'zi tanlamagan bo'lsa — qurilma sozlamasiga ergashadi
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e) => { if (!localStorage.getItem("nv-theme")) setTheme(e.matches ? "dark" : "light"); };
    mq.addEventListener ? mq.addEventListener("change", onChange) : mq.addListener(onChange);
  }

  /* ======================= CONFIG ======================= */
  async function loadConfig() {
    try {
      const data = await api("/api/config");
      for (const k of ["instagram", "telegramChannel", "phone", "email"]) if (data[k]) state.config[k] = data[k];
      if (Array.isArray(data.payments) && data.payments.length) { state.config.payments = data.payments; renderPayMethods(); observeReveal(); }
      renderSocial();
    } catch { /* lokal fayl qiymatlari qoladi */ }
  }

  /* ======================= BOOT ======================= */
  async function boot() {
    state.lang = detectLang();
    $("#year").textContent = new Date().getFullYear();
    runIntro();
    initHeader();
    initDates();
    initCityPicker();
    initPax();
    initSearch();
    initBooking();
    initPhoneInputs();
    initForms();
    initStaticActions();
    initEffects();
    initTheme();

    try {
      const data = await api("/api/locations");
      buildCityIndex(data.countries);
    } catch (err) {
      toast(t("err.network"), true);
    }
    applyI18n();
    initCounters();
    loadConfig();
    // Shriftlar yuklangach slayder o'lchamini yangilash
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(moveGlider);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
