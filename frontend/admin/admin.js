(function () {
  const OFFICIAL_ROLES = [
    "barangay_captain",
    "secretary",
    "treasurer",
    "kagawad",
    "sk_chairman",
    "staff",
  ];

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getApiBase() {
    return window.kbAuth?.apiBase || "http://127.0.0.1:8000/api";
  }

  function getToken() {
    return window.kbAuth?.getToken?.() || "";
  }

  async function apiRequest(path, options = {}) {
    const token = getToken();
    const res = await fetch(`${getApiBase()}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...(options.headers || {}),
      },
    });

    let data = null;
    try {
      data = await res.json();
    } catch (_) {}

    if (!res.ok) {
      throw new Error(data?.detail || `Request failed (${res.status}).`);
    }
    return data;
  }

  function renderShell(container, currentUser) {
    container.innerHTML = `
      <section class="kb-admin-shell">
        <div class="kb-admin-card">
          <div class="kb-admin-header">
            <div>
              <h1 class="kb-admin-title">Official Account Approvals</h1>
              <p class="kb-admin-meta">
                Signed in as <strong>${escapeHtml(currentUser?.email || "Admin")}</strong>
                (${escapeHtml(currentUser?.role || "admin")} · Barangay #${escapeHtml(currentUser?.barangay_id ?? "-")})
              </p>
            </div>
            <div class="kb-admin-actions">
              <button type="button" class="kb-admin-btn" id="kb-admin-refresh">Refresh Queue</button>
              <button type="button" class="kb-admin-btn" id="kb-admin-logout">Sign Out</button>
            </div>
          </div>

          <div id="kb-admin-status" class="kb-admin-status kb-admin-status--info" hidden></div>

          <div class="kb-admin-table-wrap">
            <table class="kb-admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Mobile</th>
                  <th>Requested Role</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody id="kb-admin-rows">
                <tr><td colspan="6">Loading pending officials...</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    `;
  }

  function setStatus(message, isError = false) {
    const box = document.getElementById("kb-admin-status");
    if (!box) return;
    box.textContent = message;
    box.hidden = !message;
    box.className = `kb-admin-status ${
      isError ? "kb-admin-status--error" : "kb-admin-status--info"
    }`;
  }

  function renderRows(rows) {
    const tbody = document.getElementById("kb-admin-rows");
    if (!tbody) return;

    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="6">No pending official registrations right now.</td></tr>`;
      return;
    }

    tbody.innerHTML = rows
      .map((u) => {
        const fullName = [u.first_name, u.middle_name, u.last_name]
          .filter(Boolean)
          .join(" ");
        const optionsHtml = OFFICIAL_ROLES.map(
          (r) =>
            `<option value="${r}" ${u.role === r ? "selected" : ""}>${r.replace("_", " ")}</option>`
        ).join("");

        return `
          <tr data-user-id="${u.id}">
            <td>${escapeHtml(fullName)}</td>
            <td>${escapeHtml(u.email)}</td>
            <td>${escapeHtml(u.mobile_number)}</td>
            <td>
              <select class="kb-admin-role-select" data-role-select="${u.id}">
                ${optionsHtml}
              </select>
            </td>
            <td><span class="kb-admin-badge">${escapeHtml(u.status)}</span></td>
            <td>
              <div class="kb-admin-actions">
                <button type="button" class="kb-admin-btn kb-admin-btn--approve" data-decision="approve" data-user-id="${u.id}">
                  Approve
                </button>
                <button type="button" class="kb-admin-btn kb-admin-btn--reject" data-decision="reject" data-user-id="${u.id}">
                  Reject
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  window.initAdminApprovalPage = async function (targetSelector = "#app-view") {
    const container = document.querySelector(targetSelector);
    if (!container) return;

    document.body.classList.remove("auth-active-mode");

    const user = (await window.kbAuth?.restoreSession?.()) || window.kbAuth?.getUser?.();
    if (!user || !getToken()) {
      window.kbAuth?.logout?.("auth/login");
      return;
    }

    renderShell(container, user);

    const loadQueue = async () => {
      setStatus("Loading pending official accounts...", false);
      try {
        const pending = await apiRequest("/admin/officials/pending");
        renderRows(pending);
        setStatus(`${pending.length} pending official account(s) in queue.`, false);
      } catch (err) {
        renderRows([]);
        setStatus(err.message || "Failed to load pending officials.", true);
      }
    };

    document.getElementById("kb-admin-refresh")?.addEventListener("click", loadQueue);
    document.getElementById("kb-admin-logout")?.addEventListener("click", () => {
      window.kbAuth?.logout?.("auth/login");
    });

    container.addEventListener("click", async (e) => {
      const btn = e.target.closest("button[data-decision][data-user-id]");
      if (!btn) return;

      const userId = Number(btn.dataset.userId);
      const decision = btn.dataset.decision;
      const select = container.querySelector(`select[data-role-select="${userId}"]`);
      const role = select?.value || null;

      const rowButtons = container.querySelectorAll(`tr[data-user-id="${userId}"] button`);
      rowButtons.forEach((b) => (b.disabled = true));

      try {
        const result = await apiRequest(`/admin/officials/${userId}/review`, {
          method: "PATCH",
          body: JSON.stringify({ decision, role }),
        });
        setStatus(`${result.email}: ${result.message}`, false);
        await loadQueue();
      } catch (err) {
        setStatus(err.message || "Review action failed.", true);
        rowButtons.forEach((b) => (b.disabled = false));
      }
    });

    await loadQueue();
  };
})();