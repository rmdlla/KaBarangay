const appView = document.getElementById("app-view");
let kbViewTransitionToken = 0;

function kbWait(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function kbPrefersReducedMotion() {
  return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}

function dismissKbIntro(immediate = false) {
  const intro = document.getElementById("kb-intro");
  if (!intro) return;
  intro.style.pointerEvents = "none";
  if (immediate) {
    intro.classList.add("is-leaving", "is-hidden");
    return;
  }
  intro.classList.add("is-leaving");
  window.setTimeout(() => {
    intro.classList.add("is-hidden");
  }, 720);
}

function ensureStylesheet(href, id) {
  if (!href || document.getElementById(id)) return Promise.resolve();
  return new Promise((resolve) => {
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = `${href}?v=${Date.now()}`;
    link.onload = () => resolve();
    link.onerror = () => resolve();
    document.head.appendChild(link);
  });
}

function ensureScript(src, id) {
  if (!src || document.getElementById(id)) return Promise.resolve();
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.id = id;
    script.src = `${src}?v=${Date.now()}`;
    script.onload = () => resolve();
    script.onerror = () => resolve();
    document.body.appendChild(script);
  });
}

window.kbTransitionAuthCard = async function kbTransitionAuthCard(swapFn) {
  const target =
    appView?.querySelector(".auth-card, .auth-shell, .auth-container, #auth-card") || appView;
  if (!target || kbPrefersReducedMotion()) {
    if (typeof swapFn === "function") await swapFn();
    return;
  }

  target.classList.remove("kb-auth-fade-in");
  target.classList.add("kb-auth-fade-out");
  await kbWait(300);

  if (typeof swapFn === "function") {
    await swapFn();
  }

  const nextTarget =
    appView?.querySelector(".auth-card, .auth-shell, .auth-container, #auth-card") || appView;
  nextTarget.classList.remove("kb-auth-fade-out");
  void nextTarget.offsetWidth;
  nextTarget.classList.add("kb-auth-fade-in");
};

async function loadView(folder, fileName, onLoaded) {
  const token = ++kbViewTransitionToken;
  try {
    const hasContent = Boolean(appView.innerHTML.trim());
    const fetchPromise = fetch(`${folder}/${fileName}.html?v=${Date.now()}`, {
      cache: "no-store",
    });

    if (hasContent && !kbPrefersReducedMotion()) {
      appView.classList.remove("is-fading-in");
      appView.classList.add("is-fading-out");
      await kbWait(360);
    }

    const res = await fetchPromise;
    if (!res.ok) throw new Error(`Failed to load ${folder}/${fileName}.html`);
    const html = await res.text();
    if (token !== kbViewTransitionToken) return;

    appView.innerHTML = html;
    window.scrollTo({ top: 0, behavior: "instant" });

    if (typeof onLoaded === "function") {
      await onLoaded();
    }

    if (typeof window.initPageTransitions === "function") {
      window.initPageTransitions();
    }

    appView.classList.remove("is-fading-out");
    if (!kbPrefersReducedMotion()) {
      void appView.offsetWidth;
      appView.classList.add("is-fading-in");
      window.setTimeout(() => {
        if (token === kbViewTransitionToken) {
          appView.classList.remove("is-fading-in");
        }
      }, 620);
    }
  } catch (err) {
    console.error(err);
    dismissKbIntro(true);
    appView.classList.remove("is-fading-out", "is-fading-in");
    appView.innerHTML = `
      <div style="max-width:600px; margin:80px auto; padding:32px; background:#11263d; border-radius:14px; text-align:center;">
        <h2>Unable to load screen</h2>
        <p style="color:#a6b7ca; margin-top:8px;">
          Make sure you are running this with VS Code Live Server (Go Live).
        </p>
      </div>
    `;
  }
}

function toggleLang(el, lang) {
  const parent = el.parentElement;
  parent.querySelectorAll("span").forEach((s) => s.classList.remove("lang-active"));
  el.classList.add("lang-active");
  console.log(`Language switched to: ${lang}`);
}

