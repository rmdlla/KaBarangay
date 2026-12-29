(function () {
  const API_ORIGIN = "http://127.0.0.1:8000";
  const BRGY_LOGO_KEY = "kb_barangay_logo_url";
  const DRAFT_KEY = "kb_incident_draft_v1";
  const $ = (id) => document.getElementById(id);

  const CATEGORIES = [
    { id: "infrastructure", label: "Infrastructure & Roads", icon: "🚧", unit: "Brgy. Engineering / Infra", desc: "Lubak, sirang streetlight, baradong drainage, sirang bangketa." },
    { id: "peace", label: "Peace & Order / Safety", icon: "🛡️", unit: "Brgy. Tanod / Lupon", desc: "Maingay/curfew, away/disturbance, illegal parking." },
    { id: "cleanliness", label: "Cleanliness & Environment", icon: "🧹", unit: "Sanitation Committee", desc: "Tambak na basura, illegal dumping, amoy/drainage leak." },
    { id: "hazard", label: "Public Hazard / Emergency", icon: "⚠️", unit: "BDRRMC / Quick Response", desc: "Natumbang puno, nakalawit na wire, baha, hazard alert." },
    { id: "health", label: "Stray Animals / Health", icon: "🏥", unit: "Health Committee", desc: "Gala na aso/pusa, stagnant water (dengue risk), sanitation." },
  ];

  const QUICK_TAGS = [
    { text: "Sirang streetlight", cat: "infrastructure" },
    { text: "Baradong kanal / drainage", cat: "infrastructure" },
    { text: "Tambak na basura", cat: "cleanliness" },
    { text: "Maingay / videoke lampas curfew", cat: "peace" },
    { text: "Illegal parking", cat: "peace" },
    { text: "Nakalawit na wire / hazard", cat: "hazard" },
    { text: "Gala na aso / pusa", cat: "health" },
  ];

  const PLACEHOLDER_BEFORE = "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='400' height='240'><rect width='100%' height='100%' fill='#e2e8f0'/><text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' fill='#475569' font-family='sans-serif' font-size='18' font-weight='700'>BEFORE PHOTO</text></svg>`);
  const PLACEHOLDER_AFTER = "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='400' height='240'><rect width='100%' height='100%' fill='#d1fae5'/><text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' fill='#065f46' font-family='sans-serif' font-size='18' font-weight='700'>AFTER PHOTO (FIXED)</text></svg>`);

  const BASE_LAT = 14.0693;
  const BASE_LNG = 121.3256;

  let myReports = [];
  let publicReports = [];
  let patrolUnits = [];
  let currentUser = null;
  let activeTab = "mine";
  let selectedActiveRef = null;
  let pendingCancelRef = null;
  let pendingProofRef = null;
  let selectedRating = 0;
  let attachedCoords = null;
  let uploadedPhotoFiles = [];
  let uploadedPhotoUrls = [];
  let mapInstance = null;
  let mapLayerGroup = null;
  let toastTimer = null;

  function escapeHtml(v) {
    return String(v || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function resolveAssetUrl(url) {
    const raw = String(url || "").trim();
    if (!raw) return "";
    if (/^(https?:\/\/|blob:|data:)/i.test(raw)) return raw;
    if (raw.startsWith("/")) return `${API_ORIGIN}${raw}`;
    return `${API_ORIGIN}/${raw}`;
  }

  function getAuthToken() {
    const keys = ["kb_access_token", "access_token", "token", "kb_token"];
    for (const k of keys) {
      try {
        const v = localStorage.getItem(k) || sessionStorage.getItem(k);
        if (v) return v;
      } catch (_) {}
    }
    if (window.kbAuth?.getToken) return window.kbAuth.getToken();
    return "";
  }

  async function apiFetch(path, options = {}) {
    const headers = new Headers(options.headers || {});
    const token = getAuthToken();
    if (token && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    const res = await fetch(`${API_ORIGIN}${path}`, {
      ...options,
      headers,
    });
    if (!res.ok) {
      let detail = `Request failed (${res.status})`;
      try {
        const err = await res.json();
        if (err?.detail) detail = typeof err.detail === "string" ? err.detail : JSON.stringify(err.detail);
      } catch (_) {}
      const error = new Error(detail);
      error.status = res.status;
      throw error;
    }
    if (res.status === 204) return null;
    return res.json();
  }

  function showToast(msg) {
    const el = $("rep-toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2800);
  }

  function getCategory(id) {
    return CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];
  }

  function getActiveReports() {
    return myReports.filter((r) => ["submitted", "acknowledged", "assigned", "in_progress", "resolved"].includes(r.status));
  }

  function getDashboardUrl() {
    const p = window.location.pathname || "/";
    const idx = p.indexOf("/frontend/");
    return idx !== -1
      ? `${window.location.origin}${p.slice(0, idx)}/frontend/index.html#residents`
      : `${window.location.origin}/frontend/index.html#residents`;
  }

  function formatDateShort(iso) {
    if (!iso) return "Pending";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }

  function formatDateFull(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  function buildSteps(r) {
    const s = r.status;
    const rankMap = { submitted: 0, acknowledged: 1, assigned: 1, in_progress: 2, resolved: 3, closed: 4, cancelled: -1 };
    const curRank = rankMap[s] ?? 0;
    const defs = [
      { key: "submitted", label: "Submitted", ts: r.submitted_at },
      { key: "assigned", label: "Assigned", ts: r.acknowledged_at },
      { key: "in_progress", label: "In Progress", ts: r.in_progress_at },
      { key: "resolved", label: "Resolved", ts: r.resolved_at },
      { key: "closed", label: "Closed", ts: r.closed_at },
    ];
    return defs.map((d, idx) => {
      let state = "pending";
      if (idx < curRank || s === "closed") state = "done";
      else if (idx === curRank) state = s === "closed" ? "done" : "current";
      let dateLabel = d.ts ? formatDateShort(d.ts) : "Pending";
      if (d.key === "resolved" && s === "resolved") dateLabel = "Verify Now";
      if (d.key === "closed" && s === "resolved") dateLabel = `Auto ${r.auto_confirm_hours || 48}h`;
      if (d.key === "in_progress" && s === "in_progress" && (r.reopen_count || 0) > 0) dateLabel = "Re-checking";
      return { label: d.label, date: dateLabel, state };
    });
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

  async function hydrateAuthUser() {
    let user = null;
    try {
      user = await apiFetch("/api/users/me");
    } catch (_) {
      user = window.kbAuth?.getUser ? window.kbAuth.getUser() : null;
    }
    currentUser = user;

    const fullName =
      user?.full_name ||
      [user?.first_name, user?.middle_name, user?.last_name, user?.suffix].filter(Boolean).join(" ") ||
      "Resident";

    if ($("rep-user-name")) $("rep-user-name").textContent = `${fullName}!`;

    const avatarImg = $("rep-user-avatar-img");
    const avatarInitials = $("rep-user-avatar-initials");
    const avatarUrl = resolveAssetUrl(user?.avatar_url);
    if (avatarImg && avatarInitials) {
      if (avatarUrl) {
        avatarImg.src = avatarUrl;
        avatarImg.hidden = false;
        avatarInitials.hidden = true;
        avatarImg.onerror = () => {
          avatarImg.hidden = true;
          avatarInitials.hidden = false;
          avatarInitials.textContent = getInitials(user);
        };
      } else {
        avatarImg.hidden = true;
        avatarInitials.hidden = false;
        avatarInitials.textContent = getInitials(user);
      }
    }

    const purok = user?.street_purok || user?.barangay_name || "Purok 3";
    const statusLabel = user?.status === "active" ? "Verified" : "Resident";
    if ($("rep-user-meta")) $("rep-user-meta").textContent = `(${purok} · ${statusLabel})`;

    if ($("rep-name-input")) $("rep-name-input").value = fullName;
    if ($("rep-mobile-input")) $("rep-mobile-input").value = user?.mobile_number || user?.contact_number || "";

    let logoUrl = user?.barangay_logo_url || "";
    if (!logoUrl) {
      try { logoUrl = localStorage.getItem(BRGY_LOGO_KEY) || ""; } catch (_) {}
    }
    const img = $("rep-barangay-logo");
    const fb = $("rep-barangay-logo-fallback");
    if (logoUrl && img && fb) {
      img.src = resolveAssetUrl(logoUrl);
      img.hidden = false;
      fb.style.display = "none";
      img.onerror = () => {
        img.hidden = true;
        fb.style.display = "inline-flex";
      };
    }
  }

  async function loadMyReports() {
    const data = await apiFetch("/api/incidents/me");
    myReports = Array.isArray(data?.items) ? data.items : [];
    const active = getActiveReports();
    if (!active.some((r) => r.reference_code === selectedActiveRef)) {
      selectedActiveRef = active[0]?.reference_code || null;
    }
  }

  async function loadPublicReports() {
    const purok = $("rep-public-purok-filter")?.value || "";
    const category = $("rep-public-cat-filter")?.value || "";
    const params = new URLSearchParams();
    if (purok) params.set("purok", purok);
    if (category) params.set("category", category);
    const qs = params.toString() ? `?${params.toString()}` : "";
    const data = await apiFetch(`/api/incidents/public${qs}`);
    publicReports = Array.isArray(data) ? data : [];
  }

  async function loadPatrolUnits() {
    const refLat = attachedCoords?.lat ?? BASE_LAT;
    const refLng = attachedCoords?.lng ?? BASE_LNG;
    const data = await apiFetch(`/api/incidents/patrol/live?lat=${encodeURIComponent(refLat)}&lng=${encodeURIComponent(refLng)}`);
    patrolUnits = Array.isArray(data) ? data : [];
  }

  function renderKpisAndActive() {
    const active = getActiveReports();
    const inProg = myReports.filter((r) => r.status === "in_progress" || r.status === "acknowledged" || r.status === "assigned");
    const done = myReports.filter((r) => r.status === "resolved" || r.status === "closed");

    if ($("rep-mine-count")) $("rep-mine-count").textContent = String(myReports.length);
    if ($("rep-kpi-open")) $("rep-kpi-open").textContent = `${active.length} Active / Open`;
    if ($("rep-kpi-progress")) $("rep-kpi-progress").textContent = `${inProg.length} In Progress / Dispatched`;
    if ($("rep-kpi-resolved")) $("rep-kpi-resolved").textContent = `${done.length} Resolved / Closed`;

    const card = $("rep-active-card");
    if (!card) return;
    if (!active.length) {
      card.hidden = true;
      return;
    }

    card.hidden = false;
    const idx = Math.max(0, active.findIndex((r) => r.reference_code === selectedActiveRef));
    const cur = active[idx] || active[0];
    selectedActiveRef = cur.reference_code;
    const cat = getCategory(cur.category);

    $("rep-active-cat").textContent = cat.label;
    $("rep-active-urgency").textContent = cur.urgency;
    $("rep-active-urgency").classList.toggle("is-high", cur.urgency === "High");
    $("rep-active-anon").hidden = !cur.is_anonymous;
    $("rep-active-title").textContent = `Active Report: ${cur.title}`;
    $("rep-active-ref").innerHTML = `Ref: <strong>${escapeHtml(cur.reference_code)}</strong> · ${escapeHtml(cur.purok)} · Submitted: ${escapeHtml(formatDateFull(cur.submitted_at))}`;
    $("rep-active-landmark").textContent = `Landmark: ${cur.landmark}`;
    $("rep-evidence-ref").textContent = cur.reference_code;
    $("rep-evidence-unit").textContent = `Assigned: ${cur.assigned_unit}`;

    const badgeMap = {
      submitted: "● SUBMITTED",
      acknowledged: "● ASSIGNED",
      assigned: "● ASSIGNED",
      in_progress: "● IN PROGRESS / DISPATCHED",
      resolved: "● RESOLVED · VERIFY",
    };
    $("rep-active-badge").textContent = badgeMap[cur.status] || "● ACTIVE";

    const photo = $("rep-active-photo");
    const ph = $("rep-active-photo-placeholder");
    const firstPhoto = cur.photos?.[0]?.storage_path ? resolveAssetUrl(cur.photos[0].storage_path) : "";
    if (firstPhoto) {
      photo.src = firstPhoto;
      photo.hidden = false;
      ph.hidden = true;
    } else {
      photo.hidden = true;
      ph.hidden = false;
    }

    $("rep-cancel-active-btn").hidden = cur.status !== "submitted";
    const autoBox = $("rep-autoconfirm-box");
    autoBox.hidden = cur.status !== "resolved";
    if (cur.status === "resolved") {
      $("rep-autoconfirm-text").textContent = `Auto-confirms in ${cur.auto_confirm_hours || 48} hours if no response. I-compare ang Before & After photo.`;
    }

    const steps = buildSteps(cur);
    $("rep-stepper").innerHTML = steps.map((s) => {
      const cls = s.state === "done" ? "is-done" : s.state === "current" ? "is-current" : "";
      return `<li class="${cls}"><span class="rep-step-dot">${s.state === "done" ? "✓" : ""}</span><strong>${escapeHtml(s.label)}</strong><small>${escapeHtml(s.date)}</small></li>`;
    }).join("");

    const sw = $("rep-active-switcher");
    if (active.length > 1) {
      sw.hidden = false;
      const dots = active.map((r, i) => `<button type="button" class="rep-pager-dot ${r.reference_code === cur.reference_code ? "is-selected" : ""}" data-ref="${escapeHtml(r.reference_code)}" aria-label="Report ${i + 1}"></button>`).join("");
      sw.innerHTML = `<button type="button" class="rep-pager-arrow" id="rep-prev-btn">&lsaquo;</button><div class="rep-pager-dots">${dots}</div><button type="button" class="rep-pager-arrow" id="rep-next-btn">&rsaquo;</button>`;
      $("rep-prev-btn").onclick = () => { selectedActiveRef = active[(idx - 1 + active.length) % active.length].reference_code; renderKpisAndActive(); };
      $("rep-next-btn").onclick = () => { selectedActiveRef = active[(idx + 1) % active.length].reference_code; renderKpisAndActive(); };
      sw.querySelectorAll("[data-ref]").forEach((b) => {
        b.onclick = () => { selectedActiveRef = b.dataset.ref; renderKpisAndActive(); };
      });
    } else {
      sw.hidden = true;
    }
  }

  function renderCategories() {
    $("rep-cat-grid").innerHTML = CATEGORIES.map((c) => `
      <article class="rep-cat-card">
        <div>
          <span class="rep-cat-icon">${c.icon}</span>
          <h3>${escapeHtml(c.label)}</h3>
          <p>${escapeHtml(c.desc)}</p>
        </div>
        <button type="button" class="rep-primary-btn rep-btn-full" data-open-cat="${c.id}">Report This →</button>
      </article>
    `).join("");

    $("rep-cat-grid").querySelectorAll("[data-open-cat]").forEach((btn) => {
      btn.onclick = () => openReportModal(btn.dataset.openCat);
    });
  }

  function renderPublicFeed() {
    const container = $("rep-public-list");
    if (!publicReports.length) {
      container.innerHTML = `<p class="rep-public-note">No public reports matching your filter.</p>`;
      return;
    }

    container.innerHTML = publicReports.map((r) => {
      const cat = getCategory(r.category);
      const isUp = Boolean(r.confirmed_by_me);
      const count = r.confirmations_count || 0;
      const reporter = r.reporter_display || "Anonymous Resident";
      return `
        <article class="rep-public-card">
          <div>
            <p class="rep-public-meta">${escapeHtml(r.reference_code)} · ${escapeHtml(r.purok)} · ${escapeHtml(cat.label)} · By: <strong>${escapeHtml(reporter)}</strong> · Status: <strong>${escapeHtml(r.status.replace("_", " ").toUpperCase())}</strong></p>
            <h3>${escapeHtml(r.title)}</h3>
            <p class="rep-public-desc">${escapeHtml(r.description)}</p>
          </div>
          <button type="button" class="rep-upvote-btn ${isUp ? "is-confirmed" : ""}" data-upvote-ref="${escapeHtml(r.reference_code)}">
            ${isUp ? "✓ Confirmed" : "+1 Confirm"} (${count})
          </button>
        </article>
      `;
    }).join("");

    container.querySelectorAll("[data-upvote-ref]").forEach((btn) => {
      btn.onclick = () => toggleUpvote(btn.dataset.upvoteRef);
    });
  }

  async function toggleUpvote(ref) {
    try {
      await apiFetch(`/api/incidents/${encodeURIComponent(ref)}/upvote`, { method: "POST" });
      await loadPublicReports();
      renderPublicFeed();
      showToast(`Updated confirmation for ${ref}.`);
    } catch (err) {
      showToast(err.message || "Unable to update confirmation.");
    }
  }

  function renderHistory() {
    const past = myReports.filter((r) => r.status === "closed" || r.status === "cancelled");
    if ($("rep-history-count")) $("rep-history-count").textContent = String(past.length);
    const el = $("rep-rail-history");
    if (!past.length) {
      el.innerHTML = `<small class="rep-count-label">No closed or cancelled reports yet.</small>`;
      return;
    }
    el.innerHTML = past.map((r) => `
      <div class="rep-history-row">
        <p>● ${escapeHtml(r.reference_code)} · ${escapeHtml(r.title)}</p>
        <small>${r.status === "cancelled" ? `Cancelled · ${escapeHtml(r.cancel_reason || "")}` : `${r.auto_confirmed ? "Auto-Closed" : "Closed"} · ${escapeHtml(formatDateFull(r.closed_at || r.submitted_at))}`}</small>
      </div>
    `).join("");
  }

  function roleColor(roleLabel) {
    const r = String(roleLabel || "").toLowerCase();
    if (r.includes("kapitan")) return "#d97706";
    if (r.includes("kagawad")) return "#0f766e";
    return "#2563eb";
  }

  function initOrUpdateMap() {
    if (typeof L === "undefined") return;
    if (!mapInstance) {
      mapInstance = L.map("rep-leaflet-map").setView([BASE_LAT, BASE_LNG], 16);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
      }).addTo(mapInstance);
      mapLayerGroup = L.layerGroup().addTo(mapInstance);
    }

    mapLayerGroup.clearLayers();
    patrolUnits.forEach((u) => {
      L.circleMarker([u.latitude, u.longitude], { radius: 9, fillColor: roleColor(u.role_label), color: "#fff", weight: 2, fillOpacity: 1 })
        .bindPopup(`<strong>${escapeHtml(u.display_name)}</strong><br/>${escapeHtml(u.role_label)} · ${escapeHtml(u.purok_area)}`)
        .addTo(mapLayerGroup);
    });

    publicReports.forEach((r) => {
      if (r.latitude == null || r.longitude == null) return;
      L.circleMarker([r.latitude, r.longitude], { radius: 7, fillColor: "#dc2626", color: "#fff", weight: 2, fillOpacity: 0.9 })
        .bindPopup(`<strong>${escapeHtml(r.reference_code)}</strong><br/>${escapeHtml(r.title)} (${escapeHtml(r.purok)})`)
        .addTo(mapLayerGroup);
    });

    const nearestEl = $("rep-nearest-list");
    if (!patrolUnits.length) {
      nearestEl.innerHTML = `<small class="rep-count-label">No active on-duty patrol units within the last 15 minutes.</small>`;
    } else {
      nearestEl.innerHTML = patrolUnits.map((u) => `
        <div class="rep-nearest-item">
          <strong>${escapeHtml(u.display_name)}</strong>
          <small>${escapeHtml(u.role_label)} · ${u.distance_meters != null ? `~${u.distance_meters}m away · ` : ""}${escapeHtml(u.purok_area)}</small>
        </div>
      `).join("");
    }

    setTimeout(() => mapInstance.invalidateSize(), 120);
  }

  async function refreshAllData() {
    try {
      await loadMyReports();
      renderKpisAndActive();
      renderHistory();
      if (activeTab === "public") {
        await loadPublicReports();
        renderPublicFeed();
      } else if (activeTab === "map") {
        await Promise.all([loadPatrolUnits(), loadPublicReports()]);
        initOrUpdateMap();
      }
    } catch (_) {}
  }

  async function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll("[data-rep-tab]").forEach((b) => b.classList.toggle("is-active", b.dataset.repTab === tab));
    $("rep-panel-mine").hidden = tab !== "mine";
    $("rep-panel-public").hidden = tab !== "public";
    $("rep-panel-map").hidden = tab !== "map";
    if (tab === "mine") {
      try {
        await loadMyReports();
        renderKpisAndActive();
        renderHistory();
      } catch (err) {
        showToast(err.message || "Failed to load your reports.");
      }
    }
    if (tab === "public") {
      try {
        await loadPublicReports();
        renderPublicFeed();
      } catch (err) {
        showToast(err.message || "Failed to load public feed.");
      }
    }
    if (tab === "map") {
      try {
        await Promise.all([loadPatrolUnits(), loadPublicReports()]);
        initOrUpdateMap();
      } catch (err) {
        showToast(err.message || "Failed to load patrol map.");
      }
    }
  }

  function checkNearMeDuplicate() {
    const purok = $("rep-purok-select")?.value;
    const cat = $("rep-cat-select")?.value;
    const dup = publicReports.find((r) => r.status !== "closed" && r.purok === purok && r.category === cat);
    const box = $("rep-dup-alert");
    if (dup) {
      box.hidden = false;
      $("rep-dup-text").textContent = `May open report na sa ${purok}: "${dup.title}" (${dup.reference_code}). Gusto mo bang i-confirm na lang (+1)?`;
      $("rep-dup-confirm-btn").onclick = async () => {
        await toggleUpvote(dup.reference_code);
        closeReportModal();
        switchTab("public");
      };
    } else {
      box.hidden = true;
    }
  }

  async function openReportModal(presetCat) {
    if (getActiveReports().length >= 3) {
      showToast("Naabot mo na ang limit na 3 active reports. Hintayin munang ma-close ang isa.");
      return;
    }
    const sel = $("rep-cat-select");
    sel.innerHTML = CATEGORIES.map((c) => `<option value="${c.id}">${c.label}</option>`).join("");
    if (presetCat) sel.value = presetCat;

    $("rep-quicktags").innerHTML = QUICK_TAGS.map((t) => `<button type="button" class="rep-chip-btn" data-tag="${escapeHtml(t.text)}" data-cat="${t.cat}">${escapeHtml(t.text)}</button>`).join("");
    $("rep-quicktags").querySelectorAll(".rep-chip-btn").forEach((b) => {
      b.onclick = () => {
        $("rep-title-input").value = b.dataset.tag;
        $("rep-cat-select").value = b.dataset.cat;
        $("rep-hazard-note").hidden = b.dataset.cat !== "hazard";
        checkNearMeDuplicate();
      };
    });

    try {
      const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
      if (d) {
        if (d.title) $("rep-title-input").value = d.title;
        if (d.desc) $("rep-desc-input").value = d.desc;
        if (d.landmark) $("rep-landmark-input").value = d.landmark;
      }
    } catch (_) {}

    $("rep-hazard-note").hidden = sel.value !== "hazard";
    uploadedPhotoFiles = [];
    uploadedPhotoUrls = [];
    $("rep-photo-previews").innerHTML = "";
    try { await loadPublicReports(); } catch (_) {}
    checkNearMeDuplicate();
    $("rep-modal-backdrop").hidden = false;
  }

  function closeReportModal() { $("rep-modal-backdrop").hidden = true; }

  function openProofModal(req) {
    pendingProofRef = req.reference_code;
    selectedRating = 0;
    const beforeSrc = req.photos?.[0]?.storage_path ? resolveAssetUrl(req.photos[0].storage_path) : PLACEHOLDER_BEFORE;
    const afterSrc = req.resolution_photo_url ? resolveAssetUrl(req.resolution_photo_url) : PLACEHOLDER_AFTER;
    $("rep-proof-before-img").src = beforeSrc;
    $("rep-proof-after-img").src = afterSrc;
    $("rep-proof-note").textContent = req.resolution_note || "Naayos na ng Barangay team. Paki-verify kung okay na.";
    $("rep-stars").querySelectorAll("button").forEach((b) => b.classList.remove("is-lit"));
    $("rep-proof-modal-backdrop").hidden = false;
  }

  function bindEvents() {
    const dash = getDashboardUrl();
    $("rep-back-home-link").href = dash;
    $("rep-logo-home-link").href = dash;

    document.querySelectorAll("[data-rep-tab]").forEach((b) => { b.onclick = () => switchTab(b.dataset.repTab); });
    document.querySelectorAll("[data-rep-tab-jump]").forEach((b) => { b.onclick = () => switchTab(b.dataset.repTabJump); });

    $("rep-open-modal-btn").onclick = () => openReportModal();
    $("rep-modal-close").onclick = closeReportModal;
    $("rep-modal-backdrop").onclick = (e) => { if (e.target === $("rep-modal-backdrop")) closeReportModal(); };

    $("rep-cat-select").onchange = () => {
      $("rep-hazard-note").hidden = $("rep-cat-select").value !== "hazard";
      checkNearMeDuplicate();
    };
    $("rep-purok-select").onchange = checkNearMeDuplicate;

    $("rep-gps-btn").onclick = () => {
      if (!navigator.geolocation) {
        $("rep-gps-status").textContent = "GPS not supported in this browser.";
        return;
      }
      $("rep-gps-status").textContent = "Getting location...";
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          attachedCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          $("rep-gps-status").textContent = `Pinned: ${attachedCoords.lat.toFixed(5)}, ${attachedCoords.lng.toFixed(5)}`;
        },
        () => { $("rep-gps-status").textContent = "Could not get GPS. Please use landmark."; }
      );
    };

    $("rep-voice-btn").onclick = () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { showToast("Voice-to-text is not supported in this browser."); return; }
      const rec = new SR();
      rec.lang = "fil-PH";
      rec.onresult = (e) => {
        const text = e.results[0][0].transcript;
        $("rep-desc-input").value = ($("rep-desc-input").value + " " + text).trim();
      };
      rec.start();
      showToast("Listening...");
    };

    $("rep-photos-input").onchange = (e) => {
      const files = Array.from(e.target.files || []).slice(0, 3);
      uploadedPhotoFiles = files;
      uploadedPhotoUrls = [];
      const wrap = $("rep-photo-previews");
      wrap.innerHTML = "";
      files.forEach((f) => {
        const reader = new FileReader();
        reader.onload = (ev) => {
          uploadedPhotoUrls.push(ev.target.result);
          const img = document.createElement("img");
          img.src = ev.target.result;
          wrap.appendChild(img);
        };
        reader.readAsDataURL(f);
      });
    };

    $("rep-save-draft-btn").onclick = () => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({
          title: $("rep-title-input").value,
          desc: $("rep-desc-input").value,
          landmark: $("rep-landmark-input").value,
        }));
      } catch (_) {}
      showToast("Draft saved locally.");
    };

    $("rep-report-form").onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData();
      fd.append("category", $("rep-cat-select").value);
      fd.append("title", $("rep-title-input").value.trim());
      fd.append("description", $("rep-desc-input").value.trim());
      fd.append("urgency", $("rep-urgency-select").value);
      fd.append("purok", $("rep-purok-select").value);
      fd.append("landmark", $("rep-landmark-input").value.trim());
      fd.append("is_anonymous", String($("rep-anon-check").checked));
      if ($("rep-name-input").value.trim()) fd.append("reporter_name", $("rep-name-input").value.trim());
      if ($("rep-mobile-input").value.trim()) fd.append("mobile_number", $("rep-mobile-input").value.trim());
      if ($("rep-observed-input").value) fd.append("observed_at", new Date($("rep-observed-input").value).toISOString());
      if (attachedCoords) {
        fd.append("latitude", String(attachedCoords.lat));
        fd.append("longitude", String(attachedCoords.lng));
      }
      uploadedPhotoFiles.slice(0, 3).forEach((file) => fd.append("photos", file));

      try {
        const created = await apiFetch("/api/incidents", { method: "POST", body: fd });
        selectedActiveRef = created.reference_code;
        try { localStorage.removeItem(DRAFT_KEY); } catch (_) {}
        await loadMyReports();
        renderKpisAndActive();
        renderHistory();
        closeReportModal();
        showToast(`Submitted ${created.reference_code}!`);
      } catch (err) {
        showToast(err.message || "Failed to submit report.");
      }
    };

    $("rep-share-gc-btn").onclick = () => {
      const cur = getActiveReports().find((r) => r.reference_code === selectedActiveRef);
      if (!cur) return;
      const txt = `Reported na po: ${cur.title} (${cur.purok}) · Ref: ${cur.reference_code} · Status: ${cur.status.replace("_", " ").toUpperCase()}`;
      navigator.clipboard?.writeText(txt).then(() => showToast("Copied Purok GC summary!"));
    };

    $("rep-cancel-active-btn").onclick = () => {
      const cur = getActiveReports().find((r) => r.reference_code === selectedActiveRef);
      if (!cur) return;
      pendingCancelRef = cur.reference_code;
      $("rep-cancel-target").innerHTML = `Report: <strong>${escapeHtml(cur.reference_code)}</strong> · ${escapeHtml(cur.title)}`;
      $("rep-cancel-modal-backdrop").hidden = false;
    };
    $("rep-cancel-close").onclick = () => { $("rep-cancel-modal-backdrop").hidden = true; };
    $("rep-cancel-dismiss").onclick = () => { $("rep-cancel-modal-backdrop").hidden = true; };
    $("rep-cancel-form").onsubmit = async (e) => {
      e.preventDefault();
      if (!pendingCancelRef) return;
      try {
        await apiFetch(`/api/incidents/${encodeURIComponent(pendingCancelRef)}/cancel`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: $("rep-cancel-reason").value }),
        });
        await loadMyReports();
        renderKpisAndActive();
        renderHistory();
        $("rep-cancel-modal-backdrop").hidden = true;
        showToast("Report cancelled.");
      } catch (err) {
        showToast(err.message || "Unable to cancel report.");
      }
    };

    $("rep-open-proof-btn").onclick = () => {
      const cur = getActiveReports().find((r) => r.reference_code === selectedActiveRef);
      if (cur) openProofModal(cur);
    };
    $("rep-proof-modal-close").onclick = () => { $("rep-proof-modal-backdrop").hidden = true; };
    $("rep-stars").querySelectorAll("button").forEach((b) => {
      b.onclick = () => {
        selectedRating = Number(b.dataset.star);
        $("rep-stars").querySelectorAll("button").forEach((s) => s.classList.toggle("is-lit", Number(s.dataset.star) <= selectedRating));
      };
    });
    $("rep-confirm-fixed-btn").onclick = async () => {
      if (!pendingProofRef) return;
      try {
        await apiFetch(`/api/incidents/${encodeURIComponent(pendingProofRef)}/verify`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "confirm", rating: selectedRating || null }),
        });
        await loadMyReports();
        renderKpisAndActive();
        renderHistory();
        $("rep-proof-modal-backdrop").hidden = true;
        showToast("Report confirmed fixed and closed!");
      } catch (err) {
        showToast(err.message || "Unable to confirm report.");
      }
    };
    $("rep-reopen-btn").onclick = async () => {
      if (!pendingProofRef) return;
      try {
        await apiFetch(`/api/incidents/${encodeURIComponent(pendingProofRef)}/verify`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "reopen" }),
        });
        await loadMyReports();
        renderKpisAndActive();
        $("rep-proof-modal-backdrop").hidden = true;
        showToast("Report re-opened for verification.");
      } catch (err) {
        showToast(err.message || "Unable to re-open report.");
      }
    };

    $("rep-public-purok-filter").onchange = async () => {
      try {
        await loadPublicReports();
        renderPublicFeed();
      } catch (err) {
        showToast(err.message || "Failed to filter reports.");
      }
    };
    $("rep-public-cat-filter").onchange = async () => {
      try {
        await loadPublicReports();
        renderPublicFeed();
      } catch (err) {
        showToast(err.message || "Failed to filter reports.");
      }
    };
    $("rep-refresh-map-btn").onclick = async () => {
      try {
        await Promise.all([loadPatrolUnits(), loadPublicReports()]);
        initOrUpdateMap();
        showToast("Refreshed live patrol pins.");
      } catch (err) {
        showToast(err.message || "Failed to refresh map.");
      }
    };

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) {
        refreshAllData();
      }
    });
  }

  async function init() {
    renderCategories();
    bindEvents();
    await hydrateAuthUser();
    try {
      await loadMyReports();
    } catch (_) {
      myReports = [];
    }
    renderKpisAndActive();
    renderHistory();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();