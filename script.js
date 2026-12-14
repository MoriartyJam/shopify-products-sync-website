(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // Year
  const yearEl = $("#year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // Mobile menu
  const burger = $("#burger");
  const menu = $("#menu");
  if (burger && menu) {
    burger.addEventListener("click", () => {
      const isOpen = menu.classList.toggle("is-open");
      burger.setAttribute("aria-expanded", isOpen ? "true" : "false");
    });

    // close on click
    $$("#menu a").forEach(a => a.addEventListener("click", () => {
      menu.classList.remove("is-open");
      burger.setAttribute("aria-expanded", "false");
    }));

    // close on outside click
    document.addEventListener("click", (e) => {
      const target = e.target;
      if (!menu.classList.contains("is-open")) return;
      if (target instanceof Node && !menu.contains(target) && !burger.contains(target)) {
        menu.classList.remove("is-open");
        burger.setAttribute("aria-expanded", "false");
      }
    });
  }

  // Side active + correct anchor scrolling (fix for sticky header)
const headerEl = $(".header");
const sections = $$("[data-section]");
const sideItems = $$(".side__item");
const sideEl = $(".side");

const getHeaderH = () => headerEl ? Math.round(headerEl.getBoundingClientRect().height) : 0;

const setActiveSide = (id) => {
  sideItems.forEach(item => item.classList.toggle("is-active", item.dataset.side === id));
};

const updateActiveByScroll = () => {
  if (!sections.length || !sideItems.length) return;

  // точка "чтения" страницы: чуть ниже шапки
  const y = window.scrollY + getHeaderH() + 40;

  let currentId = sections[0].id;
  for (const s of sections) {
    if (s.offsetTop <= y) currentId = s.id;
  }
  setActiveSide(currentId);
};

const updateSideVisibility = () => {
  if (!sideEl || !sections.length) return;
  const triggerY = Math.max(0, sections[0].offsetTop - getHeaderH() - 24);
  sideEl.classList.toggle("is-hidden", window.scrollY < triggerY);
};

// throttle via rAF
let ticking = false;
const onScroll = () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    updateSideVisibility();
    updateActiveByScroll();
    ticking = false;
  });
};

window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", () => {
  updateSideVisibility();
  updateActiveByScroll();
});
updateSideVisibility();
updateActiveByScroll();

const scrollToIdWithOffset = (id) => {
  const el = document.getElementById(id);
  if (!el) return;

  const y = el.getBoundingClientRect().top + window.pageYOffset - getHeaderH() - 16;
  window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
  setActiveSide(id);
};

