(function () {
  const STORAGE_KEY = "kb_registrations_records_v1";
  const API_BASE = window.KB_API_BASE || "http://127.0.0.1:8000/api";
  const PREVIEW_SLOTS = 5;
  const $ = (id) => document.getElementById(id);

  let petStep = 1;
  let petPreviewPage = 1;
  let regProofName = "";
  let vaxProofName = "";
  let lastReportedHeight = 0;

  const getTodayIso = () => new Date().toISOString().slice(0, 10);
  const makeRegRow = (regDate = "") => ({ regDate, orNo: "", expDate: "", official: "" });
  const makeVaxRow = () => ({ date: "", brand: "", lot: "", nextDate: "", vet: "" });

  let regHistoryRows = [makeRegRow(getTodayIso())];
  let vaccines = [makeVaxRow()];

  const escapeHtml = (v) => String(v || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const chk = (a) => (a ? "&#9746;" : "&#9744;");

  function getAuthToken() {
    const keys = ["kb_access_token", "kb_token", "access_token", "token"];
    for (const k of keys) {
      const val = localStorage.getItem(k) || sessionStorage.getItem(k);
      if (val) return val.replace(/^Bearer\s+/i, "").trim();
    }
    try {
      const rawUser = localStorage.getItem("kb_user") || sessionStorage.getItem("kb_user");
      const user = rawUser ? JSON.parse(rawUser) : null;
      if (user?.access_token) return String(user.access_token).replace(/^Bearer\s+/i, "").trim();
      if (user?.token) return String(user.token).replace(/^Bearer\s+/i, "").trim();
    } catch (_) {}
    return "";
  }

  function generateDraftTagNo() {
    const year = new Date().getFullYear();
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `PET-${year}-${rand}`;
  }

  function syncAutoTagNo(forceNew = false) {
    const input = $("pet-tag-no");
    if (!input) return;
    if (forceNew || !input.value.trim()) {
      input.value = generateDraftTagNo();
    }
    input.readOnly = true;
    input.setAttribute("aria-disabled", "true");
  }

  function syncAutoRegDate() {
    const input = $("pet-reg-date");
    if (!input) return;
    input.value = getTodayIso();
    input.readOnly = true;
    input.setAttribute("aria-disabled", "true");
  }

  function syncProofLabels() {
    if ($("pet-reg-proof-name")) {
      $("pet-reg-proof-name").textContent = regProofName ? `Attached: ${regProofName}` : "No proof uploaded yet (optional).";
    }
    if ($("pet-vax-proof-name")) {
      $("pet-vax-proof-name").textContent = vaxProofName ? `Attached: ${vaxProofName}` : "No proof uploaded yet (optional).";
    }
  }

  function reportHeight() {
    const workspace = document.querySelector(".reg-workspace");
    const rawHeight = workspace
      ? workspace.getBoundingClientRect().height + 24
      : Math.min(document.body.scrollHeight, 1500);
    const nextHeight = Math.max(720, Math.min(1600, Math.round(rawHeight)));
    if (Math.abs(nextHeight - lastReportedHeight) < 16) return;
    lastReportedHeight = nextHeight;
    window.parent.postMessage({ type: "KB_REG_HEIGHT", height: nextHeight }, "*");
  }

  function renderPageSwitcherInto(containerId, totalPages, currentPage, onSelect) {
    const el = $(containerId);
    if (!el) return;
    el.innerHTML = Array.from({ length: totalPages }, (_, i) => i + 1)
      .map((p) => `<button type="button" class="reg-page-btn ${p === currentPage ? "is-active" : ""}" data-page="${p}">Page ${p}</button>`)
      .join("");
    el.querySelectorAll("[data-page]").forEach((btn) => btn.addEventListener("click", () => onSelect(Number(btn.dataset.page))));
  }

  function setPetStep(step) {
    petStep = Math.max(1, Math.min(4, Number(step) || 1));
    document.querySelectorAll("[data-pet-step]").forEach((panel) => { panel.hidden = Number(panel.dataset.petStep) !== petStep; });
    document.querySelectorAll("[data-pet-step-btn]").forEach((btn) => {
      const n = Number(btn.dataset.petStepBtn);
      btn.classList.toggle("is-active", n === petStep);
      btn.classList.toggle("is-done", n < petStep);
    });
    if ($("pet-step-badge")) $("pet-step-badge").textContent = `STEP ${petStep} OF 4`;
    if ($("pet-step-prev")) $("pet-step-prev").hidden = petStep === 1;
    if ($("pet-step-next")) $("pet-step-next").hidden = petStep === 4;
    if ($("pet-open-submit-modal-btn")) $("pet-open-submit-modal-btn").hidden = petStep !== 4;
    petPreviewPage = petStep <= 2 ? 1 : 2;
    renderPetPreview();
    setTimeout(reportHeight, 30);
  }

  function renderRegHistoryInputs() {
    const container = $("pet-reg-rows-container");
    if (!container) return;
    container.innerHTML = regHistoryRows.map((row, idx) => `
      <div class="pet-vax-entry" data-reg-index="${idx}">
        <div class="pet-vax-entry-head">
          <span>Registration Row #${idx + 1}</span>
          ${regHistoryRows.length > 1 ? `<button type="button" class="reg-btn reg-btn-soft" data-remove-reg="${idx}" style="padding:4px 9px;font-size:11px;">Remove</button>` : ""}
        </div>
        <div class="reg-grid-2">
          <label class="reg-field"><span>Date of Registration</span><input class="reg-input" type="date" data-reg-field="regDate" value="${escapeHtml(row.regDate)}" /></label>
          <label class="reg-field"><span>Official Receipt Number</span><input class="reg-input" type="text" data-reg-field="orNo" placeholder="e.g. OR-2026-0091" value="${escapeHtml(row.orNo)}" /></label>
          <label class="reg-field"><span>Date of Expiration</span><input class="reg-input" type="date" data-reg-field="expDate" value="${escapeHtml(row.expDate)}" /></label>
          <label class="reg-field"><span>Name &amp; Signature (Barangay Official)</span><input class="reg-input" type="text" data-reg-field="official" placeholder="e.g. Kag. Reyes" value="${escapeHtml(row.official)}" /></label>
        </div>
      </div>`).join("");

    container.querySelectorAll("[data-reg-field]").forEach((input) => {
      input.addEventListener("input", () => {
        const idx = Number(input.closest("[data-reg-index]")?.dataset.regIndex);
        if (regHistoryRows[idx]) { regHistoryRows[idx][input.dataset.regField] = input.value; renderPetPreview(); }
      });
    });

    container.querySelectorAll("[data-remove-reg]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.removeReg);
        if (regHistoryRows.length <= 1) return;
        regHistoryRows.splice(idx, 1);
        renderRegHistoryInputs();
        renderPetPreview();
        setTimeout(reportHeight, 30);
      });
    });
  }

  function renderVaccineInputs() {
    const container = $("pet-vaccines-container");
    if (!container) return;
    container.innerHTML = vaccines.map((vax, idx) => `
      <div class="pet-vax-entry" data-vax-index="${idx}">
        <div class="pet-vax-entry-head">
          <span>Vaccine Record #${idx + 1}</span>
          ${vaccines.length > 1 ? `<button type="button" class="reg-btn reg-btn-soft" data-remove-vax="${idx}" style="padding:4px 9px;font-size:11px;">Remove</button>` : ""}
        </div>
        <div class="reg-grid-2">
          <label class="reg-field"><span>Date of Vaccination</span><input class="reg-input" type="date" data-vax-field="date" value="${escapeHtml(vax.date)}" /></label>
          <label class="reg-field"><span>Vaccine (Brand Name)</span><input class="reg-input" type="text" data-vax-field="brand" placeholder="e.g. Rabisin / Defensor" value="${escapeHtml(vax.brand)}" /></label>
          <label class="reg-field"><span>Manufacturer, Lot, Expiration</span><input class="reg-input" type="text" data-vax-field="lot" placeholder="e.g. Merial · Lot 44A · 2027-12" value="${escapeHtml(vax.lot)}" /></label>
          <label class="reg-field"><span>Date of Next Vaccination</span><input class="reg-input" type="date" data-vax-field="nextDate" value="${escapeHtml(vax.nextDate)}" /></label>
          <label class="reg-field reg-span-2"><span>Veterinarian</span><input class="reg-input" type="text" data-vax-field="vet" placeholder="e.g. Dr. Cruz, DVM" value="${escapeHtml(vax.vet)}" /></label>
        </div>
      </div>`).join("");

    container.querySelectorAll("[data-vax-field]").forEach((input) => {
      input.addEventListener("input", () => {
        const idx = Number(input.closest("[data-vax-index]")?.dataset.vaxIndex);
        if (vaccines[idx]) { vaccines[idx][input.dataset.vaxField] = input.value; renderPetPreview(); }
      });
    });

    container.querySelectorAll("[data-remove-vax]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.removeVax);
        if (vaccines.length <= 1) return;
        vaccines.splice(idx, 1);
        renderVaccineInputs();
        renderPetPreview();
        setTimeout(reportHeight, 30);
      });
    });
  }

  function buildPreviewPagesHtml() {
    syncAutoRegDate();
    syncAutoTagNo(false);
    const regDate = escapeHtml($("pet-reg-date")?.value || getTodayIso());
    const tagNo = escapeHtml($("pet-tag-no")?.value.trim() || "");
    const ownerLast = escapeHtml($("pet-owner-last")?.value.trim() || "");
    const ownerFirst = escapeHtml($("pet-owner-first")?.value.trim() || "");
    const ownerMiddle = escapeHtml($("pet-owner-middle")?.value.trim() || "");
    const ownerSuffix = escapeHtml($("pet-owner-suffix")?.value.trim() || "");
    const ownerDob = escapeHtml($("pet-owner-dob")?.value || "");
    const ownerGender = $("pet-owner-gender")?.value || "M";
    const ownerContact = escapeHtml($("pet-owner-contact")?.value.trim() || "");
    const ownerEmail = escapeHtml($("pet-owner-email")?.value.trim() || "");
    const ownerPurok = escapeHtml($("pet-owner-purok")?.value.trim() || "");
    const ownerBarangay = escapeHtml($("pet-owner-barangay")?.value.trim() || "");
    const ownerCity = escapeHtml($("pet-owner-city")?.value.trim() || "");
    const petName = escapeHtml($("pet-name")?.value.trim() || "");
    const petDob = escapeHtml($("pet-dob")?.value || "");
    const species = $("pet-species")?.value || "Canine";
    const breed = escapeHtml($("pet-breed")?.value.trim() || "");
    const sex = $("pet-sex")?.value || "Male";
    const color = escapeHtml($("pet-color")?.value.trim() || "");
    const habitat = $("pet-habitat")?.value || "Local";
    const origin = escapeHtml($("pet-origin")?.value.trim() || "");
    const repro = $("pet-repro")?.value || "Intact";

    const paddedRegRows = Array.from({ length: Math.max(PREVIEW_SLOTS, regHistoryRows.length) }, (_, i) => regHistoryRows[i] || makeRegRow(""));
    const paddedVaxRows = Array.from({ length: Math.max(PREVIEW_SLOTS, vaccines.length) }, (_, i) => vaccines[i] || makeVaxRow());

    const page1 = `
      <div class="pet-cert-sheet">
        <div class="pet-cert-top">
          <div class="pet-cert-office"><strong>Republic of the Philippines</strong><span>Barangay / Municipal Veterinary Office</span><span>Date: <strong>${regDate}</strong></span></div>
          <div class="pet-cert-banner">
            <div class="pet-cert-banner-title">Pet Registration Certificate</div>
            <div class="pet-cert-tag-box">
              <div class="pet-cert-tag-label"><span>Pet ID Tag No.</span><small>(Registration Number)</small></div>
              <div class="pet-cert-tag-val">${tagNo || "____"}</div>
            </div>
          </div>
        </div>
        <div class="pet-cert-grid">
          <div class="pet-cert-col">
            <div class="pet-cert-sec">Owner's Information</div>
            <div class="pet-cert-row"><div class="pet-cert-lbl">Last Name</div><div class="pet-cert-val">${ownerLast}</div></div>
            <div class="pet-cert-row"><div class="pet-cert-lbl">First Name</div><div class="pet-cert-val">${ownerFirst}</div></div>
            <div class="pet-cert-row"><div class="pet-cert-lbl">Middle Name</div><div class="pet-cert-val">${ownerMiddle}</div></div>
            <div class="pet-cert-row"><div class="pet-cert-lbl">Suffix</div><div class="pet-cert-val">${ownerSuffix}</div></div>
            <div class="pet-cert-row"><div class="pet-cert-lbl">Date of Birth</div><div class="pet-cert-val">${ownerDob}</div></div>
            <div class="pet-cert-row"><div class="pet-cert-lbl">Gender</div><div class="pet-cert-checks"><span>${chk(ownerGender === "M")} M</span><span>${chk(ownerGender === "F")} F</span></div></div>
            <div class="pet-cert-row"><div class="pet-cert-lbl">Contact No.</div><div class="pet-cert-val">${ownerContact}</div></div>
            <div class="pet-cert-row"><div class="pet-cert-lbl">Email</div><div class="pet-cert-val">${ownerEmail}</div></div>
            <div class="pet-cert-row"><div class="pet-cert-lbl">House/Sitio/Purok</div><div class="pet-cert-val">${ownerPurok}</div></div>
            <div class="pet-cert-row"><div class="pet-cert-lbl">Barangay</div><div class="pet-cert-val">${ownerBarangay}</div></div>
            <div class="pet-cert-row"><div class="pet-cert-lbl">Muni / City</div><div class="pet-cert-val">${ownerCity}</div></div>
          </div>
          <div class="pet-cert-col">
            <div class="pet-cert-sec">Pet Information</div>
            <div class="pet-cert-row"><div class="pet-cert-lbl">Name</div><div class="pet-cert-val">${petName}</div></div>
            <div class="pet-cert-row"><div class="pet-cert-lbl">Date of Birth</div><div class="pet-cert-val">${petDob}</div></div>
            <div class="pet-cert-row"><div class="pet-cert-lbl">Species</div><div class="pet-cert-checks"><span>${chk(species === "Canine")} Canine</span><span>${chk(species === "Feline")} Feline</span></div></div>
            <div class="pet-cert-row"><div class="pet-cert-lbl">Breed</div><div class="pet-cert-val">${breed}</div></div>
            <div class="pet-cert-row"><div class="pet-cert-lbl">Sex</div><div class="pet-cert-checks"><span>${chk(sex === "Male")} Male</span><span>${chk(sex === "Female")} Female</span></div></div>
            <div class="pet-cert-row"><div class="pet-cert-lbl">Color / Markings</div><div class="pet-cert-val">${color}</div></div>
            <div class="pet-cert-row"><div class="pet-cert-lbl">Habitat / Origin</div><div class="pet-cert-checks"><span>${chk(habitat === "Local")} Local</span><span>${chk(habitat === "Caged")} Caged</span><span>${chk(habitat === "Leashed")} Leashed</span><span>${chk(habitat === "House only")} House only</span><span>${chk(habitat === "Free roaming")} Free roaming</span><span>${chk(habitat === "Others")} Others</span></div></div>
            <div class="pet-cert-row"><div class="pet-cert-lbl">Specify Origin</div><div class="pet-cert-val">${origin}</div></div>
            <div class="pet-cert-row"><div class="pet-cert-lbl">Reproductive Status</div><div class="pet-cert-checks"><span>${chk(repro === "Intact")} Intact</span><span>${chk(repro.includes("Spayed"))} Spayed</span><span>${chk(repro.includes("Castrated"))} Castrated</span></div></div>
            <div class="pet-cert-row pet-cert-row-auth">
              <div class="pet-cert-lbl">Authorized Person<br />(Barangay/Officials)</div>
              <div class="pet-cert-val">
                <div class="pet-auth-block">
                  <div class="pet-auth-line"><strong>Name:</strong> <span class="pet-auth-note">to be filled by barangay officials</span></div>
                  <div class="pet-auth-line"><strong>Designation:</strong> <span class="pet-auth-note">to be filled by barangay officials</span></div>
                  <div class="pet-auth-line"><strong>Signature:</strong> <span class="pet-auth-note">to be filled by barangay officials</span></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>`;

    const page2 = `
      <div class="pet-vax-sheet">
        <div class="pet-vax-banner">Pet Registration</div>
        <table class="pet-vax-table"><thead><tr><th>Date</th><th>OR No.</th><th>Expiration</th><th>Official</th></tr></thead><tbody>${paddedRegRows.map((r) => `<tr><td>${escapeHtml(r.regDate)}</td><td>${escapeHtml(r.orNo)}</td><td>${escapeHtml(r.expDate)}</td><td>${escapeHtml(r.official)}</td></tr>`).join("")}</tbody></table>
        <div class="pet-vax-banner">Rabies Vaccination</div>
        <table class="pet-vax-table"><thead><tr><th>Date</th><th>Brand</th><th>Lot</th><th>Next</th><th>Vet</th></tr></thead><tbody>${paddedVaxRows.map((v) => `<tr><td>${escapeHtml(v.date)}</td><td>${escapeHtml(v.brand)}</td><td>${escapeHtml(v.lot)}</td><td>${escapeHtml(v.nextDate)}</td><td>${escapeHtml(v.vet)}</td></tr>`).join("")}</tbody></table>
      </div>`;

    return [page1, page2];
  }

  function renderConfirmProofSummary() {
    const el = $("pet-confirm-proof-summary");
    if (!el) return;
    el.innerHTML = `
      <div class="pet-confirm-proof-item"><strong>Registration History Proof:</strong> <span>${escapeHtml(regProofName || "None uploaded")}</span></div>
      <div class="pet-confirm-proof-item"><strong>Rabies Vaccination Proof:</strong> <span>${escapeHtml(vaxProofName || "None uploaded")}</span></div>
    `;
  }

  function renderPetPreview() {
    const pages = buildPreviewPagesHtml();
    const body = $("pet-preview-body");
    if (body) body.innerHTML = pages[petPreviewPage - 1];
    if ($("pet-preview-badge")) $("pet-preview-badge").textContent = `PAGE ${petPreviewPage} OF 2`;
    renderPageSwitcherInto("pet-page-switcher", 2, petPreviewPage, (p) => { petPreviewPage = p; renderPetPreview(); });

    if ($("pet-full-preview-modal") && !$("pet-full-preview-modal").hidden) {
      renderFullPreviewModal();
    }
    if ($("pet-confirm-modal") && !$("pet-confirm-modal").hidden) {
      renderConfirmPreviewModal();
    }
  }

  function renderFullPreviewModal() {
    const pages = buildPreviewPagesHtml();
    if ($("pet-full-preview-body")) $("pet-full-preview-body").innerHTML = pages[petPreviewPage - 1];
    renderPageSwitcherInto("pet-modal-page-switcher", 2, petPreviewPage, (p) => { petPreviewPage = p; renderPetPreview(); });
  }

  function renderConfirmPreviewModal() {
    const pages = buildPreviewPagesHtml();
    if ($("pet-confirm-preview-body")) {
      $("pet-confirm-preview-body").innerHTML = `<div style="display:flex;flex-direction:column;gap:14px;">${pages[0]}${pages[1]}</div>`;
    }
    renderConfirmProofSummary();
  }

  async function submitPetRegistration() {
    const submitBtn = $("pet-confirm-submit-btn");
    if (submitBtn) submitBtn.disabled = true;

    const today = getTodayIso();
    const ownerLast = $("pet-owner-last")?.value.trim() || "";
    const ownerFirst = $("pet-owner-first")?.value.trim() || "";
    const ownerMiddle = $("pet-owner-middle")?.value.trim() || "";
    const ownerSuffix = $("pet-owner-suffix")?.value.trim() || "";
    const owner = [ownerFirst, ownerMiddle, ownerLast, ownerSuffix].filter(Boolean).join(" ") || "Resident";
    const petName = $("pet-name")?.value.trim() || "Pet";
    const species = $("pet-species")?.value || "Canine";
    const breed = $("pet-breed")?.value.trim() || "";
    const sex = $("pet-sex")?.value || "Male";
    const repro = $("pet-repro")?.value || "Intact";
    const draftTagNo = $("pet-tag-no")?.value.trim() || generateDraftTagNo();

    const regProofFile = $("pet-reg-proof-file")?.files?.[0] || null;
    const vaxProofFile = $("pet-vax-proof-file")?.files?.[0] || null;

    const token = getAuthToken();
    const headers = token ? { Authorization: `Bearer ${token}` } : {};

    let created = null;
    try {
      let res;
      if (regProofFile || vaxProofFile) {
        const fd = new FormData();
        fd.append("owner_last_name", ownerLast || "Resident");
        fd.append("owner_first_name", ownerFirst || "Resident");
        fd.append("owner_middle_name", ownerMiddle);
        fd.append("owner_suffix", ownerSuffix);
        fd.append("owner_contact", $("pet-owner-contact")?.value.trim() || "");
        fd.append("owner_email", $("pet-owner-email")?.value.trim() || "");
        fd.append("owner_address", [
          $("pet-owner-purok")?.value.trim(),
          $("pet-owner-barangay")?.value.trim(),
          $("pet-owner-city")?.value.trim(),
        ].filter(Boolean).join(", "));
        fd.append("pet_name", petName);
        fd.append("species", species);
        fd.append("breed", breed);
        fd.append("sex", sex);
        fd.append("reproductive_status", repro);
        if (regProofFile) fd.append("reg_proof", regProofFile);
        if (vaxProofFile) fd.append("vax_proof", vaxProofFile);
        res = await fetch(`${API_BASE}/registrations/pet/upload`, {
          method: "POST",
          headers,
          body: fd,
        });
      } else {
        res = await fetch(`${API_BASE}/registrations/pet`, {
          method: "POST",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify({
            owner_full_name: owner,
            pet_name: petName,
            species,
            breed,
            sex,
            reproductive_status: repro,
            payload: {
              owner_dob: $("pet-owner-dob")?.value || "",
              owner_gender: $("pet-owner-gender")?.value || "M",
              owner_contact: $("pet-owner-contact")?.value.trim() || "",
              owner_email: $("pet-owner-email")?.value.trim() || "",
              owner_purok: $("pet-owner-purok")?.value.trim() || "",
              owner_barangay: $("pet-owner-barangay")?.value.trim() || "",
              owner_city: $("pet-owner-city")?.value.trim() || "",
              pet_dob: $("pet-dob")?.value || "",
              color: $("pet-color")?.value.trim() || "",
              habitat: $("pet-habitat")?.value || "Local",
              origin: $("pet-origin")?.value.trim() || "",
              registration_history: regHistoryRows,
              vaccines,
            },
          }),
        });
      }

      if (res.ok) {
        created = await res.json();
      } else {
        const errText = await res.text();
        console.warn("Pet registration API failed:", res.status, errText);
      }
    } catch (err) {
      console.warn("Pet registration API unreachable, saving locally:", err);
    }

    const finalTagNo = created?.tag_no || draftTagNo;
    const rec = {
      id: created?.id ? String(created.id) : finalTagNo,
      regNo: finalTagNo,
      type: "pet",
      tagNo: finalTagNo,
      title: `Pet Registration — ${created?.pet_name || petName} (${created?.species || species})`,
      owner: created?.owner_full_name || owner,
      status: created?.status || "submitted",
      submittedAt: (created?.submitted_at || today).slice(0, 10),
      claimedAt: created?.claimed_at ? String(created.claimed_at).slice(0, 10) : "",
      softCopyUrl: created?.soft_copy_url || "",
      regProofName,
      vaxProofName,
    };

    try {
      const cur = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      cur.unshift(rec);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cur));
    } catch (_) {}

    window.parent.postMessage({ type: "KB_REG_SUBMITTED", record: rec, synced: Boolean(created) }, "*");
    if ($("pet-confirm-modal")) $("pet-confirm-modal").hidden = true;
    regProofName = "";
    vaxProofName = "";
    if ($("pet-reg-proof-file")) $("pet-reg-proof-file").value = "";
    if ($("pet-vax-proof-file")) $("pet-vax-proof-file").value = "";
    syncProofLabels();
    setPetStep(1);
    syncAutoRegDate();
    syncAutoTagNo(true);
    renderPetPreview();
    if (submitBtn) submitBtn.disabled = false;
  }

  function init() {
    syncAutoRegDate();
    syncAutoTagNo(true);
    syncProofLabels();
    renderRegHistoryInputs();
    renderVaccineInputs();
    document.querySelectorAll("[data-pet-step-btn]").forEach((btn) => btn.addEventListener("click", () => setPetStep(Number(btn.dataset.petStepBtn))));
    $("pet-step-prev")?.addEventListener("click", () => setPetStep(petStep - 1));
    $("pet-step-next")?.addEventListener("click", () => setPetStep(petStep + 1));
    $("reg-pet-form")?.addEventListener("input", renderPetPreview);
    $("pet-add-reg-row-btn")?.addEventListener("click", () => { regHistoryRows.push(makeRegRow("")); renderRegHistoryInputs(); renderPetPreview(); setTimeout(reportHeight, 30); });
    $("pet-add-vaccine-btn")?.addEventListener("click", () => { vaccines.push(makeVaxRow()); renderVaccineInputs(); renderPetPreview(); setTimeout(reportHeight, 30); });

    $("pet-reg-proof-file")?.addEventListener("change", (e) => {
      regProofName = e.target?.files?.[0]?.name || "";
      syncProofLabels();
      renderPetPreview();
    });
    $("pet-vax-proof-file")?.addEventListener("change", (e) => {
      vaxProofName = e.target?.files?.[0]?.name || "";
      syncProofLabels();
      renderPetPreview();
    });

    $("pet-full-preview-btn")?.addEventListener("click", () => {
      renderFullPreviewModal();
      if ($("pet-full-preview-modal")) $("pet-full-preview-modal").hidden = false;
    });
    $("pet-full-preview-close")?.addEventListener("click", () => {
      if ($("pet-full-preview-modal")) $("pet-full-preview-modal").hidden = true;
    });

    $("pet-open-submit-modal-btn")?.addEventListener("click", () => {
      renderConfirmPreviewModal();
      if ($("pet-confirm-modal")) $("pet-confirm-modal").hidden = false;
    });
    $("pet-confirm-close")?.addEventListener("click", () => {
      if ($("pet-confirm-modal")) $("pet-confirm-modal").hidden = true;
    });
    $("pet-confirm-back")?.addEventListener("click", () => {
      if ($("pet-confirm-modal")) $("pet-confirm-modal").hidden = true;
    });
    $("pet-confirm-submit-btn")?.addEventListener("click", submitPetRegistration);

    $("reg-pet-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      renderConfirmPreviewModal();
      if ($("pet-confirm-modal")) $("pet-confirm-modal").hidden = false;
    });

    window.addEventListener("message", (event) => {
      const data = event.data;
      if (!data || typeof data !== "object") return;
      if (data.type === "KB_REG_STICKY_TOP") {
        const card = document.querySelector(".reg-preview-card");
        if (card) {
          const topPx = Math.max(12, Math.min(600, Number(data.top) || 12));
          card.style.top = `${topPx}px`;
        }
      }
    });

    setPetStep(1);
    window.addEventListener("load", () => setTimeout(reportHeight, 60));
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();