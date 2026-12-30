(function () {
  const STORAGE_KEY = "kb_registrations_records_v1";
  const $ = (id) => document.getElementById(id);

  const MODULE_PATHS = {
    volunteer: "./volunteer/volunteer.html",
    senior: "./senior/senior.html",
    pwd: "./pwd/pwd.html",
    pet: "./pet/pet.html",
  };

  const KPI_LABELS = {
    all: "My Registration (All Modules)",
    pet: "My Registration — Pet Registry",
    senior: "My Registration — Senior Citizen ID /Update",
    pwd: "My Registration — PWD Registry/Update",
    volunteer: "My Registration — Volunteer & SK Sign ups",
  };

  let activeTab = "my-registration";
  let typeFilter = "all";
  let records = [];
  let activeQrRec = null;
  let editingId = null;
  let toastTimer = null;

  function escapeHtml(v) {
    return String(v || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(msg) {
    const el = $("reg-toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2600);
  }

  function syncFrameStickyOffset() {
    const frame = $("reg-module-frame");
    if (!frame || frame.closest(".reg-module-shell")?.hidden) return;
    const rect = frame.getBoundingClientRect();
    const offsetTop = Math.max(12, Math.round(-rect.top + 12));
    frame.contentWindow?.postMessage({ type: "KB_REG_STICKY_TOP", top: offsetTop }, "*");
  }

  function loadRecords() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      records = Array.isArray(parsed) && parsed.length ? parsed : [];
    } catch (_) {
      records = [];
    }
    if (!records.length) {
      records = [
        {
          id: "REG-2026-0001",
          type: "pet",
          title: "Pet Registration — Mochi (Canine)",
          owner: "Carmela Delos Reyes",
          status: "claimed",
          submittedAt: "2026-12-20",
          claimedAt: "2026-12-24",
        },
      ];
      saveRecords();
    }
  }

  function saveRecords() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch (_) {}
  }

  function updateKpis() {
    if ($("reg-kpi-pet")) $("reg-kpi-pet").textContent = String(records.filter((r) => r.type === "pet").length);
    if ($("reg-kpi-senior")) $("reg-kpi-senior").textContent = String(records.filter((r) => r.type === "senior").length);
    if ($("reg-kpi-pwd")) $("reg-kpi-pwd").textContent = String(records.filter((r) => r.type === "pwd").length);
    if ($("reg-kpi-volunteer")) $("reg-kpi-volunteer").textContent = String(records.filter((r) => r.type === "volunteer").length);

    document.querySelectorAll("[data-kpi-type]").forEach((card) => {
      card.classList.toggle("is-active", typeFilter !== "all" && card.dataset.kpiType === typeFilter);
    });
    if ($("reg-tracker-heading")) {
      $("reg-tracker-heading").textContent = KPI_LABELS[typeFilter] || KPI_LABELS.all;
    }
  }

  function renderTracker() {
    const list = $("reg-tracker-list");
    if (!list) return;
    const filtered = typeFilter === "all" ? records : records.filter((r) => r.type === typeFilter);

    if (!filtered.length) {
      list.innerHTML = `<div class="reg-muted" style="padding:18px 0;">No registrations in this category yet.</div>`;
      return;
    }

    const stages = [
      { key: "submitted", title: "Submitted" },
      { key: "review", title: "In Review" },
      { key: "ready", title: "Ready for Pickup" },
      { key: "claimed", title: "Claimed" },
    ];
    const order = ["submitted", "review", "ready", "claimed"];

    list.innerHTML = filtered
      .map((rec) => {
        const isCancelled = rec.status === "cancelled";
        const currentIdx = Math.max(0, order.indexOf(rec.status === "approved" ? "claimed" : rec.status));
        const pillText = isCancelled
          ? "• CANCELLED"
          : rec.status === "claimed" || rec.status === "approved"
          ? "• CLAIMED"
          : rec.status === "ready"
          ? "• READY FOR PICKUP"
          : rec.status === "review"
          ? "• IN REVIEW"
          : "• SUBMITTED";
        const stepperHtml = stages
          .map((st, idx) => {
            const isDone = !isCancelled && idx <= currentIdx;
            const isCurrent = !isCancelled && idx === currentIdx;
            const subText = isCancelled ? "Cancelled" : idx === 0 ? rec.submittedAt || "Submitted" : idx === 3 && rec.claimedAt ? rec.claimedAt : isDone ? "Done" : "Pending";
            return `<div class="reg-stepper-node ${isDone ? "is-done" : ""} ${isCurrent ? "is-current" : ""}"><div class="reg-stepper-circle"></div><div class="reg-stepper-title">${st.title}</div><div class="reg-stepper-sub">${escapeHtml(subText)}</div></div>`;
          })
          .join("");

        const cancelBtn = !isCancelled && rec.status !== "claimed"
          ? `<button type="button" class="reg-btn reg-btn-soft" data-cancel="${escapeHtml(rec.id)}">Cancel</button>`
          : "";

        return `
          <article class="reg-tracker-item">
            <div class="reg-tracker-left">
              <div class="reg-tracker-title">${escapeHtml(rec.id)} · ${escapeHtml(rec.title)}</div>
              <div class="reg-tracker-meta">Applicant: ${escapeHtml(rec.owner)} · ${escapeHtml(rec.submittedAt)}</div>
              <span class="reg-status-pill ${isCancelled ? "is-cancelled" : ""}">${pillText}</span>
            </div>
            <div class="reg-tracker-center"><div class="reg-stepper">${stepperHtml}</div></div>
            <div class="reg-tracker-right">
              <div class="reg-claim-actions">
                <button type="button" class="reg-btn reg-btn-soft" data-edit="${escapeHtml(rec.id)}">Edit</button>
                ${cancelBtn}
                <button type="button" class="reg-btn reg-btn-danger" data-delete="${escapeHtml(rec.id)}">Delete</button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    list.querySelectorAll("[data-edit]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const rec = records.find((r) => r.id === btn.dataset.edit);
        if (!rec) return;
        editingId = rec.id;
        if ($("reg-edit-title")) $("reg-edit-title").value = rec.title || "";
        if ($("reg-edit-owner")) $("reg-edit-owner").value = rec.owner || "";
        if ($("reg-edit-modal")) $("reg-edit-modal").hidden = false;
      })
    );

    list.querySelectorAll("[data-cancel]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const rec = records.find((r) => r.id === btn.dataset.cancel);
        if (!rec) return;
        rec.status = "cancelled";
        saveRecords();
        updateKpis();
        renderTracker();
        showToast(`Cancelled ${rec.id}.`);
      })
    );

    list.querySelectorAll("[data-delete]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const targetId = btn.dataset.delete;
        records = records.filter((r) => r.id !== targetId);
        saveRecords();
        updateKpis();
        renderTracker();
        showToast(`Deleted ${targetId}.`);
      })
    );
  }

  function setTab(tab) {
    activeTab = tab === "my-registration" || MODULE_PATHS[tab] ? tab : "my-registration";
    document.querySelectorAll("[data-reg-tab]").forEach((btn) => {
      const isActive = btn.dataset.regTab === activeTab;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
    });

    const isMyReg = activeTab === "my-registration";
    if ($("reg-my-view")) $("reg-my-view").hidden = !isMyReg;
    if ($("reg-module-shell")) $("reg-module-shell").hidden = isMyReg;

    if (!isMyReg && $("reg-module-frame")) {
      $("reg-module-frame").style.height = "920px";
      $("reg-module-frame").src = MODULE_PATHS[activeTab];
      setTimeout(syncFrameStickyOffset, 120);
    }
  }

  function hydrateUser() {
    try {
      const raw = localStorage.getItem("kb_user") || sessionStorage.getItem("kb_user");
      const user = raw ? JSON.parse(raw) : null;
      if (!user) return;
      const name = user.full_name || user.first_name || "Resident";
      if ($("reg-user-name")) $("reg-user-name").textContent = name;
      if ($("reg-user-meta")) $("reg-user-meta").textContent = user.is_verified || user.status === "verified" ? "(Verified Resident)" : "(Pending Verification)";
      const parts = name.trim().split(/\s+/);
      if ($("reg-user-avatar-initials")) {
        $("reg-user-avatar-initials").textContent = parts.length > 1 ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase() : name.slice(0, 2).toUpperCase();
      }
    } catch (_) {}
  }

  function bindEvents() {
    document.querySelectorAll("[data-reg-tab]").forEach((btn) => btn.addEventListener("click", () => setTab(btn.dataset.regTab)));

    document.querySelectorAll("[data-kpi-type]").forEach((card) =>
      card.addEventListener("click", () => {
        const clicked = card.dataset.kpiType || "all";
        typeFilter = typeFilter === clicked ? "all" : clicked;
        updateKpis();
        renderTracker();
      })
    );

    $("reg-clear-filter-btn")?.addEventListener("click", () => {
      typeFilter = "all";
      updateKpis();
      renderTracker();
    });

    $("reg-edit-close")?.addEventListener("click", () => {
      editingId = null;
      if ($("reg-edit-modal")) $("reg-edit-modal").hidden = true;
    });
    $("reg-edit-cancel")?.addEventListener("click", () => {
      editingId = null;
      if ($("reg-edit-modal")) $("reg-edit-modal").hidden = true;
    });
    $("reg-edit-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!editingId) return;
      const rec = records.find((r) => r.id === editingId);
      if (rec) {
        rec.title = $("reg-edit-title")?.value.trim() || rec.title;
        rec.owner = $("reg-edit-owner")?.value.trim() || rec.owner;
        saveRecords();
        renderTracker();
        showToast(`Updated ${rec.id}.`);
      }
      editingId = null;
      if ($("reg-edit-modal")) $("reg-edit-modal").hidden = true;
    });

    $("reg-avatar-btn")?.addEventListener("click", () => {
      window.location.href = "../../index.html#residents";
    });
    $("reg-demo-claim-btn")?.addEventListener("click", () => {
      if (!records.length) return;
      records[0].status = "claimed";
      records[0].claimedAt = new Date().toISOString().slice(0, 10);
      saveRecords();
      updateKpis();
      renderTracker();
      showToast(`Marked ${records[0].id} as Claimed.`);
    });
    $("reg-qr-close")?.addEventListener("click", () => {
      if ($("reg-qr-modal")) $("reg-qr-modal").hidden = true;
    });

    window.addEventListener("scroll", syncFrameStickyOffset, { passive: true });
    window.addEventListener("resize", syncFrameStickyOffset, { passive: true });

    window.addEventListener("message", (event) => {
      const data = event.data;
      if (!data || typeof data !== "object") return;
      if (data.type === "KB_REG_HEIGHT" && $("reg-module-frame")) {
        const frame = $("reg-module-frame");
        const nextHeight = Math.max(760, Math.min(1800, Math.round(Number(data.height) || 920)));
        const prevHeight = parseInt(frame.style.height || "0", 10) || 0;
        if (Math.abs(nextHeight - prevHeight) >= 16) {
          frame.style.height = `${nextHeight}px`;
        }
      }
      if (data.type === "KB_REG_SUBMITTED" && data.record) {
        records.unshift(data.record);
        saveRecords();
        updateKpis();
        renderTracker();
        showToast(`Submitted ${data.record.id}.`);
      }
    });
  }

  function init() {
    const params = new URLSearchParams(window.location.search);
    const requestedTab = params.get("tab");
    loadRecords();
    hydrateUser();
    bindEvents();
    const validTab = requestedTab === "my-registration" || MODULE_PATHS[requestedTab] ? requestedTab : "my-registration";
    setTab(validTab);
    updateKpis();
    renderTracker();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();