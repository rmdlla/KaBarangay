const appView = document.getElementById("app-view");

/**
 * Loads a feature's HTML fragment into #app-view (with cache-busting)
 */
async function loadView(folder, fileName, onLoaded) {
  try {
    const res = await fetch(`${folder}/${fileName}.html?v=${Date.now()}`, {
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Failed to load ${folder}/${fileName}.html`);
    const html = await res.text();
    appView.innerHTML = html;

    if (typeof onLoaded === "function") {
      onLoaded();
    }

    if (typeof window.initPageTransitions === "function") {
      window.initPageTransitions();
    }
  } catch (err) {
    console.error(err);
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

/**
 * Language toggle placeholder (EN | TL)
 */
function toggleLang(el, lang) {
  const parent = el.parentElement;
  parent.querySelectorAll("span").forEach((s) => s.classList.remove("lang-active"));
  el.classList.add("lang-active");
  console.log(`Language switched to: ${lang}`);
}

/**
 * Navigation router for Guest, Demo, Auth, and future slices (Resident, Official)
 */
function navigateTo(section, subView = "") {
  if (section === "guest") {
    document.body.classList.remove("demo-active-mode", "auth-active-mode");
    window.location.hash = "";
    loadView("guest", "guest", window.initGuestPage);
    return;
  }

  if (section === "demo") {
    document.body.classList.remove("auth-active-mode");
    document.body.classList.add("demo-active-mode");
    window.location.hash = "demo";
    loadView("demo", "demo", window.initDemoPage);
    return;
  }

  if (section === "auth") {
    document.body.classList.remove("demo-active-mode");
    document.body.classList.add("auth-active-mode");
    window.location.hash = subView ? `auth/${subView}` : "auth";
    loadView("auth", "auth", () => {
      if (typeof window.initAuthPage === "function") {
        window.initAuthPage(subView);
      }
    });
    return;
  }

  alert(`Coming next: ${section.toUpperCase()} (${subView || "home"}) screen!`);
}

function resolveHashRoute() {
  const rawHash = window.location.hash.replace(/^#/, "").trim();
  if (!rawHash) {
    navigateTo("guest");
    return;
  }

  const [section, subView = ""] = rawHash.split("/");
  if (section === "auth" || section === "demo" || section === "guest") {
    navigateTo(section, subView);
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