function parseHashRoute(rawHash) {
  const cleaned = String(rawHash || "").replace(/^#/, "").trim();
  const [pathPart, queryPart = ""] = cleaned.split("?");
  const segments = pathPart.split("/").filter(Boolean);
  const section = segments[0] || "guest";
  const subView = segments[1] || "";
  const search = queryPart ? `?${queryPart}` : "";
  return { section, subView, search };
}

function setHashPreservingQuery(nextPath, querySearch = "") {
  const current = String(window.location.hash || "").replace(/^#/, "");
  const [currentPath, currentQuery = ""] = current.split("?");
  const effectiveQuery = querySearch
    ? querySearch.replace(/^\?/, "")
    : currentPath === nextPath
    ? currentQuery
    : "";
  const targetHash = effectiveQuery ? `${nextPath}?${effectiveQuery}` : nextPath;
  if (current !== targetHash) {
    window.location.hash = targetHash;
  }
}

function navigateTo(section, subView = "", querySearch = "") {
  if (section === "guest") {
    document.body.classList.remove(
      "demo-active-mode",
      "auth-active-mode",
      "residents-active-mode",
      "officials-active-mode"
    );
    window.location.hash = "";
    loadView("guest", "guest", window.initGuestPage);
    return;
  }

  if (section === "demo") {
    dismissKbIntro(true);
    document.body.classList.remove(
      "auth-active-mode",
      "residents-active-mode",
      "officials-active-mode"
    );
    document.body.classList.add("demo-active-mode");
    setHashPreservingQuery("demo", querySearch);
    loadView("demo", "demo", window.initDemoPage);
    return;
  }

  if (section === "auth") {
    dismissKbIntro(true);
    const mode = subView === "signup" ? "signup" : "login";
    document.body.classList.remove(
      "demo-active-mode",
      "residents-active-mode",
      "officials-active-mode"
    );
    document.body.classList.add("auth-active-mode");
    setHashPreservingQuery(`auth/${mode}`, querySearch);
    loadView("auth", "auth", async () => {
      await ensureScript("auth/auth.js", "kb-auth-js");
      if (typeof window.initAuthPage === "function") {
        window.initAuthPage(mode);
      }
    });
    return;
  }

  if (section === "residents") {
    dismissKbIntro(true);
    document.body.classList.remove(
      "demo-active-mode",
      "auth-active-mode",
      "officials-active-mode"
    );
    document.body.classList.add("residents-active-mode");
    setHashPreservingQuery("residents", querySearch);
    loadView("residents", "residents", async () => {
      await ensureScript("auth/auth.js", "kb-auth-js");
      await ensureStylesheet("residents/residents.css", "kb-residents-css");
      await ensureScript("residents/residents.js", "kb-residents-js");
      if (typeof window.kbAuth?.restoreSession === "function") {
        await window.kbAuth.restoreSession();
      }
      if (typeof window.initResidentsPage === "function") {
        window.initResidentsPage();
      }
    });
    return;
  }

  if (section === "officials") {
    dismissKbIntro(true);
    document.body.classList.remove(
      "demo-active-mode",
      "auth-active-mode",
      "residents-active-mode"
    );
    document.body.classList.add("officials-active-mode");
    setHashPreservingQuery("officials", querySearch);
    loadView("officials", "officials", async () => {
      await ensureScript("auth/auth.js", "kb-auth-js");
      await ensureStylesheet("officials/officials.css", "kb-officials-css");
      await ensureScript("officials/officials.js", "kb-officials-js");
      if (typeof window.initOfficialsPage === "function") {
        window.initOfficialsPage();
      }
    });
    return;
  }

  alert(`Coming next: ${section.toUpperCase()} (${subView || "home"}) screen!`);
}

window.navigateTo = navigateTo;

function resolveHashRoute() {
  const rawHash = window.location.hash.replace(/^#/, "").trim();
  if (!rawHash) {
    navigateTo("guest");
    return;
  }

  const { section, subView, search } = parseHashRoute(rawHash);
  if (
    section === "auth" ||
    section === "demo" ||
    section === "guest" ||
    section === "residents" ||
    section === "officials"
  ) {
    navigateTo(section, subView, search);
  } else {
    navigateTo("guest");
  }
}

document.addEventListener("DOMContentLoaded", () => {
  resolveHashRoute();
});

window.addEventListener("hashchange", () => {
  resolveHashRoute();
});

function copyKbEmails(btn) {
  const emails = "lafamilia.armedilla@gmail.com, cpe.jumawan.jomari@gmail.com";
  navigator.clipboard?.writeText(emails).then(() => {
    const prev = btn.textContent;
    btn.textContent = "Copied!";
    setTimeout(() => (btn.textContent = prev), 1800);
  });
}

(function initLandingIntro() {
  document.addEventListener("DOMContentLoaded", () => {
    const intro = document.getElementById("kb-intro");
    if (!intro) return;

    if (window.location.hash && window.location.hash !== "#") {
      dismissKbIntro(true);
      return;
    }

    const prefersReduced =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const duration = prefersReduced ? 450 : 3800;

    window.setTimeout(() => {
      dismissKbIntro(false);
    }, duration);
  });
})();