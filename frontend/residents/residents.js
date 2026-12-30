(function () {
  const API_ORIGIN = "http://127.0.0.1:8000";
  const BRGY_LOGO_KEY = "kb_barangay_logo_url";
  const RPROFILE_CSS_ID = "kb-rprofile-css";
  const RPROFILE_SCRIPT_ID = "kb-rprofile-js";
  const $ = (id) => document.getElementById(id);

  let toastTimer = null;
  let viewportBound = false;
  let leaveTimer = null;
  let rProfileLoadPromise = null;
  let liveEventsRail = null;

  const expandedSections = {
    announcements: false,
    news: false,
    accomplishments: false,
    transparency: false,
    events: false,
    hotlines: false,
  };

  const SAMPLE_ANNOUNCEMENTS = [
    {
      title: "OTC Cash-Only Window 1 Cutoff — 4:00 PM Daily",
      meta: "Urgent · Document Claims",
      icon: "⚠️",
      tone: "tone-gold",
    },
    {
      title: "Purok 1–5 Road Clearing Advisory for Drainage Works",
      meta: "Schedule · Dec 29, 7:00 AM",
      icon: "🚧",
      tone: "tone-slate",
    },
    {
      title: "Senior & PWD ID Renewal Reminder — Bring 2x2 Photo",
      meta: "Advisory · Health & Welfare",
      icon: "🪪",
      tone: "tone-emerald",
    },
    {
      title: "Barangay Hall Holiday Operating Hours Notice",
      meta: "Advisory · Dec 30 – Jan 02",
      icon: "🏛️",
      tone: "",
    },
    {
      title: "Business Permit Renewal Desk Opens at Window 2",
      meta: "Notice · Treasury",
      icon: "📋",
      tone: "tone-slate",
    },
    {
      title: "Purok Leader Assembly & Flood Preparedness Briefing",
      meta: "Schedule · Jan 05",
      icon: "📣",
      tone: "tone-gold",
    },
  ];

  const SAMPLE_NEWS = [
    {
      title: "Scheduled Water Service Interruption — Purok 3 & 4 (Dec 28, 1:00 PM – 5:00 PM)",
      meta: "Public Advisory · Posted today",
      icon: "💧",
      tone: "",
    },
    {
      title: "Weekly Garbage Collection Schedule — Biodegradable & Recyclable Days",
      meta: "Sanitation · Updated schedule",
      icon: "🚛",
      tone: "tone-emerald",
    },
    {
      title: "Barangay General Assembly & Town Hall on Jan 09",
      meta: "Community · Covered Court",
      icon: "🏛️",
      tone: "tone-slate",
    },
    {
      title: "Free Pneumococcal & Flu Vaccination for Seniors — Brgy. Health Center",
      meta: "Health Advisory · Bring Senior ID",
      icon: "💉",
      tone: "tone-gold",
    },
    {
      title: "SK Youth Digital Literacy & Coding Workshop Registration",
      meta: "Youth · Multi-Purpose Hall",
      icon: "💻",
      tone: "",
    },
    {
      title: "Community Pantry Restock for Low-Income Households",
      meta: "Welfare · Purok 1–6",
      icon: "🛒",
      tone: "tone-emerald",
    },
  ];

  const PLACEHOLDER_HOTLINES = [
    { label: "Barangay Hall / Tanod", number: "(049) 000-0101" },
    { label: "Emergency Ambulance", number: "911" },
    { label: "BFP Fire Station", number: "(049) 000-0102" },
    { label: "PNP Police Desk", number: "(049) 000-0103" },
    { label: "MDRRMO / Rescue", number: "(049) 000-0104" },
    { label: "Brgy. Health Center", number: "(049) 000-0105" },
    { label: "VAWC / Women's Desk", number: "(049) 000-0106" },
    { label: "Traffic & Public Safety", number: "(049) 000-0107" },
  ];

  const SAMPLE_ACCOMPLISHMENTS = [
    {
      title: "32 Solar Streetlights Installed — Purok 4 · Safe Lit Streets",
      badge: "100% Completed",
      icon: "💡",
      tone: "tone-slate",
    },
    {
      title: "1.2km Drainage De-clogging & De-silting — Purok 2 & 3",
      badge: "Completed",
      icon: "🛠️",
      tone: "tone-emerald",
    },
    {
      title: "Covered Court Refurbishment & Roof Repair — Community Sports Ready",
      badge: "Completed",
      icon: "🏟️",
      tone: "",
    },
    {
      title: "Free Medicine Distribution Drive — Barangay Health Center",
      badge: "420 Beneficiaries Served",
      icon: "💊",
      tone: "tone-gold",
    },
    {
      title: "CCTV Expansion at Main Intersections & Schools",
      badge: "Completed",
      icon: "📹",
      tone: "tone-slate",
    },
    {
      title: "Materials Recovery Facility (MRF) Sorting Upgrade",
      badge: "100% Completed",
      icon: "♻️",
      tone: "tone-emerald",
    },
    {
      title: "Senior Citizen & PWD Home-Visit Medical Kits",
      badge: "310 Kits Released",
      icon: "🩺",
      tone: "",
    },
    {
      title: "Footbridge Handrail & Lighting Rehabilitation — Purok 6",
      badge: "Completed",
      icon: "🌉",
      tone: "tone-gold",
    },
  ];

  const SAMPLE_EVENTS = [
    { month: "DEC", day: "28", title: "Mobile Health Caravan & Dental Checkup", where: "Covered Court" },
    { month: "JAN", day: "03", title: "Libreng Bakuna & Senior Citizen Checkup", where: "Brgy. Health Center" },
    { month: "JAN", day: "10", title: "Senior & PWD Financial Ayuda Distribution", where: "Window 1" },
    { month: "JAN", day: "15", title: "Barangay Clean-Up Drive (Tapat Ko, Linis Ko)", where: "All Puroks" },
    { month: "JAN", day: "23", title: "SK Inter-Purok Youth Basketball League Opening", where: "Covered Court" },
    { month: "FEB", day: "02", title: "Barangay Livelihood & Skills Orientation", where: "Session Hall" },
    { month: "FEB", day: "14", title: "Civil Registry & PSA Mobile Helpdesk", where: "Barangay Hall" },
  ];

  const SAMPLE_TRANSPARENCY = [
    { label: "Approved Budget (FY 2026)", value: "₱14.8M", sub: "IRA / NTA & Local Share" },
    { label: "Fund Utilization", value: "78.4%", sub: "Synced with Brgy. Treasurer" },
    { label: "Infra Projects", value: "12 / 14", sub: "Completed & Inspected" },
    { label: "DRRM Reserve", value: "₱1.9M", sub: "Emergency & Relief Fund" },
    { label: "GAD Allocation", value: "₱740K", sub: "Gender & Development Programs" },
    { label: "SK Fund Balance", value: "₱1.2M", sub: "Youth Programs & Sports" },
    { label: "Procurement Bids", value: "9 / 9", sub: "Posted on PhilGEPS / Board" },
    { label: "Audit Status", value: "Clean", sub: "COA Compliance Summary" },
  ];

  const MONTH_SHORT = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

  function getAuthToken() {
    try {
      return (
        localStorage.getItem("kb_access_token") ||
        sessionStorage.getItem("kb_access_token") ||
        localStorage.getItem("kb_token") ||
        ""
      );
    } catch (_) {
      return "";
    }
  }

  function mapApiEventToRail(ev) {
    const rawDate = String(ev?.start_date || "");
    const parts = rawDate.split("-");
    const monthIdx = (Number(parts[1]) || 1) - 1;
    const day = String(parts[2] || "01").padStart(2, "0");
    return {
      month: MONTH_SHORT[monthIdx] || "JAN",
      day,
      title: ev?.title || "Community Event",
      where: ev?.venue || ev?.purok_scope || "Barangay Hall",
    };
  }

  async function refreshEventsRailFromApi(user) {
    const token = getAuthToken();
    if (!token) return;
    const params = new URLSearchParams();
    if (user?.barangay_id) params.set("barangay_id", String(user.barangay_id));
    const url = `${API_ORIGIN}/api/community/events${params.toString() ? `?${params}` : ""}`;
    try {
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const rows = await res.json();
      if (!Array.isArray(rows) || !rows.length) return;
      liveEventsRail = rows.map(mapApiEventToRail);
      renderCards();
    } catch (_) {}
  }

  function resolveAssetUrl(url) {
    const raw = String(url || "").trim();
    if (!raw) return "";
    if (/^(https?:\/\/|blob:|data:)/i.test(raw)) return raw;
    if (raw.startsWith("/")) return `${API_ORIGIN}${raw}`;
    return `${API_ORIGIN}/${raw}`;
  }

  function getInitials(user) {
    const f = String(user?.first_name || "").trim();
    const l = String(user?.last_name || "").trim();
    if (f && l) return (f[0] + l[0]).toUpperCase();
    const parts = String(user?.full_name || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "KB";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function getFrontendBaseUrl() {
    const pathname = window.location.pathname || "/";
    const idx = pathname.indexOf("/frontend/");
    if (idx !== -1) {
      return `${window.location.origin}${pathname.slice(0, idx)}/frontend`;
    }
    return `${window.location.origin}/frontend`;
  }

  function ensureRProfileAssets() {
    const base = getFrontendBaseUrl();

    if (!document.getElementById(RPROFILE_CSS_ID)) {
      const link = document.createElement("link");
      link.id = RPROFILE_CSS_ID;
      link.rel = "stylesheet";
      link.href = `${base}/residents/profile/rProfile.css`;
      document.head.appendChild(link);
    }

    if (rProfileLoadPromise) return rProfileLoadPromise;

    rProfileLoadPromise = (async () => {
      if (!document.getElementById("rProfileBackdrop")) {
        const res = await fetch(`${base}/residents/profile/rProfile.html`, { cache: "no-store" });
        if (!res.ok) throw new Error("Failed to load rProfile.html");
        const html = await res.text();
        let root = document.getElementById("rProfileModalRoot");
        if (!root) {
          root = document.createElement("div");
          root.id = "rProfileModalRoot";
          document.body.appendChild(root);
        }
        root.innerHTML = html;
      }

      if (typeof window.openRProfileModal !== "function") {
        await new Promise((resolve, reject) => {
          const existing = document.getElementById(RPROFILE_SCRIPT_ID);
          if (existing) {
            existing.addEventListener("load", resolve, { once: true });
            existing.addEventListener("error", reject, { once: true });
            return;
          }
          const script = document.createElement("script");
          script.id = RPROFILE_SCRIPT_ID;
          script.src = `${base}/residents/profile/rProfile.js`;
          script.onload = resolve;
          script.onerror = reject;
          document.body.appendChild(script);
        });
      }

      if (typeof window.initRProfileModal === "function") {
        window.initRProfileModal();
      }
    })().catch((err) => {
      rProfileLoadPromise = null;
      throw err;
    });

    return rProfileLoadPromise;
  }

  async function openResidentProfileModal() {
    try {
      await ensureRProfileAssets();
      let currentUser =
        (window.kbAuth?.refreshUser ? await window.kbAuth.refreshUser() : null) ||
        (window.kbAuth?.getUser ? window.kbAuth.getUser() : null) ||
        window.kbCurrentUser ||
        {};
      window.kbCurrentUser = currentUser;
      populateUserHeader(currentUser);
      if (typeof window.openRProfileModal === "function") {
        window.openRProfileModal(currentUser);
      } else {
        showToast("Profile modal is unavailable.");
      }
    } catch (_) {
      showToast("Unable to load profile modal.");
    }
  }

  function getGreetingByHour() {
    const h = new Date().getHours();
    if (h < 12) return "Magandang umaga";
    if (h < 18) return "Magandang hapon";
    return "Magandang gabi";
  }

  function formatCurrentDateTime() {
    try {
      return new Intl.DateTimeFormat("fil-PH", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date());
    } catch (_) {
      return new Date().toLocaleString();
    }
  }

  function showToast(message) {
    const toast = $("res-toast");
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 2800);
  }

  function applyBarangayLogo(user) {
    const img = $("res-barangay-logo");
    const fallback = $("res-barangay-logo-fallback");
    if (!img || !fallback) return;

    let url = user?.barangay_logo_url || "";
    if (!url) {
      try {
        url = localStorage.getItem(BRGY_LOGO_KEY) || "";
      } catch (_) {}
    }

    if (url) {
      img.src = resolveAssetUrl(url);
      img.hidden = false;
      fallback.style.display = "none";
      img.onerror = () => {
        img.hidden = true;
        fallback.style.display = "inline-flex";
      };
    } else {
      img.hidden = true;
      fallback.style.display = "inline-flex";
    }
  }

  function applyUserAvatar(user) {
    const avatarUrl = resolveAssetUrl(user?.avatar_url);
    const initials = getInitials(user);

    document.querySelectorAll("[data-res-avatar-img]").forEach((img) => {
      if (avatarUrl) {
        img.src = avatarUrl;
        img.hidden = false;
        img.onerror = () => {
          img.hidden = true;
        };
      } else {
        img.hidden = true;
      }
    });

    document.querySelectorAll("[data-res-avatar-initials]").forEach((el) => {
      el.textContent = initials;
      el.hidden = Boolean(avatarUrl);
    });
  }

  function renderEmergencyContacts(user) {
    const scopeEl = $("res-emergency-scope");
    const listEl = $("res-emergency-list");
    if (!listEl) return;

    const brgyLabel = user?.barangay_name || user?.city_name || "Brgy. Directory";
    if (scopeEl) scopeEl.textContent = `Placeholder · ${brgyLabel}`;

    const allHotlines =
      Array.isArray(user?.emergency_hotlines) && user.emergency_hotlines.length
        ? user.emergency_hotlines
        : PLACEHOLDER_HOTLINES;

    const hotlines = expandedSections.hotlines ? allHotlines : allHotlines.slice(0, 6);

    listEl.innerHTML = hotlines
      .map(
        (item) => `
          <div class="res-hotline-item">
            <div class="res-hotline-meta">
              <p class="res-hotline-label">${item.label}</p>
              <p class="res-hotline-number">${item.number}</p>
            </div>
          </div>
        `
      )
      .join("");
  }

  function populateUserHeader(user) {
    const greetingEl = $("res-greeting-time");
    const nameEl = $("res-user-name");
    const locEl = $("res-user-location");
    const drawerName = $("res-drawer-name");
    const drawerEmail = $("res-drawer-email");
    const verifyPill = $("res-verify-pill");
    const clockEl = $("res-live-clock");

    if (greetingEl) greetingEl.textContent = getGreetingByHour();
    if (clockEl) clockEl.textContent = formatCurrentDateTime();

    const fullName =
      (window.kbAuth?.formatFullName && window.kbAuth.formatFullName(user)) ||
      user?.full_name ||
      user?.first_name ||
      "Resident";

    if (nameEl) nameEl.textContent = fullName;
    if (drawerName) drawerName.textContent = fullName;
    if (drawerEmail) drawerEmail.textContent = user?.email || "";

    const locParts = [
      user?.barangay_name,
      user?.street_purok,
      user?.city_name,
      user?.province_name,
    ].filter(Boolean);

    if (locEl) {
      locEl.textContent = locParts.length
        ? locParts.join(" · ")
        : "Update your barangay profile in the menu";
    }

    if (verifyPill) {
      const verified = Boolean(user?.is_verified || user?.status === "verified");
      verifyPill.textContent = verified ? "✓ Verified Resident" : "Pending Verification";
      verifyPill.classList.toggle("is-verified", verified);
    }

    applyBarangayLogo(user);
    applyUserAvatar(user);
    renderEmergencyContacts(user);
  }

  function syncViewAllButtons() {
    document.querySelectorAll("[data-view-all]").forEach((btn) => {
      const key = btn.dataset.viewAll;
      if (key === "services") {
        btn.textContent = "View All";
        return;
      }
      const isExpanded = Boolean(expandedSections[key]);
      btn.textContent = isExpanded ? "Show Less" : "View All";
      btn.setAttribute("aria-expanded", String(isExpanded));
    });
  }

  function renderCards() {
    const annGrid = $("res-announcements-grid");
    if (annGrid) {
      const items = expandedSections.announcements
        ? SAMPLE_ANNOUNCEMENTS
        : SAMPLE_ANNOUNCEMENTS.slice(0, 3);
      annGrid.innerHTML = items
        .map(
          (item) => `
            <article class="res-media-card">
              <div class="res-media-thumb ${item.tone}" aria-hidden="true">${item.icon}</div>
              <div class="res-media-body">
                <h3>${item.title}</h3>
                <p class="res-media-meta">${item.meta}</p>
              </div>
            </article>
          `
        )
        .join("");
    }

    const newsGrid = $("res-news-grid");
    if (newsGrid) {
      const isSplit = window.innerWidth > 1320;
      const limit = isSplit ? 3 : 4;
      const items = expandedSections.news ? SAMPLE_NEWS : SAMPLE_NEWS.slice(0, limit);
      newsGrid.innerHTML = items
        .map(
          (item) => `
            <article class="res-media-card">
              <div class="res-media-thumb ${item.tone}" aria-hidden="true">${item.icon}</div>
              <div class="res-media-body">
                <h3>${item.title}</h3>
                <p class="res-media-meta">${item.meta}</p>
              </div>
            </article>
          `
        )
        .join("");
    }

    const eventsRailList = $("res-events-rail-list");
    if (eventsRailList) {
      const sourceEvents = Array.isArray(liveEventsRail) && liveEventsRail.length ? liveEventsRail : SAMPLE_EVENTS;
      const items = expandedSections.events ? sourceEvents : sourceEvents.slice(0, 5);
      eventsRailList.innerHTML = items
        .map(
          (ev) => `
            <div class="res-event-rail-item" style="cursor:pointer;" data-open-events="1">
              <div class="res-event-date">
                <span class="res-event-month">${ev.month}</span>
                <span class="res-event-day">${ev.day}</span>
              </div>
              <div class="res-event-rail-info">
                <p class="res-event-rail-title">${ev.title}</p>
                <p class="res-event-rail-where">${ev.where}</p>
              </div>
            </div>
          `
        )
        .join("");

      eventsRailList.querySelectorAll("[data-open-events]").forEach((row) => {
        row.addEventListener("click", () => openEventProgramPage("events"));
      });
    }

    const accGrid = $("res-accomplishments-grid");
    if (accGrid) {
      const items = expandedSections.accomplishments
        ? SAMPLE_ACCOMPLISHMENTS
        : SAMPLE_ACCOMPLISHMENTS.slice(0, 4);
      accGrid.innerHTML = items
        .map(
          (item) => `
            <article class="res-media-card">
              <div class="res-media-thumb ${item.tone}" aria-hidden="true">
                ${item.icon}
                <span class="res-pill-tag">✓ ${item.badge}</span>
              </div>
              <div class="res-media-body">
                <h3>${item.title}</h3>
              </div>
            </article>
          `
        )
        .join("");
    }

    const transGrid = $("res-transparency-grid");
    if (transGrid) {
      const items = expandedSections.transparency
        ? SAMPLE_TRANSPARENCY
        : SAMPLE_TRANSPARENCY.slice(0, 4);
      transGrid.innerHTML = items
        .map(
          (row) => `
            <article class="res-transparency-card">
              <p class="res-transparency-label">${row.label}</p>
              <p class="res-transparency-value">${row.value}</p>
              <p class="res-transparency-sub">${row.sub}</p>
            </article>
          `
        )
        .join("");
    }

    const cachedUser = window.kbAuth?.getUser ? window.kbAuth.getUser() : null;
    renderEmergencyContacts(cachedUser);
    syncViewAllButtons();
  }

  function syncSidebarOffset() {
    const portal = $("residents-portal");
    const header = portal?.querySelector(".res-header");
    const subnav = portal?.querySelector(".res-subnav");
    if (!portal || !header || !subnav) return;

    const headerHeight = Math.round(header.offsetHeight);
    const subnavRect = subnav.getBoundingClientRect();
    const drawerTop = Math.max(0, Math.round(subnavRect.bottom));

    portal.style.setProperty("--res-header-offset", `${headerHeight + Math.round(subnav.offsetHeight)}px`);
    portal.style.setProperty("--res-drawer-top", `${drawerTop}px`);
  }

  function syncScrollLock(isOpen) {
    const lock = Boolean(isOpen) && window.innerWidth >= 1181;
    document.documentElement.classList.toggle("res-sidebar-scroll-lock", lock);
  }

  function setDrawerOpen(open) {
    syncSidebarOffset();
    const portal = $("residents-portal");
    const drawer = $("res-drawer");
    const backdrop = $("res-drawer-backdrop");
    const btn = $("res-drawer-open-btn");
    const isOpen = Boolean(open);

    if (btn) btn.setAttribute("aria-expanded", String(isOpen));
    syncScrollLock(isOpen);

    if (isOpen) {
      if (backdrop) backdrop.hidden = false;
      if (drawer) {
        drawer.hidden = false;
        requestAnimationFrame(() => {
          portal?.classList.add("res-sidebar-open");
        });
      }
    } else {
      portal?.classList.remove("res-sidebar-open");
      if (backdrop) backdrop.hidden = true;
      if (drawer) {
        window.setTimeout(() => {
          if (!portal?.classList.contains("res-sidebar-open")) {
            drawer.hidden = true;
          }
        }, 220);
      }
    }
  }

  function closeAllSubmenus(scopeEl) {
    const root = scopeEl || document;
    root.querySelectorAll("[data-submenu-group]").forEach((group) => {
      group.classList.remove("is-open");
      const toggle = group.querySelector("[data-submenu-toggle]");
      const panel = group.querySelector(".res-submenu-panel");
      if (toggle) toggle.setAttribute("aria-expanded", "false");
      if (panel) panel.hidden = true;
    });
  }

  function closeAllDropdowns() {
    clearTimeout(leaveTimer);
    document.querySelectorAll(".res-nav-dropdown").forEach((dd) => {
      const btn = dd.querySelector("[data-dropdown-btn]");
      const panel = dd.querySelector(".res-dropdown-panel");
      if (btn) btn.setAttribute("aria-expanded", "false");
      if (panel) panel.hidden = true;
      closeAllSubmenus(dd);
    });
  }

  function setDropdownOpen(name, open) {
    const dd = document.querySelector(`.res-nav-dropdown[data-dropdown="${name}"]`);
    if (!dd) return;
    const btn = dd.querySelector("[data-dropdown-btn]");
    const panel = dd.querySelector(".res-dropdown-panel");
    if (open) {
      closeAllDropdowns();
    }
    if (panel) panel.hidden = !open;
    if (btn) btn.setAttribute("aria-expanded", String(open));
    if (!open) closeAllSubmenus(dd);
  }

  function openSubmenuGroup(group) {
    clearTimeout(leaveTimer);
    const parentPanel = group.closest(".res-dropdown-panel");
    if (parentPanel) closeAllSubmenus(parentPanel);
    const toggle = group.querySelector("[data-submenu-toggle]");
    const panel = group.querySelector(".res-submenu-panel");
    group.classList.add("is-open");
    if (toggle) toggle.setAttribute("aria-expanded", "true");
    if (panel) panel.hidden = false;
  }

  function getDocsUrl() {
    const pathname = window.location.pathname || "/";
    const idx = pathname.indexOf("/frontend/");
    if (idx !== -1) {
      return `${window.location.origin}${pathname.slice(0, idx)}/frontend/residents/docs/docs.html`;
    }
    return `${window.location.origin}/frontend/residents/docs/docs.html`;
  }

  function getReportsUrl() {
    const pathname = window.location.pathname || "/";
    const idx = pathname.indexOf("/frontend/");
    if (idx !== -1) {
      return `${window.location.origin}${pathname.slice(0, idx)}/frontend/residents/reports/report.html`;
    }
    return `${window.location.origin}/frontend/residents/reports/report.html`;
  }

  function getHealthUrl() {
    const pathname = window.location.pathname || "/";
    const idx = pathname.indexOf("/frontend/");
    if (idx !== -1) {
      return `${window.location.origin}${pathname.slice(0, idx)}/frontend/residents/health/health.html`;
    }
    return `${window.location.origin}/frontend/residents/health/health.html`;
  }

  function getBookingUrl() {
    const pathname = window.location.pathname || "/";
    const idx = pathname.indexOf("/frontend/");
    if (idx !== -1) {
      return `${window.location.origin}${pathname.slice(0, idx)}/frontend/residents/booking/booking.html`;
    }
    return `${window.location.origin}/frontend/residents/booking/booking.html`;
  }

  function getLuponUrl() {
    const pathname = window.location.pathname || "/";
    const idx = pathname.indexOf("/frontend/");
    if (idx !== -1) {
      return `${window.location.origin}${pathname.slice(0, idx)}/frontend/residents/lupon/lupon.html`;
    }
    return `${window.location.origin}/frontend/residents/lupon/lupon.html`;
  }

  function getEventProgramUrl(tab = "events") {
    const safeTab = tab === "programs" ? "programs" : "events";
    const pathname = window.location.pathname || "/";
    const idx = pathname.indexOf("/frontend/");
    if (idx !== -1) {
      return `${window.location.origin}${pathname.slice(0, idx)}/frontend/residents/eventProgram/eventProgram.html?tab=${safeTab}`;
    }
    return `${window.location.origin}/frontend/residents/eventProgram/eventProgram.html?tab=${safeTab}`;
  }

  function getRegistrationsUrl(tab = "senior-pwd") {
    const safeTab = ["volunteer", "senior-pwd", "pet"].includes(tab) ? tab : "senior-pwd";
    const pathname = window.location.pathname || "/";
    const idx = pathname.indexOf("/frontend/");
    if (idx !== -1) {
      return `${window.location.origin}${pathname.slice(0, idx)}/frontend/residents/registrations/registrations.html?tab=${safeTab}`;
    }
    return `${window.location.origin}/frontend/residents/registrations/registrations.html?tab=${safeTab}`;
  }

  function openDocumentsDesk() {
    window.location.href = getDocsUrl();
  }

  function openIncidentReports() {
    window.location.href = getReportsUrl();
  }

  function openHealthPage() {
    window.location.href = getHealthUrl();
  }

  function openBookingPage() {
    window.location.href = getBookingUrl();
  }

  function openLuponPage() {
    window.location.href = getLuponUrl();
  }

  function openEventProgramPage(tab = "events") {
    window.location.href = getEventProgramUrl(tab);
  }

  function openRegistrationsPage(tab = "senior-pwd") {
    window.location.href = getRegistrationsUrl(tab);
  }

  function handleServiceClick(key) {
    if (key === "documents") {
      openDocumentsDesk();
      return;
    }
    if (key === "incident") {
      openIncidentReports();
      return;
    }
    if (key === "health") {
      openHealthPage();
      return;
    }
    if (key === "facility") {
      openBookingPage();
      return;
    }
    if (key === "lupon") {
      openLuponPage();
      return;
    }
    showToast("Opening Service page...");
  }

  function handleCommunityClick(key, regTab) {
    if (key === "events") {
      openEventProgramPage("events");
      return;
    }
    if (key === "programs") {
      openEventProgramPage("programs");
      return;
    }
    if (key === "registrations") {
      openRegistrationsPage(regTab || "senior-pwd");
      return;
    }
    showToast("Opening Community page...");
  }

  function handleSafetyClick(key) {
    if (key === "sos") {
      openIncidentReports();
      return;
    }
    const labels = {
      alerts: "Instant Alerts & Emergency Advisories",
    };
    showToast(`Opening ${labels[key] || "Public Safety"} page...`);
  }

  window.initResidentsPage = function () {
    document.body.classList.remove("auth-active-mode", "demo-active-mode", "officials-active-mode");
    document.body.classList.add("residents-active-mode");

    const portal = $("residents-portal");
    if (!portal) return;

    portal.classList.remove("res-sidebar-open");
    syncScrollLock(false);
    if ($("res-drawer")) $("res-drawer").hidden = true;
    if ($("res-drawer-backdrop")) $("res-drawer-backdrop").hidden = true;
    if ($("res-drawer-open-btn")) $("res-drawer-open-btn").setAttribute("aria-expanded", "false");

    const cachedUser = window.kbAuth?.getUser ? window.kbAuth.getUser() : null;
    window.kbCurrentUser = cachedUser || null;
    populateUserHeader(cachedUser);
    renderCards();
    syncSidebarOffset();
    refreshEventsRailFromApi(cachedUser);

    if (window.kbAuth?.refreshUser) {
      window.kbAuth.refreshUser().then((freshUser) => {
        if (!freshUser) return;
        window.kbCurrentUser = freshUser;
        populateUserHeader(freshUser);
        renderEmergencyContacts(freshUser);
        refreshEventsRailFromApi(freshUser);
      });
    }

    if (portal.dataset.ready === "1") return;
    portal.dataset.ready = "1";

    window.addEventListener("kb:profile-updated", (e) => {
      const updated = e.detail || window.kbCurrentUser || null;
      window.kbCurrentUser = updated;
      populateUserHeader(updated);
      renderEmergencyContacts(updated);
    });

    document.querySelectorAll("[data-view-all]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.viewAll;
        if (key === "services") {
          setDropdownOpen("services", true);
          showToast("All 5 Barangay Services are shown.");
          return;
        }
        expandedSections[key] = !expandedSections[key];
        renderCards();
        showToast(expandedSections[key] ? `Showing all ${key}.` : `Showing compact ${key}.`);
      });
    });

    document.querySelectorAll("[data-dropdown-btn]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const name = btn.dataset.dropdownBtn;
        const dd = btn.closest(".res-nav-dropdown");
        const panel = dd?.querySelector(".res-dropdown-panel");
        const isOpen = panel && !panel.hidden;
        setDropdownOpen(name, !isOpen);
      });
    });

    document.querySelectorAll("[data-submenu-group]").forEach((group) => {
      const toggle = group.querySelector("[data-submenu-toggle]");
      const panel = group.querySelector(".res-submenu-panel");
      if (!toggle || !panel) return;

      toggle.addEventListener("click", (e) => {
        e.stopPropagation();
        const isOpen = !panel.hidden;
        if (isOpen) {
          closeAllSubmenus(group.parentElement);
        } else {
          openSubmenuGroup(group);
        }
      });

      group.addEventListener("mouseenter", () => {
        if (window.matchMedia("(hover: hover) and (min-width: 861px)").matches) {
          openSubmenuGroup(group);
        }
      });

      group.addEventListener("mouseleave", () => {
        if (window.matchMedia("(hover: hover) and (min-width: 861px)").matches) {
          clearTimeout(leaveTimer);
          leaveTimer = setTimeout(() => {
            group.classList.remove("is-open");
            toggle.setAttribute("aria-expanded", "false");
            panel.hidden = true;
          }, 160);
        }
      });
    });

    document.querySelectorAll("[data-service]").forEach((btn) => {
      btn.addEventListener("click", () => {
        closeAllDropdowns();
        handleServiceClick(btn.dataset.service);
      });
    });

    document.querySelectorAll("[data-community]").forEach((btn) => {
      btn.addEventListener("click", () => {
        closeAllDropdowns();
        handleCommunityClick(btn.dataset.community, btn.dataset.registrationTab);
      });
    });

    document.querySelectorAll("[data-registration-tab]").forEach((btn) => {
      if (btn.hasAttribute("data-community")) return;
      btn.addEventListener("click", () => {
        closeAllDropdowns();
        openRegistrationsPage(btn.dataset.registrationTab);
      });
    });

    document.querySelectorAll("[data-safety]").forEach((btn) => {
      btn.addEventListener("click", () => {
        closeAllDropdowns();
        handleSafetyClick(btn.dataset.safety);
      });
    });

    $("res-transparency-link")?.addEventListener("click", (e) => {
      e.preventDefault();
      $("res-transparency-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
      showToast("Transparency Board summary below.");
    });

    $("res-copy-hotlines-btn")?.addEventListener("click", () => {
      const text = PLACEHOLDER_HOTLINES.map((h) => `${h.label}: ${h.number}`).join("\n");
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(text).then(
          () => showToast("Emergency hotlines copied."),
          () => showToast("Unable to copy automatically.")
        );
      } else {
        showToast("Hotlines ready for manual copy.");
      }
    });

    $("res-drawer-open-btn")?.addEventListener("click", () => {
      const isOpen = portal.classList.contains("res-sidebar-open");
      setDrawerOpen(!isOpen);
    });
    $("res-drawer-close-btn")?.addEventListener("click", () => setDrawerOpen(false));
    $("res-drawer-backdrop")?.addEventListener("click", () => setDrawerOpen(false));

    $("res-action-profile")?.addEventListener("click", () => {
      setDrawerOpen(false);
      openResidentProfileModal();
    });
    $("res-action-requests")?.addEventListener("click", () => {
      setDrawerOpen(false);
      openDocumentsDesk();
    });
    $("res-action-reports")?.addEventListener("click", () => {
      setDrawerOpen(false);
      openIncidentReports();
    });
    $("res-action-suggestions")?.addEventListener("click", () => {
      setDrawerOpen(false);
      window.location.href = `${getEventProgramUrl("events")}#ep-qa-form`;
    });

    $("res-logout-btn")?.addEventListener("click", () => {
      setDrawerOpen(false);
      syncScrollLock(false);
      window.kbCurrentUser = null;
      document.body.classList.remove("residents-active-mode");
      if (window.kbAuth?.logout) {
        window.kbAuth.logout("auth/login");
      } else {
        location.hash = "auth/login";
      }
    });

    $("res-ai-fab")?.addEventListener("click", () => {
      showToast("KaBarangay 24/7 AI Assistant will be wired in T-14.");
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".res-nav-dropdown")) {
        closeAllDropdowns();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        setDrawerOpen(false);
        closeAllDropdowns();
      }
    });

    if (!viewportBound) {
      viewportBound = true;
      window.addEventListener("scroll", syncSidebarOffset, { passive: true });
      window.addEventListener(
        "resize",
        () => {
          syncSidebarOffset();
          syncScrollLock(portal.classList.contains("res-sidebar-open"));
          renderCards();
        },
        { passive: true }
      );
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      if ($("residents-portal")) window.initResidentsPage();
    });
  } else if ($("residents-portal")) {
    window.initResidentsPage();
  }
})();