// перехватываем клики по боковому меню (01..05)
sideItems.forEach(a => {
  a.addEventListener("click", (e) => {
    const href = a.getAttribute("href");
    if (!href || !href.startsWith("#")) return;
    const id = href.slice(1);
    if (!id) return;

    e.preventDefault();
    scrollToIdWithOffset(id);
    history.replaceState(null, "", "#" + id);
  });
});


  // Toast
  const toast = $("#toast");
  let toastTimer = null;
  function showToast(text, duration = 2400) {
    if (!toast) return;
    toast.textContent = text;
    toast.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("is-show"), duration);
  }

  // Modal
  const modal = $("#modal");
  function openModal() {
    if (!modal) return;
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
  }
  function closeModal() {
    if (!modal) return;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
  }
  if (modal) {
    modal.addEventListener("click", (e) => {
      const t = e.target;
      if (!(t instanceof HTMLElement)) return;
      if (t.dataset.close === "1") closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.classList.contains("is-open")) closeModal();
    });
  }

  // Blitz estimate
  const blitzForm = $("#blitzForm");
  const resTimeMin = $("#resTimeMin");
  const resTimeMax = $("#resTimeMax");
  const resBudgetMin = $("#resBudgetMin");
  const resBudgetMax = $("#resBudgetMax");

  function estimate({ type, scope, integrations, ui, deadline }) {
    // base in "points"
    let pts = 0;

    pts += (type === "public") ? 7 : 4;
    pts += (scope === "s") ? 2 : (scope === "m") ? 5 : 9;
    pts += (integrations === "0") ? 0 : (integrations === "1") ? 2 : 5;
    pts += (ui === "basic") ? 1 : 3;
    pts += (deadline === "soon") ? 2 : 0;

    // convert points to ranges (simple heuristic)
    // time: 1 pt ~ 2-4 days
    const minWeeks = Math.max(1, Math.round((pts * 2) / 5));
    const maxWeeks = Math.max(minWeeks + 1, Math.round((pts * 4) / 5));

    // budget: 1 pt ~ $100-175 (reduced by another 50%)
    const minUsd = Math.round(pts * 100);
    const maxUsd = Math.round(pts * 175);

    return {
      minWeeks,
      maxWeeks,
      minUsd,
      maxUsd
    };
  }

  if (blitzForm) {
    blitzForm.addEventListener("submit", (e) => {
      e.preventDefault();
      gtagReportBlitzConversion();
      const fd = new FormData(blitzForm);
      const data = Object.fromEntries(fd.entries());
      const r = estimate(data);

      if (resTimeMin) resTimeMin.textContent = `${r.minWeeks} тиж.`;
      if (resTimeMax) resTimeMax.textContent = `${r.maxWeeks} тиж.`;
      if (resBudgetMin) resBudgetMin.textContent = `$${r.minUsd.toLocaleString()}`;
      if (resBudgetMax) resBudgetMax.textContent = `$${r.maxUsd.toLocaleString()}`;

      showToast("Готово: бліц-оцінку пораховано ✅");
    });
  }

  // Cases slider (auto every 7s)
  const casesViewport = $("#casesViewport");
  const casesTrack = $("#casesTrack");
  const prevCaseBtn = $("#prevCase");
  const nextCaseBtn = $("#nextCase");
  let casePageIndex = 0;
  let caseTimer = null;

  function getCasesLayout() {
    if (!casesTrack || !casesViewport) return null;
    const slides = $$(".case--slide", casesTrack);
    if (!slides.length) return null;

    const slideWidth = slides[0].getBoundingClientRect().width;
    const trackStyles = getComputedStyle(casesTrack);
    const gap = parseFloat(trackStyles.columnGap || trackStyles.gap || "0") || 0;
    const step = slideWidth + gap;
    const visible = Math.max(1, Math.round((casesViewport.clientWidth + gap) / step));
    const pages = Math.max(1, Math.ceil(slides.length / visible));

    const pageStarts = Array.from({ length: pages }, (_, p) =>
      Math.min(p * visible, Math.max(0, slides.length - visible))
    );

    return { slides, step, pageStarts };
  }

  function setCasePage(pageIdx) {
    const layout = getCasesLayout();
    if (!layout || !layout.pageStarts.length) return;

    const totalPages = layout.pageStarts.length;
    casePageIndex = (pageIdx + totalPages) % totalPages;
    const startIndex = layout.pageStarts[casePageIndex];
    casesTrack.style.transform = `translateX(-${startIndex * layout.step}px)`;
  }

  function stopCaseAuto() {
    if (!caseTimer) return;
    clearInterval(caseTimer);
    caseTimer = null;
  }

  function startCaseAuto() {
    stopCaseAuto();
    const layout = getCasesLayout();
    if (!layout || layout.pageStarts.length < 2) return;
    caseTimer = setInterval(() => setCasePage(casePageIndex + 1), 7000);
  }

  if (casesViewport && casesTrack && prevCaseBtn && nextCaseBtn) {
    prevCaseBtn.addEventListener("click", () => {
      setCasePage(casePageIndex - 1);
      startCaseAuto();
    });

    nextCaseBtn.addEventListener("click", () => {
      setCasePage(casePageIndex + 1);
      startCaseAuto();
    });

    casesViewport.addEventListener("mouseenter", stopCaseAuto);
    casesViewport.addEventListener("mouseleave", () => { if (!casesViewport.closest("[hidden]")) startCaseAuto(); });
    casesViewport.addEventListener("focusin", stopCaseAuto);
    casesViewport.addEventListener("focusout", () => { if (!casesViewport.closest("[hidden]")) startCaseAuto(); });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden || casesViewport.closest("[hidden]")) stopCaseAuto();
      else startCaseAuto();
    });

    window.addEventListener("resize", () => setCasePage(casePageIndex));

    setCasePage(0);
    if (!casesViewport.closest("[hidden]")) startCaseAuto();
  }

  // Cases tabs (AI-рішення / Інтеграції)
  const tabBtns = $$(".tabs__btn");
  function activateTab(name, focus) {
    tabBtns.forEach((btn) => {
      const on = btn.dataset.tab === name;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
      btn.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(btn.getAttribute("aria-controls"));
      if (panel) panel.hidden = !on;
      if (on && focus) btn.focus();
    });
    if (name === "int" && casesTrack) {
      setCasePage(0);
      startCaseAuto();
    } else {
      stopCaseAuto();
    }
  }
  if (tabBtns.length) {
    tabBtns.forEach((btn, i) => {
      btn.addEventListener("click", () => activateTab(btn.dataset.tab));
      btn.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        const next = tabBtns[(i + (e.key === "ArrowRight" ? 1 : -1) + tabBtns.length) % tabBtns.length];
        activateTab(next.dataset.tab, true);
      });
    });
    // Solution cards and #case-… links always open the AI tab
    $$("[data-tab-target]").forEach((a) => {
      a.addEventListener("click", () => activateTab(a.dataset.tabTarget));
    });
    const hash = window.location.hash;
    if (hash.startsWith("#case-")) activateTab("ai");
  }

  // Reviews slider
  const viewport = $("#reviewViewport");
  const reviewTrack = $("#reviewTrack");
  const prevBtn = $("#prevReview");
  const nextBtn = $("#nextReview");
  let reviewPageIndex = 0;

  function getReviewsLayout() {
    if (!reviewTrack || !viewport) return null;
    const slides = $$(".review--slide", reviewTrack);
    if (!slides.length) return null;

    const slideWidth = slides[0].getBoundingClientRect().width;
    const trackStyles = getComputedStyle(reviewTrack);
    const gap = parseFloat(trackStyles.columnGap || trackStyles.gap || "0") || 0;
    const step = slideWidth + gap;
    const visible = Math.max(1, Math.round((viewport.clientWidth + gap) / step));
    const pages = Math.max(1, Math.ceil(slides.length / visible));

    const pageStarts = Array.from({ length: pages }, (_, p) =>
      Math.min(p * visible, Math.max(0, slides.length - visible))
    );

    return { step, pageStarts };
  }

  function setReviewPage(pageIdx) {
    const layout = getReviewsLayout();
    if (!layout || !layout.pageStarts.length) return;

    const totalPages = layout.pageStarts.length;
    reviewPageIndex = (pageIdx + totalPages) % totalPages;
    const startIndex = layout.pageStarts[reviewPageIndex];
    reviewTrack.style.transform = `translateX(-${startIndex * layout.step}px)`;
  }

  if (prevBtn && nextBtn && viewport && reviewTrack) {
    prevBtn.addEventListener("click", () => setReviewPage(reviewPageIndex - 1));
    nextBtn.addEventListener("click", () => setReviewPage(reviewPageIndex + 1));
    window.addEventListener("resize", () => setReviewPage(reviewPageIndex));
    setReviewPage(0);
  }

  // Contact form validation (demo)
  const contactForm = $("#contactForm");
  const LEADS_ENDPOINT = "/lead"; // not /api/*: the hosting proxy rewrites those paths
  const GOOGLE_ADS_LEAD_SEND_TO = "AW-11056829836/S8gUCI3R-fUbEIyrp5gp";
  const GOOGLE_ADS_CONTACT_SEND_TO = "AW-11056829836/aGJnCNu0h_YbEIyrp5gp";
  const GOOGLE_ADS_BLITZ_SEND_TO = "AW-11056829836/hRgZCMrEh_YbEIyrp5gp";

  function setErr(name, msg) {
    const el = $(`[data-err-for="${name}"]`);
    if (el) el.textContent = msg || "";
  }

  function validateContact(form) {
    const name = $("#name", form)?.value.trim() || "";
    const email = $("#email", form)?.value.trim() || "";
    const message = $("#message", form)?.value.trim() || "";
    const storeField = $("#store_url", form);
    const platformField = $("#platform", form);
    const store = storeField?.value.trim() || "";
    const platform = platformField?.value || "";

    let ok = true;

    ["name", "email", "message", "store_url", "platform"].forEach((f) => setErr(f, ""));

    if (name.length < 2) { setErr("name", "Вкажіть ім’я (мін. 2 символи)."); ok = false; }
    if (!/^\S+@\S+\.\S+$/.test(email)) { setErr("email", "Вкажіть коректний e-mail."); ok = false; }
    if (storeField && !/^\S+\.\S+$/.test(store)) { setErr("store_url", "Вкажіть адресу магазину, напр. yourstore.com."); ok = false; }
    if (platformField && !platform) { setErr("platform", "Оберіть платформу."); ok = false; }
    if (message && message.length < 10) { setErr("message", "Опишіть задачу детальніше (мін. 10 символів) або залиште поле порожнім."); ok = false; }

    return ok;
  }

  // Platform "Інша" → show Shopify-only notice
  const platformSelect = $("#platform");
  const platformWarn = $("#platformWarn");
  if (platformSelect && platformWarn) {
    platformSelect.addEventListener("change", () => {
      platformWarn.hidden = platformSelect.value !== "other";
    });
  }

  // UTM / click ids: remember from landing URL for the whole session
  const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid"];
  const UTM_STORE = "qw_utm";
  (function captureUtm() {
    try {
      const params = new URLSearchParams(window.location.search);
      const found = {};
      UTM_KEYS.forEach((k) => { const v = params.get(k); if (v) found[k] = v; });
      if (Object.keys(found).length) sessionStorage.setItem(UTM_STORE, JSON.stringify(found));
    } catch { /* storage unavailable */ }
  })();
  function getUtm() {
    try { return JSON.parse(sessionStorage.getItem(UTM_STORE) || "{}"); } catch { return {}; }
  }

  function collectLead(form) {
    const fd = new FormData(form);
    const data = {};
    fd.forEach((value, key) => {
      if (key === "interests") return;
      data[key] = String(value).trim();
    });
    data.interests = fd.getAll("interests").join(", ");
    return { ...data, ...getUtm(), referrer: document.referrer || "" };
  }

  // GA4 / Google Ads event with lead parameters (GA4 picks it up once a G- tag is configured)
  function trackLead(payload) {
    if (typeof window.gtag !== "function") return;
    window.gtag("event", "generate_lead", {
      platform: payload.platform || "",
      orders_volume: payload.orders_volume || "",
      interests: payload.interests || "",
      page_path: window.location.pathname
    });
  }

  async function sendLeadToGoogleSheets(payload) {
    const body = {
      ...payload,
      created_at: new Date().toISOString(),
      page_url: window.location.href
    };

    // Same-origin request to our own /api/lead proxy: any failure must surface to the user.
    const res = await fetch(LEADS_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json;charset=UTF-8" },
      body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const raw = await res.text();
    let data = null;
    try { data = raw ? JSON.parse(raw) : null; } catch { /* non-JSON is fine */ }
    if (data && data.result === "error") throw new Error(data.message || "Lead endpoint error");
  }

  function gtagReportConversion(url) {
    if (typeof window.gtag !== "function") {
      if (typeof url !== "undefined") window.location = url;
      return false;
    }
    const callback = function () {
      if (typeof url !== "undefined") {
        window.location = url;
      }
    };
    window.gtag("event", "conversion", {
      send_to: GOOGLE_ADS_LEAD_SEND_TO,
      value: 1.0,
      currency: "UAH",
      event_callback: callback
    });
    return false;
  }

  function gtagReportContactConversion(url) {
    if (typeof window.gtag !== "function") {
      if (typeof url !== "undefined") window.location = url;
      return false;
    }
    const callback = function () {
      if (typeof url !== "undefined") {
        window.location = url;
      }
    };
    window.gtag("event", "conversion", {
      send_to: GOOGLE_ADS_CONTACT_SEND_TO,
      value: 1.0,
      currency: "UAH",
      event_callback: callback
    });
    return false;
  }

  function gtagReportBlitzConversion(url) {
    if (typeof window.gtag !== "function") {
      if (typeof url !== "undefined") window.location = url;
      return false;
    }
    const callback = function () {
      if (typeof url !== "undefined") {
        window.location = url;
      }
    };
    window.gtag("event", "conversion", {
      send_to: GOOGLE_ADS_BLITZ_SEND_TO,
      value: 1.0,
      currency: "UAH",
      event_callback: callback
    });
    return false;
  }

  // Expose helper globally for optional inline onclick usage from HTML.
  window.gtag_report_conversion = gtagReportConversion;
  window.gtag_report_contact_conversion = gtagReportContactConversion;
  window.gtag_report_blitz_conversion = gtagReportBlitzConversion;

  if (contactForm) {
    contactForm.addEventListener("submit", async (e) => {
      e.preventDefault();

      if (!validateContact(contactForm)) {
        showToast("Перевірте поля у формі 👀");
        return;
      }

      const payload = collectLead(contactForm);
      const submitBtn = contactForm.querySelector("button[type=\"submit\"]");
      const oldBtnText = submitBtn?.textContent || "Надіслати";

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Надсилаємо...";
      }

      try {
        await sendLeadToGoogleSheets(payload);
        // Count conversions only for leads that were actually delivered.
        gtagReportConversion();
        trackLead(payload);
        contactForm.reset();
        if (platformWarn) platformWarn.hidden = true;
        showToast("Заявку надіслано ✅");
        openModal();
      } catch {
        showToast("Не вдалося надіслати заявку. Спробуйте ще раз або напишіть на quantumwebs.official@gmail.com", 7000);
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = oldBtnText;
        }
      }
    });
  }

  const contactActionLinks = $$('#contact a[href^="mailto:"]');
  contactActionLinks.forEach((link) => {
    link.addEventListener("click", (e) => {
      const href = link.getAttribute("href");
      if (!href) return;
      e.preventDefault();
      gtagReportContactConversion(href);
    });
  });

  // Close details when opening another (accordion behavior)
  const accordion = $("#accordion");
  if (accordion) {
    accordion.addEventListener("toggle", (e) => {
      const t = e.target;
      if (!(t instanceof HTMLDetailsElement)) return;
      if (!t.open) return;
      $$("details", accordion).forEach(d => {
        if (d !== t) d.open = false;
      });
    }, true);
  }
})();
