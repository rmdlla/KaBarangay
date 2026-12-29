(function () {
  const API_ORIGIN = "http://127.0.0.1:8000";
  const BRGY_LOGO_KEY = "kb_barangay_logo_url";
  const STORAGE_KEY = "kb_facility_bookings_v1";
  const $ = (id) => document.getElementById(id);

  let currentUser = null;
  let activeTab = "catalog";
  let toastTimer = null;
  let activeQrRecord = null;
  let activeCancelRecord = null;
  let facilities = [];
  let bookings = [];

  const BOOKING_STEPS = [
    { key: "submitted", label: "Submitted" },
    { key: "reviewing", label: "Reviewing" },
    { key: "approved", label: "Approved" },
    { key: "completed", label: "Completed" },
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
    const el = $("bk-toast");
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

  function normalizeCategory(cat) {
    const raw = String(cat || "").toLowerCase();
    return raw === "equipment" ? "Equipment" : "Venue";
  }

  function normalizeFacility(item) {
    return {
      id: item.id,
      name: item.name,
      category: normalizeCategory(item.category),
      capacity: item.capacity_label || `${item.total_units || 1} unit(s) available`,
      fee_label: item.fee_label || "OTC Barangay Desk",
      total_units: Number(item.total_units || 1),
      status: item.is_active === false ? "unavailable" : "available",
    };
  }

  function normalizeBooking(row) {
    return {
      id: row.id,
      reference_code: row.reference_code,
      item_id: row.facility_id,
      item_name: row.facility_name || "Facility",
      category: normalizeCategory(row.facility_category),
      event_date: String(row.event_date || "").slice(0, 10),
      time_slot: row.time_slot,
      qty: Number(row.quantity || 1),
      purpose: row.purpose,
      status: String(row.status || "submitted").toLowerCase(),
      qr_payload: row.qr_payload || "",
      submitted_at: row.created_at || new Date().toISOString(),
    };
  }

  function loadBookingsCache() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      bookings = Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      bookings = [];
    }
  }

  function saveBookingsCache() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
    } catch (_) {}
  }

  async function syncFacilitiesFromApi() {
    const data = await apiFetch("/api/bookings/facilities");
    facilities = Array.isArray(data) ? data.map(normalizeFacility) : [];
  }

  async function syncBookingsFromApi() {
    const data = await apiFetch("/api/bookings/me");
    bookings = Array.isArray(data) ? data.map(normalizeBooking) : [];
    saveBookingsCache();
  }

  function openCancelModal(booking) {
    if (!booking?.id) return;
    activeCancelRecord = booking;
    if ($("bk-cancel-summary")) {
      $("bk-cancel-summary").innerHTML = `Booking: <strong>${escapeHtml(booking.reference_code)}</strong> · ${escapeHtml(booking.item_name)}`;
    }
    if ($("bk-cancel-reason")) $("bk-cancel-reason").value = "";
    if ($("bk-cancel-notes")) $("bk-cancel-notes").value = "";
    if ($("bk-cancel-modal")) $("bk-cancel-modal").hidden = false;
  }

  function closeCancelModal() {
    activeCancelRecord = null;
    if ($("bk-cancel-modal")) $("bk-cancel-modal").hidden = true;
  }

  async function submitCancelBooking(e) {
    e.preventDefault();
    if (!activeCancelRecord?.id) return;

    const reason = ($("bk-cancel-reason")?.value || "").trim();
    const notes = ($("bk-cancel-notes")?.value || "").trim();
    if (!reason || !notes) {
      showToast("Please select and specify a cancellation reason.");
      return;
    }

    const btn = $("bk-cancel-confirm");
    if (btn) btn.disabled = true;

    try {
      const updated = await apiFetch(`/api/bookings/${activeCancelRecord.id}/cancel`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, details: notes }),
      });
      const normalized = normalizeBooking(updated);
      bookings = bookings.map((b) => (b.id === normalized.id ? normalized : b));
      saveBookingsCache();
      renderKpis();
      renderBookings();
      renderHistory();
      closeCancelModal();
      showToast(`Cancelled ${normalized.reference_code}.`);
    } catch (err) {
      showToast(err?.message || "Failed to cancel booking.");
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function buildQrPayload(record) {
    const uid = currentUser?.id || "resident";
    const brgyId = currentUser?.barangay_id || "0";
    return record.qr_payload || `KB|BKG|${record.reference_code}|BRGY:${brgyId}|UID:${uid}`;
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
    link.download = `${record.reference_code}-qr.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  function openQrModal(record) {
    activeQrRecord = record;
    const payload = buildQrPayload(record);

    if ($("bk-qr-ref")) $("bk-qr-ref").textContent = record.reference_code;
    if ($("bk-qr-meta")) $("bk-qr-meta").textContent = `${record.item_name} · ${record.event_date} · ${record.time_slot}`;
    if ($("bk-qr-payload")) $("bk-qr-payload").textContent = payload;

    drawQrMatrix($("bk-qr-canvas"), payload);
    $("bk-qr-modal").hidden = false;
  }

  function renderLiveStepper(currentStatus, dateMap = {}) {
    const statusKey = String(currentStatus || "submitted").toLowerCase();
    const activeIdx = Math.max(0, BOOKING_STEPS.findIndex((s) => s.key === statusKey));

    const nodes = BOOKING_STEPS.map((step, idx) => {
      let cls = "";
      if (idx < activeIdx) cls = "is-done";
      else if (idx === activeIdx) cls = "is-current";
      const sub = dateMap[step.key] || (idx < activeIdx ? "Done" : idx === activeIdx ? "Current" : "Pending");
      return `
        <div class="bk-step ${cls}">
          <span class="bk-step-dot"></span>
          <span class="bk-step-title">${escapeHtml(step.label)}</span>
          <span class="bk-step-sub">${escapeHtml(sub)}</span>
        </div>
      `;
    }).join("");

    return `
      <div>
        <div class="bk-tracker-label">Live tracker</div>
        <div class="bk-stepper">${nodes}</div>
      </div>
    `;
  }

  function bindHeaderLogoFallbacks() {
    document.querySelectorAll(".bk-logos img[data-fallback-id]").forEach((img) => {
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

    if ($("bk-user-name")) $("bk-user-name").textContent = `${fullName}!`;
    const purok = user?.street_purok || user?.barangay_name || "Purok 3";
    const statusLabel = user?.status === "active" ? "Verified" : "Resident";
    if ($("bk-user-meta")) $("bk-user-meta").textContent = `(${purok} · ${statusLabel})`;

    const avatarImg = $("bk-user-avatar-img");
    const avatarInitials = $("bk-user-avatar-initials");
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

    if ($("bk-res-name")) $("bk-res-name").value = fullName;
    if ($("bk-res-contact")) $("bk-res-contact").value = `${purok} · ${user?.mobile_number || "No mobile"}`;

    let logoUrl = user?.barangay_logo_url || "";
    if (!logoUrl) {
      try { logoUrl = localStorage.getItem(BRGY_LOGO_KEY) || ""; } catch (_) {}
    }
    const img = $("bk-barangay-logo");
    const fb = $("bk-barangay-logo-fallback");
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
    const active = bookings.filter((b) => !["completed", "cancelled", "rejected"].includes(b.status)).length;
    const approved = bookings.filter((b) => b.status === "approved").length;

    $("bk-catalog-count").textContent = String(facilities.length);
    $("bk-my-count").textContent = String(bookings.length);
    $("bk-kpi-available").textContent = `${facilities.length} Available`;
    $("bk-kpi-active").textContent = `${active} Active Bookings`;
    $("bk-kpi-approved").textContent = `${approved} Approved`;
  }

  function renderCatalog() {
    const q = ($("bk-search")?.value || "").trim().toLowerCase();
    const cat = $("bk-cat-filter")?.value || "";

    const filtered = facilities.filter((f) => {
      if (q && !`${f.name} ${f.category} ${f.capacity}`.toLowerCase().includes(q)) return false;
      if (cat && f.category !== cat) return false;
      return true;
    });

    const grid = $("bk-catalog-grid");
    if (!filtered.length) {
      grid.innerHTML = `<p class="bk-sub-note">No facilities or equipment configured yet by barangay officials.</p>`;
      return;
    }

    grid.innerHTML = filtered.map((f) => `
      <article class="bk-card">
        <div>
          <span class="bk-badge badge-ok">${escapeHtml(f.category)} · Available</span>
          <h3>${escapeHtml(f.name)}</h3>
          <p class="bk-sub-note">${escapeHtml(f.capacity)}</p>
          <p class="bk-sub-note">${escapeHtml(f.fee_label)}</p>
        </div>
        <button type="button" class="bk-primary-btn" data-book-id="${f.id}">
          Book Now
        </button>
      </article>
    `).join("");

    grid.querySelectorAll("[data-book-id]").forEach((btn) => {
      btn.onclick = () => openBookingModal(Number(btn.dataset.bookId));
    });
  }

  function renderBookings() {
    const list = $("bk-my-list");
    $("bk-list-count").textContent = String(bookings.length);
    if (!bookings.length) {
      list.innerHTML = `<p class="bk-sub-note">Wala ka pang facility booking. Pumili sa Venues &amp; Equipment tab.</p>`;
      return;
    }

    list.innerHTML = bookings.map((b, idx) => {
      const st = String(b.status || "submitted").toLowerCase();
      const badgeCls = st === "approved" || st === "completed" ? "badge-ok" : ["cancelled", "rejected"].includes(st) ? "badge-out" : "badge-low";
      const badgeText = st === "submitted" ? "• SUBMITTED · REVIEWING" : `• ${st.toUpperCase()}`;
      const canCancel = ["submitted", "reviewing", "approved"].includes(st) && Boolean(b.id);
      const dateMap = { submitted: formatShortDate(b.submitted_at) };
      return `
        <article class="bk-row-card bk-tracker-card">
          <div class="bk-tracker-main">
            <div class="bk-tracker-top">
              <div>
                <h3 class="bk-tracker-title">Active Booking: ${escapeHtml(b.item_name)}</h3>
                <div class="bk-tracker-meta">
                  Ref: <strong>${escapeHtml(b.reference_code)}</strong> · Event: ${escapeHtml(b.event_date)} · ${escapeHtml(b.time_slot)} · Qty: ${escapeHtml(b.qty)}
                </div>
                <div class="bk-tracker-meta">${escapeHtml(b.purpose)}</div>
              </div>
              <span class="bk-badge ${badgeCls}">${escapeHtml(badgeText)}</span>
            </div>
            ${renderLiveStepper(st, dateMap)}
          </div>

          <aside class="bk-claim-pass" aria-label="Claim pass">
            <div class="bk-claim-label">CLAIM PASS</div>
            <button type="button" class="bk-claim-qr-btn" data-bk-qr="${idx}" title="Expand QR Pass">
              <canvas class="bk-claim-qr-canvas" data-bk-qr-canvas="${idx}" width="96" height="96"></canvas>
            </button>
            <div class="bk-claim-ref">${escapeHtml(b.reference_code)}</div>
            <div class="bk-claim-sub">Hall Desk · OTC Cash / Deposit</div>
            <div class="bk-claim-actions">
              <button type="button" class="bk-claim-dl-btn" data-bk-dl="${idx}">↓ Download QR Pass (PNG)</button>
              ${canCancel ? `<button type="button" class="bk-claim-cancel-btn" data-bk-cancel="${idx}">Cancel Request</button>` : ""}
            </div>
          </aside>
        </article>
      `;
    }).join("");

    list.querySelectorAll("[data-bk-qr-canvas]").forEach((canvas) => {
      const rec = bookings[Number(canvas.dataset.bkQrCanvas)];
      if (rec) drawQrMatrix(canvas, buildQrPayload(rec));
    });

    list.querySelectorAll("[data-bk-qr]").forEach((btn) => {
      btn.onclick = () => {
        const rec = bookings[Number(btn.dataset.bkQr)];
        if (rec) openQrModal(rec);
      };
    });

    list.querySelectorAll("[data-bk-dl]").forEach((btn) => {
      btn.onclick = () => {
        const rec = bookings[Number(btn.dataset.bkDl)];
        if (rec) downloadQrPng(rec);
      };
    });

    list.querySelectorAll("[data-bk-cancel]").forEach((btn) => {
      btn.onclick = () => {
        const rec = bookings[Number(btn.dataset.bkCancel)];
        if (rec) openCancelModal(rec);
      };
    });
  }

  function renderHistory() {
    const hist = bookings.filter((b) => ["completed", "cancelled", "rejected"].includes(b.status));
    $("bk-history-count").textContent = String(hist.length);
    const el = $("bk-rail-history");
    if (!hist.length) {
      el.innerHTML = `<small class="bk-count-label">No completed bookings yet.</small>`;
      return;
    }
    el.innerHTML = hist.map((h) => `
      <div class="bk-row-card">
        <div>
          <strong>${escapeHtml(h.reference_code)}</strong>
          <p class="bk-sub-note">${escapeHtml(h.item_name)} · ${escapeHtml(h.status)}</p>
        </div>
      </div>
    `).join("");
  }

  function openBookingModal(presetId) {
    const sel = $("bk-item-select");
    if (!facilities.length) {
      showToast("No facilities available from officials yet.");
      return;
    }
    sel.innerHTML = facilities.map((f) => `<option value="${f.id}">${escapeHtml(f.name)} (${escapeHtml(f.category)})</option>`).join("");
    if (presetId) sel.value = String(presetId);
    if (!$("bk-event-date").value) {
      const d = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
      $("bk-event-date").value = d;
    }
    $("bk-booking-modal").hidden = false;
  }

  function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll("[data-bk-tab]").forEach((b) => b.classList.toggle("is-active", b.dataset.bkTab === tab));
    $("bk-panel-catalog").hidden = tab !== "catalog";
    $("bk-panel-my-bookings").hidden = tab !== "my-bookings";
    $("bk-panel-rules").hidden = tab !== "rules";
  }

  function bindEvents() {
    const dash = getDashboardUrl();
    $("bk-back-home-link").href = dash;
    $("bk-logo-home-link").href = dash;

    document.querySelectorAll("[data-bk-tab]").forEach((b) => { b.onclick = () => switchTab(b.dataset.bkTab); });
    document.querySelectorAll("[data-bk-tab-jump]").forEach((b) => { b.onclick = () => switchTab(b.dataset.bkTabJump); });

    $("bk-open-modal-btn").onclick = () => openBookingModal();
    $("bk-modal-close").onclick = () => { $("bk-booking-modal").hidden = true; };
    $("bk-modal-cancel").onclick = () => { $("bk-booking-modal").hidden = true; };

    $("bk-qr-close").onclick = () => { $("bk-qr-modal").hidden = true; };
    $("bk-qr-copy").onclick = async () => {
      if (!activeQrRecord?.reference_code) return;
      try {
        await navigator.clipboard.writeText(activeQrRecord.reference_code);
        showToast(`Copied ${activeQrRecord.reference_code}`);
      } catch (_) {
        showToast(activeQrRecord.reference_code);
      }
    };
    $("bk-qr-download").onclick = () => downloadQrPng(activeQrRecord);

    $("bk-cancel-close").onclick = closeCancelModal;
    $("bk-cancel-keep").onclick = closeCancelModal;
    $("bk-cancel-form").onsubmit = submitCancelBooking;

    $("bk-search").oninput = renderCatalog;
    $("bk-cat-filter").onchange = renderCatalog;

    $("bk-booking-form").onsubmit = async (e) => {
      e.preventDefault();
      const itemId = Number($("bk-item-select").value);
      const qty = Number($("bk-qty").value || 1);
      const purpose = $("bk-purpose").value.trim();

      const payload = {
        facility_id: itemId,
        event_date: $("bk-event-date").value,
        time_slot: $("bk-time-slot").value,
        quantity: qty,
        purpose,
        contact_number: currentUser?.mobile_number || null,
      };

      try {
        const created = await apiFetch("/api/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const record = normalizeBooking(created);
        bookings.unshift(record);
        saveBookingsCache();
        renderKpis();
        renderBookings();
        renderHistory();
        $("bk-booking-modal").hidden = true;
        $("bk-booking-form").reset();
        switchTab("my-bookings");
        showToast(`Submitted ${record.reference_code}!`);
      } catch (err) {
        showToast(err?.message || "Failed to submit booking.");
      }
    };
  }

  async function init() {
    bindHeaderLogoFallbacks();
    bindEvents();
    loadBookingsCache();
    await hydrateAuthUser();

    try {
      await syncFacilitiesFromApi();
    } catch (_) {
      facilities = [];
    }

    try {
      await syncBookingsFromApi();
    } catch (_) {}

    renderKpis();
    renderCatalog();
    renderBookings();
    renderHistory();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();