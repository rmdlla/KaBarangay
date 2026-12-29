(function () {
  const API_ORIGIN = "http://127.0.0.1:8000";
  const BRGY_LOGO_KEY = "kb_barangay_logo_url";
  const STORAGE_KEY = "kb_lupon_cases_v1";
  const DEFAULT_CENTER = [14.0693, 121.3256];
  const $ = (id) => document.getElementById(id);

  let currentUser = null;
  let toastTimer = null;
  let activeQrRecord = null;
  let activeCancelRecord = null;
  let cases = [];
  let pinMap = null;
  let pinMarker = null;
  let geocodeTimer = null;
  let geocodeSeq = 0;

  const CASE_STEPS = [
    { key: "filed", label: "Filed" },
    { key: "scheduled", label: "Scheduled" },
    { key: "mediation", label: "Mediation" },
    { key: "settled", label: "Settled / CFA" },
  ];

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
    return window.kbAuth?.getToken ? window.kbAuth.getToken() : "";
  }

  async function apiFetch(path, options = {}) {
    const headers = new Headers(options.headers || {});
    const token = getAuthToken();
    if (token && !headers.has("Authorization")) headers.set("Authorization", `Bearer ${token}`);
    const res = await fetch(`${API_ORIGIN}${path}`, { ...options, headers });
    if (!res.ok) {
      let detail = `Request failed (${res.status})`;
      try {
        const err = await res.json();
        if (err?.detail) detail = String(err.detail);
      } catch (_) {}
      throw new Error(detail);
    }
    if (res.status === 204) return null;
    return res.json();
  }

  function showToast(msg) {
    const el = $("lp-toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3000);
  }

  function getDashboardUrl() {
    const p = window.location.pathname || "/";
    const idx = p.indexOf("/frontend/");
    return idx !== -1
      ? `${window.location.origin}${p.slice(0, idx)}/frontend/index.html#residents`
      : `${window.location.origin}/frontend/index.html#residents`;
  }

  function getInitials(user) {
    const parts = String(user?.full_name || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "KB";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function formatShortDate(dateStr) {
    if (!dateStr) return "Pending";
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return String(dateStr).slice(0, 10);
    return d.toLocaleDateString("en-PH", { month: "short", day: "numeric" });
  }

  function generateRefCode() {
    const year = new Date().getFullYear();
    const num = String(Math.floor(1000 + Math.random() * 9000));
    return `LPN-${year}-${num}`;
  }

  function formatAddressFromNominatim(data, lat, lng) {
    const addr = data?.address || {};
    const parts = [
      addr.road || addr.pedestrian || addr.footway || addr.amenity || addr.building,
      addr.neighbourhood || addr.suburb || addr.quarter,
      addr.village || addr.barangay,
      addr.city || addr.municipality || addr.town,
      addr.province || addr.state,
    ]
      .map((s) => String(s || "").trim())
      .filter(Boolean);

    const unique = [...new Set(parts)];
    if (unique.length) return unique.slice(0, 4).join(", ");
    if (data?.display_name) return String(data.display_name).split(",").slice(0, 4).join(",").trim();
    return `Pinned Location (${Number(lat).toFixed(6)}, ${Number(lng).toFixed(6)})`;
  }

  async function reverseGeocodeLocation(lat, lng, options = {}) {
    const { forceFill = false, announce = false } = options;
    const locInput = $("lp-incident-location");
    if (!locInput) return;

    const seq = ++geocodeSeq;
    const coordText = `${Number(lat).toFixed(6)}, ${Number(lng).toFixed(6)}`;

    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=18&addressdetails=1`;
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error("Geocode failed");
      const data = await res.json();
      if (seq !== geocodeSeq) return;

      const formatted = formatAddressFromNominatim(data, lat, lng);
      const currentVal = locInput.value.trim();
      const wasAuto = locInput.dataset.autoFilled === "1";

      if (forceFill || !currentVal || wasAuto) {
        locInput.value = formatted;
        locInput.dataset.autoFilled = "1";
      }
      if ($("lp-pin-status")) {
        $("lp-pin-status").textContent = `Pinned: ${coordText} · ${formatted}`;
      }
      if (announce) showToast("Location pinned and auto-filled!");
    } catch (_) {
      if (seq !== geocodeSeq) return;
      const fallback = `Pinned Location (${coordText})`;
      const currentVal = locInput.value.trim();
      if (forceFill || !currentVal || locInput.dataset.autoFilled === "1") {
        locInput.value = fallback;
        locInput.dataset.autoFilled = "1";
      }
      if ($("lp-pin-status")) {
        $("lp-pin-status").textContent = `Pinned: ${coordText}`;
      }
      if (announce) showToast("Location pinned (coords filled).");
    }
  }

  function setPinLocation(lat, lng, options = {}) {
    if (!$("lp-pin-lat") || !$("lp-pin-lng")) return;
    const latNum = Number(lat);
    const lngNum = Number(lng);
    if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) return;

    $("lp-pin-lat").value = latNum.toFixed(6);
    $("lp-pin-lng").value = lngNum.toFixed(6);
    if ($("lp-pin-status")) {
      $("lp-pin-status").textContent = `Pinned: ${latNum.toFixed(6)}, ${lngNum.toFixed(6)} · Detecting address...`;
    }
    if ($("lp-clear-pin-btn")) $("lp-clear-pin-btn").hidden = false;

    if (pinMap && typeof window.L !== "undefined") {
      if (!pinMarker) {
        pinMarker = window.L.marker([latNum, lngNum], { draggable: true }).addTo(pinMap);
        pinMarker.on("dragend", () => {
          const pos = pinMarker.getLatLng();
          setPinLocation(pos.lat, pos.lng, { forceFill: true });
        });
      } else {
        pinMarker.setLatLng([latNum, lngNum]);
      }
      pinMap.setView([latNum, lngNum], Math.max(pinMap.getZoom(), 16));
    }

    clearTimeout(geocodeTimer);
    geocodeTimer = setTimeout(() => {
      reverseGeocodeLocation(latNum, lngNum, options);
    }, 180);
  }

  function clearPinLocation() {
    clearTimeout(geocodeTimer);
    geocodeSeq += 1;
    if ($("lp-pin-lat")) $("lp-pin-lat").value = "";
    if ($("lp-pin-lng")) $("lp-pin-lng").value = "";
    if ($("lp-pin-status")) {
      $("lp-pin-status").textContent = "I-click ang mapa para maglagay ng pin (optional).";
    }
    if ($("lp-clear-pin-btn")) $("lp-clear-pin-btn").hidden = true;
    const locInput = $("lp-incident-location");
    if (locInput && locInput.dataset.autoFilled === "1") {
      locInput.value = "";
      delete locInput.dataset.autoFilled;
    }
    if (pinMap && pinMarker) {
      pinMap.removeLayer(pinMarker);
      pinMarker = null;
    }
  }

  function ensurePinMap() {
    const mapEl = $("lp-map");
    if (!mapEl || typeof window.L === "undefined") {
      if ($("lp-pin-status")) {
        $("lp-pin-status").textContent = "Map unavailable right now. Optional lang ang pin location.";
      }
      return;
    }

    if (!pinMap) {
      pinMap = window.L.map(mapEl).setView(DEFAULT_CENTER, 14);
      window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors",
      }).addTo(pinMap);

      pinMap.on("click", (e) => {
        setPinLocation(e.latlng.lat, e.latlng.lng, { forceFill: true });
      });
    }

    setTimeout(() => {
      pinMap.invalidateSize();
    }, 120);
  }

  function locateUserOnMap() {
    ensurePinMap();
    if (!navigator.geolocation) {
      showToast("Geolocation is not supported on this browser.");
      return;
    }
    showToast("Getting your current location...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPinLocation(pos.coords.latitude, pos.coords.longitude, { forceFill: true, announce: true });
      },
      () => {
        showToast("Unable to get location. Click the map instead.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function loadCasesCache() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      cases = Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      cases = [];
    }
  }

  function saveCasesCache() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cases));
    } catch (_) {}
  }

  async function syncCasesFromApi() {
    const data = await apiFetch("/api/lupon/me");
    if (Array.isArray(data)) {
      cases = data.map((row) => ({
        id: row.id,
        reference_code: row.reference_code,
        respondent_name: row.respondent_name,
        respondent_contact: row.respondent_contact || "",
        respondent_address: row.respondent_address,
        category: row.category,
        incident_date: String(row.incident_date || "").slice(0, 10),
        incident_location: row.incident_location,
        latitude: row.latitude ?? null,
        longitude: row.longitude ?? null,
        narrative: row.narrative,
        evidence_name: row.evidence_name || "",
        hearing_schedule: row.hearing_schedule || "",
        hearing_venue: row.hearing_venue || "Barangay Hall — Lupon Office",
        status: String(row.status || "filed").toLowerCase(),
        settlement_summary: row.settlement_summary || "",
        settlement_doc_url: row.settlement_doc_url || "",
        filed_at: row.created_at || new Date().toISOString(),
        resolved_at: row.resolved_at || "",
      }));
      saveCasesCache();
    }
  }

  function buildQrPayload(record) {
    const uid = currentUser?.id || "resident";
    const brgyId = currentUser?.barangay_id || "0";
    return `KB|LPN|${record.reference_code}|BRGY:${brgyId}|UID:${uid}`;
  }

  function drawQrMatrix(canvas, payload) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = 21;
    const modulePx = 8;
    const quietPx = 26;
    const totalPx = size * modulePx + quietPx * 2;
    canvas.width = totalPx;
    canvas.height = totalPx;

    const matrix = Array.from({ length: size }, () => Array(size).fill(false));
    const reserved = Array.from({ length: size }, () => Array(size).fill(false));

    const placeFinder = (row, col) => {
      for (let r = -1; r <= 7; r += 1) {
        for (let c = -1; c <= 7; c += 1) {
          const rr = row + r;
          const cc = col + c;
          if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
          const inBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          matrix[rr][cc] = inBorder || inCenter;
          reserved[rr][cc] = true;
        }
      }
    };

    placeFinder(0, 0);
    placeFinder(0, size - 7);
    placeFinder(size - 7, 0);

    for (let i = 8; i < size - 8; i += 1) {
      matrix[6][i] = i % 2 === 0;
      matrix[i][6] = i % 2 === 0;
      reserved[6][i] = true;
      reserved[i][6] = true;
    }

    const bytes = new TextEncoder().encode(String(payload || "KB"));
    let hash = 2166136261;
    for (let i = 0; i < bytes.length; i += 1) {
      hash ^= bytes[i];
      hash = Math.imul(hash, 16777619);
    }

    let bitIdx = 0;
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (reserved[r][c]) continue;
        const b = bytes[bitIdx % bytes.length] || 0;
        const shift = (bitIdx * 3 + r) % 8;
        const mix = ((hash >>> ((r + c) % 24)) ^ (b >>> shift) ^ (r * 7 + c * 13)) & 1;
        matrix[r][c] = mix === 1;
        bitIdx += 1;
      }
    }

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, totalPx, totalPx);

    ctx.fillStyle = "#0b2545";
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (matrix[r][c]) {
          ctx.fillRect(quietPx + c * modulePx, quietPx + r * modulePx, modulePx, modulePx);
        }
      }
    }
  }

  function downloadQrPng(record) {
    if (!record) return;
    const canvas = document.createElement("canvas");
    drawQrMatrix(canvas, buildQrPayload(record));
    const link = document.createElement("a");
    link.download = `${record.reference_code}-hearing-pass.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  function downloadCaseDocument(record) {
    if (!record) return;
    if (record.settlement_doc_url) {
      const link = document.createElement("a");
      link.href = resolveAssetUrl(record.settlement_doc_url);
      link.target = "_blank";
      link.download = `${record.reference_code}-${record.status}.pdf`;
      link.click();
      return;
    }

    const docType = record.status === "cfa"
      ? "CERTIFICATE TO FILE ACTION (CFA) — REFERENCE COPY"
      : "AMICABLE SETTLEMENT (KASUNDUAN) — REFERENCE COPY";
    const complainant = currentUser?.full_name || "Resident";
    const barangay = currentUser?.barangay_name || "Barangay Office";
    const pinLine =
      record.latitude != null && record.longitude != null
        ? `${Number(record.latitude).toFixed(6)}, ${Number(record.longitude).toFixed(6)}`
        : "Not pinned";

    const content = [
      "========================================================",
      `KABARANGAY · LUPON TAGAPAMAYAPA (${barangay})`,
      docType,
      "========================================================",
      `Case Reference : ${record.reference_code}`,
      `Status         : ${String(record.status || "").toUpperCase()}`,
      `Date Filed     : ${formatShortDate(record.filed_at)}`,
      `Date Resolved  : ${record.resolved_at ? formatShortDate(record.resolved_at) : formatShortDate(new Date().toISOString())}`,
      "--------------------------------------------------------",
      `Complainant    : ${complainant}`,
      `Respondent     : ${record.respondent_name}`,
      `Address        : ${record.respondent_address}`,
      `Category       : ${record.category}`,
      `Incident Date  : ${record.incident_date}`,
      `Location       : ${record.incident_location}`,
      `Pinned Coords  : ${pinLine}`,
      "--------------------------------------------------------",
      "SUMMARY OF RESOLUTION / NOTES:",
      record.settlement_summary || "Official signed copy available at the Lupon Secretary Desk upon presenting this reference code.",
      "========================================================",
      "Note: For court or legal filing, please request the wet-ink",
      "certified true copy from the Barangay Lupon Secretary.",
    ].join("\n");

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${record.reference_code}-${record.status}-copy.txt`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Downloaded copy for ${record.reference_code}.`);
  }

  function openQrModal(record) {
    activeQrRecord = record;
    const payload = buildQrPayload(record);

    if ($("lp-qr-ref")) $("lp-qr-ref").textContent = record.reference_code;
    if ($("lp-qr-meta")) {
      $("lp-qr-meta").textContent = `${record.category} · vs. ${record.respondent_name}`;
    }
    if ($("lp-qr-payload")) $("lp-qr-payload").textContent = payload;

    drawQrMatrix($("lp-qr-canvas"), payload);
    $("lp-qr-modal").hidden = false;
  }

  function openCancelModal(record) {
    activeCancelRecord = record;
    if ($("lp-cancel-summary")) {
      $("lp-cancel-summary").innerHTML = `Case: <strong>${escapeHtml(record.reference_code)}</strong> · ${escapeHtml(record.category)}`;
    }
    if ($("lp-cancel-reason")) $("lp-cancel-reason").value = "";
    if ($("lp-cancel-notes")) $("lp-cancel-notes").value = "";
    if ($("lp-cancel-modal")) $("lp-cancel-modal").hidden = false;
  }

  function closeCancelModal() {
    activeCancelRecord = null;
    if ($("lp-cancel-modal")) $("lp-cancel-modal").hidden = true;
  }

  async function submitCancelCase(e) {
    e.preventDefault();
    if (!activeCancelRecord) return;

    const reason = ($("lp-cancel-reason")?.value || "").trim();
    const notes = ($("lp-cancel-notes")?.value || "").trim();
    if (!reason || !notes) {
      showToast("Please select and specify a reason.");
      return;
    }

    const btn = $("lp-cancel-confirm");
    if (btn) btn.disabled = true;

    try {
      await apiFetch(`/api/lupon/${activeCancelRecord.id}/cancel`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, details: notes }),
      });
    } catch (_) {}

    cases = cases.map((c) =>
      c.reference_code === activeCancelRecord.reference_code
        ? { ...c, status: "cancelled", cancel_reason: `${reason}: ${notes}`, resolved_at: new Date().toISOString() }
        : c
    );
    saveCasesCache();
    renderKpis();
    renderCases();
    renderHistory();
    closeCancelModal();
    if (btn) btn.disabled = false;
    showToast("Case cancelled and moved to history.");
  }

  function renderLiveStepper(currentStatus, dateMap = {}) {
    const statusKey = String(currentStatus || "filed").toLowerCase();
    const normalizedStep = statusKey === "cfa" ? "settled" : statusKey;
    const activeIdx = Math.max(0, CASE_STEPS.findIndex((s) => s.key === normalizedStep));

    const nodes = CASE_STEPS.map((step, idx) => {
      let cls = "";
      if (idx < activeIdx || statusKey === "settled" || statusKey === "cfa") cls = "is-done";
      else if (idx === activeIdx) cls = "is-current";
      const sub = dateMap[step.key] || (cls === "is-done" ? "Done" : cls === "is-current" ? "Current" : "Pending");
      return `
        <div class="lp-step ${cls}">
          <span class="lp-step-dot"></span>
          <span class="lp-step-title">${escapeHtml(step.label)}</span>
          <span class="lp-step-sub">${escapeHtml(sub)}</span>
        </div>
      `;
    }).join("");

    return `
      <div>
        <div class="lp-tracker-label">Live tracker</div>
        <div class="lp-stepper">${nodes}</div>
      </div>
    `;
  }

  function bindHeaderLogoFallbacks() {
    document.querySelectorAll(".lp-logos img[data-fallback-id]").forEach((img) => {
      const fb = $(img.dataset.fallbackId);
      const syncFallback = (showFallback) => {
        img.hidden = showFallback;
        if (fb) fb.classList.toggle("is-visible", showFallback);
      };
      img.addEventListener("load", () => syncFallback(false));
      img.addEventListener("error", () => syncFallback(true));
      if (img.complete) syncFallback(img.naturalWidth === 0);
    });
  }

  async function hydrateAuthUser() {
    let user = null;
    try { user = await apiFetch("/api/users/me"); }
    catch (_) { user = window.kbAuth?.getUser ? window.kbAuth.getUser() : null; }
    currentUser = user;

    const fullName =
      user?.full_name ||
      [user?.first_name, user?.middle_name, user?.last_name, user?.suffix].filter(Boolean).join(" ") ||
      "Resident";

    if ($("lp-user-name")) $("lp-user-name").textContent = `${fullName}!`;
    const purok = user?.street_purok || user?.barangay_name || "Purok 3";
    const statusLabel = user?.status === "active" ? "Verified" : "Resident";
    if ($("lp-user-meta")) $("lp-user-meta").textContent = `(${purok} · ${statusLabel})`;

    const avatarImg = $("lp-user-avatar-img");
    const avatarInitials = $("lp-user-avatar-initials");
    const avatarUrl = resolveAssetUrl(user?.avatar_url);
    if (avatarImg && avatarInitials) {
      if (avatarUrl) {
        avatarImg.src = avatarUrl;
        avatarImg.hidden = false;
        avatarInitials.hidden = true;
      } else {
        avatarImg.hidden = true;
        avatarInitials.hidden = false;
        avatarInitials.textContent = getInitials(user);
      }
    }

    if ($("lp-comp-name")) $("lp-comp-name").value = fullName;
    if ($("lp-comp-contact")) $("lp-comp-contact").value = `${purok} · ${user?.mobile_number || "No mobile"}`;

    let logoUrl = user?.barangay_logo_url || "";
    if (!logoUrl) {
      try { logoUrl = localStorage.getItem(BRGY_LOGO_KEY) || ""; } catch (_) {}
    }
    const img = $("lp-barangay-logo");
    const fb = $("lp-barangay-logo-fallback");
    if (img && fb) {
      if (logoUrl) {
        img.src = resolveAssetUrl(logoUrl);
        img.hidden = false;
        fb.classList.remove("is-visible");
        img.onerror = () => {
          img.hidden = true;
          fb.classList.add("is-visible");
        };
      } else {
        img.hidden = true;
        fb.classList.add("is-visible");
      }
    }
  }

  function renderKpis() {
    const active = cases.filter((c) => ["filed", "scheduled", "mediation"].includes(c.status)).length;
    const hearings = cases.filter((c) => c.status === "scheduled" || (c.hearing_schedule && c.status === "mediation")).length;
    const settled = cases.filter((c) => ["settled", "cfa", "cancelled"].includes(c.status)).length;

    $("lp-cases-count").textContent = String(cases.length);
    $("lp-kpi-filed").textContent = `${active} Filed Cases`;
    $("lp-kpi-hearings").textContent = `${hearings} Upcoming Hearings`;
    $("lp-kpi-settled").textContent = `${settled} Settled / Closed`;
  }

  function renderCases() {
    const list = $("lp-my-list");
    $("lp-list-count").textContent = String(cases.length);

    if (!cases.length) {
      list.innerHTML = `<p class="lp-sub-note">Wala ka pang naka-file na Lupon complaint. Pumunta sa <strong>File a Complaint</strong> tab kung may nais ipamagitan sa barangay.</p>`;
      return;
    }

    list.innerHTML = cases.map((c, idx) => {
      const st = String(c.status || "filed").toLowerCase();
      const badgeCls =
        st === "settled" ? "badge-ok" :
        st === "scheduled" ? "badge-amber" :
        ["cancelled", "rejected", "cfa"].includes(st) ? "badge-out" : "badge-low";
      const badgeText =
        st === "filed" ? "• FILED · CONFIDENTIAL" :
        st === "cfa" ? "• UNSETTLED / CFA" :
        `• ${st.toUpperCase()}`;

      const canCancel = ["filed", "scheduled", "mediation"].includes(st);
      const canDownloadDoc = ["settled", "cfa"].includes(st);
      const docBtnLabel = st === "cfa" ? "↓ Download CFA Copy" : "↓ Download Kasunduan";
      const dateMap = {
        filed: formatShortDate(c.filed_at),
        scheduled: c.hearing_schedule ? formatShortDate(c.hearing_schedule) : "Pending",
      };
      const pinMeta =
        c.latitude != null && c.longitude != null
          ? ` · Pin: ${Number(c.latitude).toFixed(5)}, ${Number(c.longitude).toFixed(5)}`
          : "";

      return `
        <article class="lp-row-card lp-tracker-card">
          <div class="lp-tracker-main">
            <div class="lp-tracker-top">
              <div>
                <h3 class="lp-tracker-title">${escapeHtml(c.category)}</h3>
                <div class="lp-tracker-meta">
                  Case Ref: <strong>${escapeHtml(c.reference_code)}</strong> · Respondent: <strong>${escapeHtml(c.respondent_name)}</strong>
                </div>
                <div class="lp-tracker-meta">
                  Incident: ${escapeHtml(c.incident_date)} · ${escapeHtml(c.incident_location)}${escapeHtml(pinMeta)}
                </div>
                <div class="lp-tracker-meta">${escapeHtml(c.narrative)}</div>
              </div>
              <span class="lp-badge ${badgeCls}">${escapeHtml(badgeText)}</span>
            </div>
            ${renderLiveStepper(st, dateMap)}
          </div>

          <aside class="lp-claim-pass" aria-label="Case pass">
            <div class="lp-claim-label">${canDownloadDoc ? "CASE DOCUMENT" : "HEARING PASS"}</div>
            <button type="button" class="lp-claim-qr-btn" data-lp-qr="${idx}" title="Expand QR Pass">
              <canvas class="lp-claim-qr-canvas" data-lp-qr-canvas="${idx}" width="96" height="96"></canvas>
            </button>
            <div class="lp-claim-ref">${escapeHtml(c.reference_code)}</div>
            <div class="lp-claim-sub">${escapeHtml(c.hearing_schedule ? `Hearing: ${c.hearing_schedule}` : "Pending schedule · Lupon Office")}</div>
            <div class="lp-claim-actions">
              ${canDownloadDoc
                ? `<button type="button" class="lp-claim-doc-btn" data-lp-doc="${idx}">${docBtnLabel}</button>`
                : `<button type="button" class="lp-claim-dl-btn" data-lp-dl="${idx}">↓ Download Hearing Pass</button>`
              }
              ${canCancel ? `<button type="button" class="lp-claim-cancel-btn" data-lp-cancel="${idx}">Withdraw / Cancel</button>` : ""}
            </div>
          </aside>
        </article>
      `;
    }).join("");

    list.querySelectorAll("[data-lp-qr-canvas]").forEach((canvas) => {
      const rec = cases[Number(canvas.dataset.lpQrCanvas)];
      if (rec) drawQrMatrix(canvas, buildQrPayload(rec));
    });

    list.querySelectorAll("[data-lp-qr]").forEach((btn) => {
      btn.onclick = () => {
        const rec = cases[Number(btn.dataset.lpQr)];
        if (rec) openQrModal(rec);
      };
    });

    list.querySelectorAll("[data-lp-dl]").forEach((btn) => {
      btn.onclick = () => {
        const rec = cases[Number(btn.dataset.lpDl)];
        if (rec) downloadQrPng(rec);
      };
    });

    list.querySelectorAll("[data-lp-doc]").forEach((btn) => {
      btn.onclick = () => {
        const rec = cases[Number(btn.dataset.lpDoc)];
        if (rec) downloadCaseDocument(rec);
      };
    });

    list.querySelectorAll("[data-lp-cancel]").forEach((btn) => {
      btn.onclick = () => {
        const rec = cases[Number(btn.dataset.lpCancel)];
        if (rec) openCancelModal(rec);
      };
    });
  }

  function renderHistory() {
    const hist = cases.filter((c) => ["settled", "cfa", "cancelled"].includes(c.status));
    $("lp-history-count").textContent = String(hist.length);
    const el = $("lp-rail-history");

    if (!hist.length) {
      el.innerHTML = `<small class="lp-count-label">No closed cases yet.</small>`;
      return;
    }

    el.innerHTML = hist.map((h, i) => `
      <div class="lp-row-card">
        <div>
          <strong>${escapeHtml(h.reference_code)}</strong>
          <p class="lp-sub-note">${escapeHtml(h.category)} · ${escapeHtml(h.status.toUpperCase())}</p>
        </div>
        ${["settled", "cfa"].includes(h.status)
          ? `<button type="button" class="lp-history-dl-btn" data-lp-hist-doc="${i}">Copy</button>`
          : ""
        }
      </div>
    `).join("");

    el.querySelectorAll("[data-lp-hist-doc]").forEach((btn) => {
      btn.onclick = () => {
        const rec = hist[Number(btn.dataset.lpHistDoc)];
        if (rec) downloadCaseDocument(rec);
      };
    });
  }

  function switchTab(tab) {
    document.querySelectorAll("[data-lp-tab]").forEach((b) => b.classList.toggle("is-active", b.dataset.lpTab === tab));
    $("lp-panel-my-cases").hidden = tab !== "my-cases";
    $("lp-panel-file-complaint").hidden = tab !== "file-complaint";
    $("lp-panel-rules").hidden = tab !== "rules";

    if (tab === "file-complaint") {
      ensurePinMap();
    }
  }

  function bindEvents() {
    const dash = getDashboardUrl();
    $("lp-back-home-link").href = dash;
    $("lp-logo-home-link").href = dash;

    document.querySelectorAll("[data-lp-tab]").forEach((b) => { b.onclick = () => switchTab(b.dataset.lpTab); });
    document.querySelectorAll("[data-lp-tab-jump]").forEach((b) => { b.onclick = () => switchTab(b.dataset.lpTabJump); });
    $("lp-open-file-btn").onclick = () => switchTab("file-complaint");

    $("lp-locate-btn").onclick = locateUserOnMap;
    $("lp-clear-pin-btn").onclick = clearPinLocation;

    $("lp-incident-location")?.addEventListener("input", () => {
      delete $("lp-incident-location").dataset.autoFilled;
    });

    $("lp-qr-close").onclick = () => { $("lp-qr-modal").hidden = true; };
    $("lp-qr-copy").onclick = async () => {
      if (!activeQrRecord?.reference_code) return;
      try {
        await navigator.clipboard.writeText(activeQrRecord.reference_code);
        showToast(`Copied ${activeQrRecord.reference_code}`);
      } catch (_) {
        showToast(activeQrRecord.reference_code);
      }
    };
    $("lp-qr-download").onclick = () => downloadQrPng(activeQrRecord);

    $("lp-cancel-close").onclick = closeCancelModal;
    $("lp-cancel-keep").onclick = closeCancelModal;
    $("lp-cancel-form").onsubmit = submitCancelCase;

    $("lp-evidence").onchange = () => {
      const f = $("lp-evidence").files?.[0];
      if ($("lp-evidence-hint")) {
        $("lp-evidence-hint").textContent = f ? `Selected: ${f.name}` : "Puwede kang maglagay ng larawan o PDF bilang katibayan.";
      }
    };

    $("lp-complaint-form").onsubmit = async (e) => {
      e.preventDefault();
      const file = $("lp-evidence").files?.[0];
      const latRaw = $("lp-pin-lat")?.value;
      const lngRaw = $("lp-pin-lng")?.value;

      const payload = {
        respondent_name: $("lp-resp-name").value.trim(),
        respondent_contact: $("lp-resp-contact").value.trim(),
        respondent_address: $("lp-resp-address").value.trim(),
        category: $("lp-category").value,
        incident_date: $("lp-incident-date").value,
        incident_location: $("lp-incident-location").value.trim(),
        latitude: latRaw ? Number(latRaw) : null,
        longitude: lngRaw ? Number(lngRaw) : null,
        narrative: $("lp-narrative").value.trim(),
        evidence_name: file ? file.name : "",
      };

      const btn = $("lp-submit-btn");
      if (btn) btn.disabled = true;

      let record = null;
      try {
        const created = await apiFetch("/api/lupon", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        record = {
          ...payload,
          id: created.id,
          reference_code: created.reference_code,
          status: String(created.status || "filed").toLowerCase(),
          hearing_schedule: created.hearing_schedule || "",
          filed_at: created.created_at || new Date().toISOString(),
        };
      } catch (_) {
        record = {
          ...payload,
          id: Date.now(),
          reference_code: generateRefCode(),
          status: "filed",
          hearing_schedule: "",
          filed_at: new Date().toISOString(),
        };
      }

      cases.unshift(record);
      saveCasesCache();
      renderKpis();
      renderCases();
      renderHistory();
      $("lp-complaint-form").reset();
      clearPinLocation();
      if ($("lp-comp-name")) $("lp-comp-name").value = currentUser?.full_name || "Resident";
      if ($("lp-evidence-hint")) $("lp-evidence-hint").textContent = "Puwede kang maglagay ng larawan o PDF bilang katibayan.";
      if (btn) btn.disabled = false;
      switchTab("my-cases");
      showToast(`Filed ${record.reference_code} (Confidential)!`);
    };
  }

  async function init() {
    bindHeaderLogoFallbacks();
    bindEvents();
    loadCasesCache();
    await hydrateAuthUser();

    try {
      await syncCasesFromApi();
    } catch (_) {}

    renderKpis();
    renderCases();
    renderHistory();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();