(function () {
  const API_ORIGIN = "http://127.0.0.1:8000";
  const BRGY_LOGO_KEY = "kb_barangay_logo_url";
  const $ = (id) => document.getElementById(id);

  let currentUser = null;
  let activeTab = "medicines";
  let medicines = [];
  let medicineRequests = [];
  let ayudaSchedules = [];
  let ayudaEligibility = [];
  let ayudaApplications = [];
  let toastTimer = null;
  let activeQrRecord = null;

  const FALLBACK_MEDICINES = [
    { id: 1, name: "Losartan Potassium", dosage: "50mg Tablet", category: "Maintenance", stock_qty: 140, low_stock_threshold: 30, requires_prescription: true, updated_at: "2026-12-29" },
    { id: 2, name: "Metformin HCl", dosage: "500mg Tablet", category: "Maintenance", stock_qty: 22, low_stock_threshold: 30, requires_prescription: true, updated_at: "2026-12-29" },
    { id: 3, name: "Paracetamol", dosage: "500mg Tablet", category: "Analgesic", stock_qty: 320, low_stock_threshold: 50, requires_prescription: false, updated_at: "2026-12-29" },
    { id: 4, name: "Amoxicillin", dosage: "500mg Capsule", category: "Antibiotic", stock_qty: 0, low_stock_threshold: 25, requires_prescription: true, updated_at: "2026-12-28" },
    { id: 5, name: "Ascorbic Acid (Vitamin C)", dosage: "500mg Tablet", category: "Vitamins", stock_qty: 210, low_stock_threshold: 40, requires_prescription: false, updated_at: "2026-12-29" },
    { id: 6, name: "Paracetamol Syrup", dosage: "250mg/5mL (60mL)", category: "Pediatric", stock_qty: 18, low_stock_threshold: 20, requires_prescription: false, updated_at: "2026-12-29" },
  ];

  const FALLBACK_SCHEDULES = [
    { id: 1, title: "Senior Citizen Social Pension — Q4 Batch", program: "Senior Citizen", date: "2027-01-08", venue: "Barangay Covered Court", requirements: "Senior Citizen ID, Ballpen, Authorization Letter if representative", status: "Upcoming" },
    { id: 2, title: "PWD Monthly Allowance Distribution", program: "PWD", date: "2027-01-12", venue: "Barangay Hall Window 2", requirements: "Valid PWD ID, Photocopy of ID", status: "Upcoming" },
    { id: 3, title: "AICS Medical & Relief Pack Release", program: "AICS / Medical", date: "2027-01-15", venue: "Covered Court Stage", requirements: "Claim Stub / Reference Code, Valid ID", status: "Scheduled" },
  ];

  const FALLBACK_ELIGIBILITY = [
    { program: "Senior Citizen Pension", status: "Eligible", batch: "Batch A · Window 1", remarks: "Active registry verified" },
    { program: "PWD Welfare Allowance", status: "For Verification", batch: "Pending ID check", remarks: "Present PWD ID at desk" },
    { program: "AICS / Crisis Support", status: "Eligible", batch: "Case-based", remarks: "Subject to social worker review" },
  ];

  const CLINIC_SERVICES = [
    { title: "General Consultation & BP Check", schedule: "Mon–Fri · 8:00 AM – 12:00 PM", note: "Walk-in OTC at Barangay Health Center" },
    { title: "Immunization / EPI (Infants)", schedule: "Every Wednesday · 8:30 AM", note: "Bring Baby Book / Immunization Card" },
    { title: "Prenatal & Maternal Care", schedule: "Every Thursday · 1:00 PM", note: "Midwife & BHW assisted" },
    { title: "Blood Sugar & Nutrition Screening", schedule: "1st & 3rd Friday · 8:00 AM", note: "Fasting required for FBS" },
  ];

  const ADVISORIES = [
    { title: "4 o'clock Habit vs. Dengue", date: "Dec 29, 2026", body: "Linisin ang mga naipong tubig sa paso, gulong, at alulod tuwing hapon." },
    { title: "Free Maintenance Refill Advisory", date: "Dec 28, 2026", body: "Magdala ng updated reseta para sa Losartan at Metformin claims." },
  ];

  const MED_STEPS = [
    { key: "submitted", label: "Submitted" },
    { key: "approved", label: "Approved" },
    { key: "ready", label: "Ready" },
    { key: "claimed", label: "Claimed" },
  ];

  const AYUDA_STEPS = [
    { key: "submitted", label: "Submitted" },
    { key: "under_review", label: "Reviewing" },
    { key: "approved", label: "Approved" },
    { key: "released", label: "Released" },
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
    if (!res.ok) throw new Error(`Request failed (${res.status})`);
    if (res.status === 204) return null;
    return res.json();
  }

  function showToast(msg) {
    const el = $("hlth-toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2800);
  }

  function getDashboardUrl() {
    const p = window.location.pathname || "/";
    const idx = p.indexOf("/frontend/");
    return idx !== -1
      ? `${window.location.origin}${p.slice(0, idx)}/frontend/index.html#residents`
      : `${window.location.origin}/frontend/index.html#residents`;
  }

  function getStockStatus(m) {
    if (m.stock_qty <= 0) return { label: "Out of Stock", cls: "badge-out", key: "out_of_stock" };
    if (m.stock_qty <= m.low_stock_threshold) return { label: "Low Stock", cls: "badge-low", key: "low_stock" };
    return { label: "In Stock", cls: "badge-ok", key: "in_stock" };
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

  function openQrModal(record) {
    activeQrRecord = record;
    const uid = currentUser?.id || "resident";
    const brgyId = currentUser?.barangay_id || "0";
    const payload = `KB|${record.kind}|${record.refCode}|BRGY:${brgyId}|UID:${uid}`;

    if ($("hlth-qr-modal-title")) $("hlth-qr-modal-title").textContent = record.title || "OTC Claim Pass QR";
    if ($("hlth-qr-ref")) $("hlth-qr-ref").textContent = record.refCode;
    if ($("hlth-qr-meta")) $("hlth-qr-meta").textContent = record.meta || "";
    if ($("hlth-qr-payload")) $("hlth-qr-payload").textContent = payload;

    drawQrMatrix($("hlth-qr-canvas"), payload);
    $("hlth-qr-modal").hidden = false;
  }

  function renderLiveStepper(steps, currentStatus, dateMap = {}) {
    const statusKey = String(currentStatus || "submitted").toLowerCase();
    const activeIdx = Math.max(
      0,
      steps.findIndex((s) => s.key === statusKey)
    );

    const nodes = steps
      .map((step, idx) => {
        let stateClass = "";
        if (idx < activeIdx) stateClass = "is-done";
        else if (idx === activeIdx) stateClass = "is-current";

        const subText =
          dateMap[step.key] ||
          (idx < activeIdx ? "Done" : idx === activeIdx ? "Current" : "Pending");

        return `
          <div class="hlth-step ${stateClass}">
            <span class="hlth-step-dot"></span>
            <span class="hlth-step-title">${escapeHtml(step.label)}</span>
            <span class="hlth-step-sub">${escapeHtml(subText)}</span>
          </div>
        `;
      })
      .join("");

    return `
      <div>
        <div class="hlth-tracker-label">Live tracker</div>
        <div class="hlth-stepper">${nodes}</div>
      </div>
    `;
  }

  function bindHeaderLogoFallbacks() {
    document.querySelectorAll(".hlth-logos img[data-fallback-id]").forEach((img) => {
      const fb = $(img.dataset.fallbackId);
      const syncFallback = (showFallback) => {
        img.hidden = showFallback;
        if (fb) fb.classList.toggle("is-visible", showFallback);
      };
      img.addEventListener("load", () => syncFallback(false));
      img.addEventListener("error", () => syncFallback(true));
      if (img.complete) {
        syncFallback(img.naturalWidth === 0);
      }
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

    if ($("hlth-user-name")) $("hlth-user-name").textContent = `${fullName}!`;
    const purok = user?.street_purok || user?.barangay_name || "Purok 3";
    const statusLabel = user?.status === "active" ? "Verified" : "Resident";
    if ($("hlth-user-meta")) $("hlth-user-meta").textContent = `(${purok} · ${statusLabel})`;

    const avatarImg = $("hlth-user-avatar-img");
    const avatarInitials = $("hlth-user-avatar-initials");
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

    if ($("hlth-med-name")) $("hlth-med-name").value = fullName;
    if ($("hlth-med-contact")) $("hlth-med-contact").value = `${purok} · ${user?.mobile_number || "No mobile"}`;

    let logoUrl = user?.barangay_logo_url || "";
    if (!logoUrl) {
      try { logoUrl = localStorage.getItem(BRGY_LOGO_KEY) || ""; } catch (_) {}
    }
    const img = $("hlth-barangay-logo");
    const fb = $("hlth-barangay-logo-fallback");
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

  async function loadHealthData() {
    try {
      const meds = await apiFetch("/api/health/medicines");
      medicines = Array.isArray(meds) ? meds : FALLBACK_MEDICINES;
    } catch (_) { medicines = FALLBACK_MEDICINES; }

    try {
      const reqs = await apiFetch("/api/health/medicine-requests/me");
      medicineRequests = Array.isArray(reqs?.items) ? reqs.items : (Array.isArray(reqs) ? reqs : []);
    } catch (_) { medicineRequests = []; }

    try {
      const scheds = await apiFetch("/api/health/ayuda/schedules");
      ayudaSchedules = Array.isArray(scheds) ? scheds : FALLBACK_SCHEDULES;
    } catch (_) { ayudaSchedules = FALLBACK_SCHEDULES; }

    try {
      const elig = await apiFetch("/api/health/ayuda/me");
      ayudaEligibility = Array.isArray(elig?.eligibility) ? elig.eligibility : FALLBACK_ELIGIBILITY;
      ayudaApplications = Array.isArray(elig?.applications) ? elig.applications : [];
    } catch (_) {
      ayudaEligibility = FALLBACK_ELIGIBILITY;
      ayudaApplications = [];
    }
  }

  function renderKpis() {
    const availableCount = medicines.filter((m) => m.stock_qty > 0).length;
    const lowCount = medicines.filter((m) => m.stock_qty > 0 && m.stock_qty <= m.low_stock_threshold).length;
    const activeReqs = medicineRequests.filter((r) => !["claimed", "cancelled", "rejected"].includes(r.status)).length;

    if ($("hlth-med-count")) $("hlth-med-count").textContent = String(medicines.length);
    if ($("hlth-kpi-stock")) $("hlth-kpi-stock").textContent = `${availableCount} Available Medicines`;
    if ($("hlth-kpi-low")) $("hlth-kpi-low").textContent = `${lowCount} low stock alerts`;
    if ($("hlth-kpi-requests")) $("hlth-kpi-requests").textContent = `${activeReqs} Active Requests`;
    if ($("hlth-kpi-payouts")) $("hlth-kpi-payouts").textContent = `${ayudaSchedules.length} Upcoming Payouts`;
  }

  function renderMedicines() {
    const q = ($("hlth-med-search")?.value || "").trim().toLowerCase();
    const cat = $("hlth-med-cat")?.value || "";
    const stockFilter = $("hlth-med-stock")?.value || "";

    const filtered = medicines.filter((m) => {
      const st = getStockStatus(m);
      if (q && !`${m.name} ${m.dosage}`.toLowerCase().includes(q)) return false;
      if (cat && m.category !== cat) return false;
      if (stockFilter && st.key !== stockFilter) return false;
      return true;
    });

    const grid = $("hlth-med-grid");
    if (!filtered.length) {
      grid.innerHTML = `<p class="hlth-sub-note">No medicines match your filter.</p>`;
      return;
    }

    grid.innerHTML = filtered.map((m) => {
      const st = getStockStatus(m);
      const disabled = m.stock_qty <= 0;
      return `
        <article class="hlth-card">
          <div>
            <span class="hlth-badge ${st.cls}">${escapeHtml(st.label)} · ${m.stock_qty} left</span>
            <h3 style="margin:8px 0 4px;font-size:15px;">${escapeHtml(m.name)}</h3>
            <p class="hlth-sub-note">${escapeHtml(m.dosage)} · ${escapeHtml(m.category)}</p>
            <p class="hlth-sub-note">${m.requires_prescription ? "Prescription Required" : "OTC / No Prescription"}</p>
          </div>
          <button type="button" class="hlth-primary-btn" data-req-med="${m.id}" ${disabled ? "disabled" : ""}>
            ${disabled ? "Out of Stock" : "Request Medicine"}
          </button>
        </article>
      `;
    }).join("");

    grid.querySelectorAll("[data-req-med]").forEach((btn) => {
      btn.onclick = () => openMedicineModal(Number(btn.dataset.reqMed));
    });
  }

  function bindQrButtons(container, records) {
    if (!container) return;
    container.querySelectorAll("[data-qr-idx]").forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.qrIdx);
        if (records[idx]) openQrModal(records[idx]);
      };
    });
  }

  function renderMyMedicineRequests() {
    const el = $("hlth-my-med-list");
    if ($("hlth-my-med-count")) $("hlth-my-med-count").textContent = String(medicineRequests.length);
    if (!medicineRequests.length) {
      el.innerHTML = `<p class="hlth-sub-note">No medicine requests yet.</p>`;
      return;
    }

    const qrRecords = medicineRequests.map((r) => ({
      kind: "MED",
      title: "Medicine Claim Pass QR",
      refCode: r.reference_code || "MED-REQ",
      meta: `${r.medicine_name || "Medicine"} · Qty ${r.qty_requested} · Pickup ${r.pickup_date || "TBA"}`,
    }));

    el.innerHTML = medicineRequests.map((r, idx) => {
      const statusLower = String(r.status || "submitted").toLowerCase();
      const badgeClass =
        statusLower === "ready" || statusLower === "claimed"
          ? "badge-ok"
          : statusLower === "cancelled" || statusLower === "rejected"
            ? "badge-out"
            : "badge-low";
      const dateMap = {
        submitted: formatShortDate(r.submitted_at),
        claimed: r.claimed_at ? formatShortDate(r.claimed_at) : "Pending",
      };
      return `
        <div class="hlth-row-card hlth-tracker-card">
          <div class="hlth-tracker-top">
            <div>
              <strong>${escapeHtml(r.reference_code || "MED-REQ")} · ${escapeHtml(r.medicine_name || "Medicine")}</strong>
              <div class="hlth-tracker-meta">Qty: ${escapeHtml(r.qty_requested)} · Pickup: ${escapeHtml(r.pickup_date || "TBA")}</div>
            </div>
            <div class="hlth-row-actions">
              <button type="button" class="hlth-qr-btn" data-qr-idx="${idx}">QR Pass</button>
              <span class="hlth-badge ${badgeClass}">${escapeHtml(statusLower.toUpperCase())}</span>
            </div>
          </div>
          ${renderLiveStepper(MED_STEPS, statusLower, dateMap)}
        </div>
      `;
    }).join("");

    bindQrButtons(el, qrRecords);
  }

  function renderAyuda() {
    const eligEl = $("hlth-elig-list");
    const eligQr = ayudaEligibility.map((e, idx) => ({
      kind: "ELIG",
      title: "Eligibility Verification QR",
      refCode: `ELG-${idx + 1}-${String(e.program || "PRG").replace(/[^A-Z0-9]/gi, "").slice(0, 6).toUpperCase()}`,
      meta: `${e.program} · ${e.status} · ${e.batch}`,
    }));

    eligEl.innerHTML = ayudaEligibility.map((e, idx) => `
      <article class="hlth-card">
        <div>
          <span class="hlth-badge ${e.status === "Eligible" ? "badge-ok" : "badge-low"}">${escapeHtml(e.status)}</span>
          <h3 style="margin:8px 0 4px;font-size:15px;">${escapeHtml(e.program)}</h3>
          <p class="hlth-sub-note">${escapeHtml(e.batch)} · ${escapeHtml(e.remarks)}</p>
        </div>
        <div>
          <button type="button" class="hlth-qr-btn" data-qr-idx="${idx}">QR Pass</button>
        </div>
      </article>
    `).join("");
    bindQrButtons(eligEl, eligQr);

    const filterVal = $("hlth-ayuda-filter")?.value || "";
    const scheds = filterVal ? ayudaSchedules.filter((s) => s.program === filterVal) : ayudaSchedules;
    const schedEl = $("hlth-schedule-list");
    const schedQr = scheds.map((s) => ({
      kind: "PAYOUT",
      title: "Payout Batch Pass QR",
      refCode: `PAY-${s.id || "BATCH"}-${String(s.date || "").replace(/-/g, "")}`,
      meta: `${s.title} · ${s.venue}`,
    }));

    schedEl.innerHTML = scheds.map((s, idx) => `
      <div class="hlth-row-card">
        <div>
          <strong>${escapeHtml(s.title)}</strong>
          <p class="hlth-sub-note">${escapeHtml(s.program)} · ${escapeHtml(s.date)} · ${escapeHtml(s.venue)}</p>
          <p class="hlth-sub-note">Requirements: ${escapeHtml(s.requirements)}</p>
        </div>
        <div class="hlth-row-actions">
          <button type="button" class="hlth-qr-btn" data-qr-idx="${idx}">QR Pass</button>
          <span class="hlth-badge badge-ok">${escapeHtml(s.status)}</span>
        </div>
      </div>
    `).join("");
    bindQrButtons(schedEl, schedQr);

    const appsEl = $("hlth-ayuda-app-list");
    if ($("hlth-ayuda-app-count")) $("hlth-ayuda-app-count").textContent = String(ayudaApplications.length);
    if (!ayudaApplications.length) {
      appsEl.innerHTML = `<p class="hlth-sub-note">No submitted assistance applications yet.</p>`;
    } else {
      const appQr = ayudaApplications.map((a) => ({
        kind: "AYD",
        title: "Ayuda Claim Pass QR",
        refCode: a.reference_code || "AYD-APP",
        meta: `${a.assistance_type} · ${a.status}`,
      }));

      appsEl.innerHTML = ayudaApplications.map((a, idx) => {
        const statusLower = String(a.status || "submitted").toLowerCase();
        const badgeClass =
          statusLower === "approved" || statusLower === "released"
            ? "badge-ok"
            : statusLower === "cancelled" || statusLower === "rejected"
              ? "badge-out"
              : "badge-low";
        const dateMap = {
          submitted: formatShortDate(a.submitted_at),
          released: a.released_at ? formatShortDate(a.released_at) : "Pending",
        };
        return `
          <div class="hlth-row-card hlth-tracker-card">
            <div class="hlth-tracker-top">
              <div>
                <strong>${escapeHtml(a.reference_code || "AYD-APP")} · ${escapeHtml(a.assistance_type)}</strong>
                <div class="hlth-tracker-meta">${escapeHtml(a.reason)}</div>
              </div>
              <div class="hlth-row-actions">
                <button type="button" class="hlth-qr-btn" data-qr-idx="${idx}">QR Pass</button>
                <span class="hlth-badge ${badgeClass}">${escapeHtml(statusLower.toUpperCase())}</span>
              </div>
            </div>
            ${renderLiveStepper(AYUDA_STEPS, statusLower, dateMap)}
          </div>
        `;
      }).join("");
      bindQrButtons(appsEl, appQr);
    }
  }

  function renderServices() {
    $("hlth-service-grid").innerHTML = CLINIC_SERVICES.map((s) => `
      <article class="hlth-card">
        <div>
          <h3 style="margin:0 0 4px;font-size:15px;">${escapeHtml(s.title)}</h3>
          <p class="hlth-sub-note"><strong>${escapeHtml(s.schedule)}</strong></p>
          <p class="hlth-sub-note">${escapeHtml(s.note)}</p>
        </div>
      </article>
    `).join("");

    $("hlth-advisory-list").innerHTML = ADVISORIES.map((a) => `
      <div class="hlth-row-card">
        <div>
          <strong>${escapeHtml(a.title)}</strong>
          <p class="hlth-sub-note">${escapeHtml(a.body)}</p>
        </div>
        <span class="hlth-count-label">${escapeHtml(a.date)}</span>
      </div>
    `).join("");
  }

  function renderHistory() {
    const history = [
      ...medicineRequests.filter((r) => ["claimed", "cancelled"].includes(r.status)),
      ...ayudaApplications.filter((a) => ["released", "cancelled"].includes(a.status)),
    ];
    if ($("hlth-history-count")) $("hlth-history-count").textContent = String(history.length);
    const el = $("hlth-rail-history");
    if (!history.length) {
      el.innerHTML = `<small class="hlth-count-label">No completed claims yet.</small>`;
      return;
    }

    const histQr = history.map((h) => ({
      kind: "HIST",
      title: "Claim Receipt QR",
      refCode: h.reference_code || "RECORD",
      meta: `${h.medicine_name || h.assistance_type || ""} · ${h.status}`,
    }));

    el.innerHTML = history.map((h, idx) => `
      <div class="hlth-row-card">
        <div>
          <strong>${escapeHtml(h.reference_code || "RECORD")}</strong>
          <p class="hlth-sub-note">${escapeHtml(h.medicine_name || h.assistance_type || "")} · ${escapeHtml(h.status)}</p>
        </div>
        <button type="button" class="hlth-qr-btn" data-qr-idx="${idx}">QR Pass</button>
      </div>
    `).join("");
    bindQrButtons(el, histQr);
  }

  function openMedicineModal(presetId) {
    const sel = $("hlth-med-select");
    sel.innerHTML = medicines
      .filter((m) => m.stock_qty > 0)
      .map((m) => `<option value="${m.id}">${escapeHtml(m.name)} (${escapeHtml(m.dosage)})</option>`)
      .join("");
    if (presetId) sel.value = String(presetId);
    if (!$("hlth-med-date").value) {
      const d = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      $("hlth-med-date").value = d;
    }
    $("hlth-med-modal").hidden = false;
  }

  function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll("[data-hlth-tab]").forEach((b) => b.classList.toggle("is-active", b.dataset.hlthTab === tab));
    $("hlth-panel-medicines").hidden = tab !== "medicines";
    $("hlth-panel-ayuda").hidden = tab !== "ayuda";
    $("hlth-panel-services").hidden = tab !== "services";
  }

  function bindEvents() {
    const dash = getDashboardUrl();
    $("hlth-back-home-link").href = dash;
    $("hlth-logo-home-link").href = dash;

    document.querySelectorAll("[data-hlth-tab]").forEach((b) => { b.onclick = () => switchTab(b.dataset.hlthTab); });
    document.querySelectorAll("[data-hlth-tab-jump]").forEach((b) => { b.onclick = () => switchTab(b.dataset.hlthTabJump); });

    $("hlth-open-med-btn").onclick = () => openMedicineModal();
    $("hlth-med-close").onclick = () => { $("hlth-med-modal").hidden = true; };
    $("hlth-med-cancel").onclick = () => { $("hlth-med-modal").hidden = true; };

    $("hlth-open-ayuda-btn").onclick = () => { $("hlth-ayuda-modal").hidden = false; };
    $("hlth-ayuda-close").onclick = () => { $("hlth-ayuda-modal").hidden = true; };
    $("hlth-ayuda-cancel").onclick = () => { $("hlth-ayuda-modal").hidden = true; };

    $("hlth-qr-close").onclick = () => { $("hlth-qr-modal").hidden = true; };
    $("hlth-qr-copy").onclick = async () => {
      if (!activeQrRecord?.refCode) return;
      try {
        await navigator.clipboard.writeText(activeQrRecord.refCode);
        showToast(`Copied ${activeQrRecord.refCode}`);
      } catch (_) {
        showToast(activeQrRecord.refCode);
      }
    };
    $("hlth-qr-download").onclick = () => {
      const canvas = $("hlth-qr-canvas");
      if (!canvas || !activeQrRecord) return;
      const link = document.createElement("a");
      link.download = `${activeQrRecord.refCode}-qr.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    };

    $("hlth-med-search").oninput = renderMedicines;
    $("hlth-med-cat").onchange = renderMedicines;
    $("hlth-med-stock").onchange = renderMedicines;
    $("hlth-ayuda-filter").onchange = renderAyuda;

    $("hlth-med-form").onsubmit = async (e) => {
      e.preventDefault();
      const medId = Number($("hlth-med-select").value);
      const med = medicines.find((m) => m.id === medId);
      const qty = Number($("hlth-med-qty").value || 1);
      const pickupDate = $("hlth-med-date").value;

      const fd = new FormData();
      fd.append("medicine_id", String(medId));
      fd.append("qty_requested", String(qty));
      fd.append("pickup_date", pickupDate);
      const rx = $("hlth-med-rx").files?.[0];
      if (rx) fd.append("prescription", rx);

      try {
        const created = await apiFetch("/api/health/medicine-requests", { method: "POST", body: fd });
        medicineRequests.unshift(created);
        showToast(`Submitted ${created.reference_code || "medicine request"}!`);
      } catch (_) {
        medicineRequests.unshift({
          reference_code: `MED-2026-${String(Math.floor(Math.random() * 9000) + 1000)}`,
          medicine_name: med ? med.name : "Medicine",
          qty_requested: qty,
          pickup_date: pickupDate,
          submitted_at: new Date().toISOString(),
          status: "submitted",
        });
        showToast("Saved locally (connect backend /api/health to persist).");
      }

      renderKpis();
      renderMyMedicineRequests();
      $("hlth-med-modal").hidden = true;
      $("hlth-med-form").reset();
    };

    $("hlth-ayuda-form").onsubmit = async (e) => {
      e.preventDefault();
      const type = $("hlth-ayuda-type").value;
      const reason = $("hlth-ayuda-reason").value.trim();
      const amount = Number($("hlth-ayuda-amount").value || 0);

      try {
        const created = await apiFetch("/api/health/ayuda/applications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ assistance_type: type, reason, estimated_amount: amount }),
        });
        ayudaApplications.unshift(created);
        showToast(`Submitted ${created.reference_code || "assistance application"}!`);
      } catch (_) {
        ayudaApplications.unshift({
          reference_code: `AYD-2026-${String(Math.floor(Math.random() * 9000) + 1000)}`,
          assistance_type: type,
          reason,
          estimated_amount: amount,
          submitted_at: new Date().toISOString(),
          status: "submitted",
        });
        showToast("Saved locally (connect backend /api/health to persist).");
      }

      renderAyuda();
      $("hlth-ayuda-modal").hidden = true;
      $("hlth-ayuda-form").reset();
    };

    document.addEventListener("visibilitychange", async () => {
      if (!document.hidden) {
        await loadHealthData();
        renderKpis();
        renderMedicines();
        renderMyMedicineRequests();
        renderAyuda();
        renderHistory();
      }
    });
  }

  async function init() {
    bindHeaderLogoFallbacks();
    bindEvents();
    await hydrateAuthUser();
    await loadHealthData();
    renderKpis();
    renderMedicines();
    renderMyMedicineRequests();
    renderAyuda();
    renderServices();
    renderHistory();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();