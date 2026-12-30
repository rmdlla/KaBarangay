(function () {
  const STORAGE_KEY = "kb_registrations_records_v1";
  const $ = (id) => document.getElementById(id);

  let spStep = 1;
  let spPreviewPage = 1;
  let spPhotoUrl = "";
  let spValidIdFileNames = [];
  let rawSpSignatureSrc = "";
  let processedSpSignatureUrl = "";
  let lastReportedHeight = 0;

  const getTodayIso = () => new Date().toISOString().slice(0, 10);
  const EDUC_LEVELS = ["Elementary", "High School", "College", "Vocational", "Master's Degree", "Doctorate"];

  let spFamilyRows = [{ name: "", birthday: "", occupation: "", relationship: "", civilStatus: "", income: "" }];
  let spEducRows = [
    { level: "Elementary", school: "", course: "" },
    { level: "High School", school: "", course: "" },
    { level: "College", school: "", course: "" },
    { level: "Vocational", school: "", course: "" },
    { level: "Master's Degree", school: "", course: "" },
    { level: "Doctorate", school: "", course: "" },
  ];
  let spEmpRows = [{ company: "", position: "", income: "", years: "" }];
  let spAssocRows = [{ name: "", address: "", dateJoined: "", position: "" }];

  const escapeHtml = (v) => String(v || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const chk = (a) => (a ? "&#9746;" : "&#9744;");

  function generateDraftOscaNo() {
    const year = new Date().getFullYear();
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `OSCA-${year}-${rand}`;
  }

  function syncAutoIdNo(forceNew = false) {
    const input = $("sp-id-no");
    if (!input) return;
    if (forceNew || !input.value.trim()) {
      input.value = generateDraftOscaNo();
    }
    input.readOnly = true;
    input.setAttribute("aria-disabled", "true");
  }

  function syncAutoDate() {
    const input = $("sp-date");
    if (!input) return;
    input.value = getTodayIso();
    input.readOnly = true;
    input.setAttribute("aria-disabled", "true");
  }

  function renderValidIdFileList() {
    const meta = $("sp-valid-id-file-name");
    const list = $("sp-valid-id-file-list");
    if (meta) {
      meta.textContent = spValidIdFileNames.length
        ? `${spValidIdFileNames.length} file(s) attached. You can add more or remove any item.`
        : "No valid ID uploaded yet. You can select or add multiple files.";
    }
    if (!list) return;
    list.innerHTML = spValidIdFileNames
      .map((name, idx) => `<span class="sp-file-chip">${escapeHtml(name)}<button type="button" class="sp-file-chip-rm" data-rm-id-file="${idx}" aria-label="Remove ${escapeHtml(name)}">&times;</button></span>`)
      .join("");
    list.querySelectorAll("[data-rm-id-file]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.rmIdFile);
        spValidIdFileNames.splice(idx, 1);
        renderValidIdFileList();
        renderConfirmProofSummary();
        setTimeout(reportHeight, 30);
      });
    });
  }

  function reportHeight() {
    const workspace = document.querySelector(".reg-workspace");
    const rawHeight = workspace
      ? workspace.getBoundingClientRect().height + 24
      : Math.min(document.body.scrollHeight, 1500);
    const nextHeight = Math.max(720, Math.min(1800, Math.round(rawHeight)));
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

  function setSpStep(step) {
    spStep = Math.max(1, Math.min(6, Number(step) || 1));
    document.querySelectorAll("[data-sp-step]").forEach((panel) => { panel.hidden = Number(panel.dataset.spStep) !== spStep; });
    document.querySelectorAll("[data-sp-step-btn]").forEach((btn) => {
      const n = Number(btn.dataset.spStepBtn);
      btn.classList.toggle("is-active", n === spStep);
      btn.classList.toggle("is-done", n < spStep);
    });
    if ($("sp-step-badge")) $("sp-step-badge").textContent = `PAGE ${spStep} OF 6`;
    if ($("sp-step-prev")) $("sp-step-prev").hidden = spStep === 1;
    if ($("sp-step-next")) $("sp-step-next").hidden = spStep === 6;
    if ($("sp-open-submit-modal-btn")) $("sp-open-submit-modal-btn").hidden = spStep !== 6;
    spPreviewPage = spStep <= 2 ? 1 : 2;
    renderSeniorPreview();
    setTimeout(reportHeight, 30);
  }

  function removeWhiteBackground(dataUrl, threshold) {
    return new Promise((resolve) => {
      if (!dataUrl) return resolve("");
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const scale = img.width > 520 ? 520 / img.width : 1;
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(dataUrl);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = imageData.data;
        for (let i = 0; i < d.length; i += 4) {
          const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          const sat = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);
          if (lum >= threshold && sat <= 26) d[i + 3] = 0;
          else if (lum >= threshold - 22 && sat <= 34) d[i + 3] = Math.max(0, Math.min(255, Math.round(d[i + 3] * ((threshold - lum) / 22))));
        }
        ctx.putImageData(imageData, 0, 0);
        resolve(canvas.toDataURL("image/png"));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  async function refreshSpSignaturePreview() {
    const removeBg = Boolean($("sp-sig-remove-bg")?.checked);
    const threshold = Number($("sp-sig-threshold")?.value || 232);
    if ($("sp-sig-threshold-val")) $("sp-sig-threshold-val").textContent = String(threshold);
    processedSpSignatureUrl = rawSpSignatureSrc ? (removeBg ? await removeWhiteBackground(rawSpSignatureSrc, threshold) : rawSpSignatureSrc) : "";
    renderSeniorPreview();
  }

  function renderFieldControl(f, val) {
    if (f.type === "select" && Array.isArray(f.options)) {
      return `<select class="reg-input" data-f="${f.key}">${f.options.map((opt) => `<option value="${escapeHtml(opt)}" ${val === opt ? "selected" : ""}>${escapeHtml(opt)}</option>`).join("")}</select>`;
    }
    return `<input class="reg-input" type="${f.type || "text"}" data-f="${f.key}" placeholder="${escapeHtml(f.placeholder || "")}" value="${escapeHtml(val)}" />`;
  }

  function renderRows(containerId, rows, fields, labelPrefix, addBtnId, factory) {
    const el = $(containerId);
    if (!el) return;
    el.innerHTML = rows.map((r, i) => `
      <div class="pet-vax-entry" data-idx="${i}">
        <div class="pet-vax-entry-head"><span>${labelPrefix} #${i + 1}</span>${rows.length > 1 ? `<button type="button" class="reg-btn reg-btn-soft" data-rm="${i}" style="padding:4px 10px;font-size:11px;">Remove</button>` : ""}</div>
        <div class="reg-grid-2">
          ${fields.map((f) => `<label class="reg-field ${f.span2 ? "reg-span-2" : ""}"><span>${f.label}</span>${renderFieldControl(f, r[f.key])}</label>`).join("")}
        </div>
      </div>`).join("");
    el.querySelectorAll("[data-f]").forEach((inp) => {
      const evt = inp.tagName === "SELECT" ? "change" : "input";
      inp.addEventListener(evt, () => {
        const i = Number(inp.closest("[data-idx]")?.dataset.idx);
        if (rows[i]) { rows[i][inp.dataset.f] = inp.value; renderSeniorPreview(); }
      });
    });
    el.querySelectorAll("[data-rm]").forEach((btn) => btn.addEventListener("click", () => {
      rows.splice(Number(btn.dataset.rm), 1);
      renderRows(containerId, rows, fields, labelPrefix, addBtnId, factory);
      renderSeniorPreview();
      setTimeout(reportHeight, 30);
    }));
    const addBtn = $(addBtnId);
    if (addBtn && !addBtn.dataset.bound) {
      addBtn.dataset.bound = "1";
      addBtn.addEventListener("click", () => {
        rows.push(factory());
        renderRows(containerId, rows, fields, labelPrefix, addBtnId, factory);
        renderSeniorPreview();
        setTimeout(reportHeight, 30);
      });
    }
  }

  function buildSeniorPreviewPagesHtml() {
    syncAutoIdNo(false);
    syncAutoDate();
    const idNo = escapeHtml($("sp-id-no")?.value.trim() || "");
    const date = escapeHtml($("sp-date")?.value || "");
    const first = escapeHtml($("sp-first-name")?.value.trim() || "");
    const middle = escapeHtml($("sp-middle-name")?.value.trim() || "");
    const last = escapeHtml($("sp-last-name")?.value.trim() || "");
    const fullAddr = [$("sp-addr-house")?.value.trim(), $("sp-addr-street")?.value.trim(), $("sp-addr-brgy")?.value.trim(), $("sp-addr-city")?.value.trim(), $("sp-addr-prov-region")?.value.trim()].filter(Boolean).map(escapeHtml).join(", ");
    const tel = escapeHtml($("sp-tel")?.value.trim() || "");
    const mobile = escapeHtml($("sp-contact")?.value.trim() || "");
    const email = escapeHtml($("sp-email")?.value.trim() || "");
    const dob = escapeHtml($("sp-dob")?.value || "");
    const pob = escapeHtml($("sp-pob")?.value.trim() || "");
    const sex = $("sp-sex")?.value || "";
    const civil = $("sp-civil")?.value || "";
    const blood = $("sp-blood")?.value || "";
    const religion = escapeHtml($("sp-religion")?.value.trim() || "");
    const empStat = $("sp-emp-status")?.value || "";
    const gsis = escapeHtml($("sp-gsis")?.value.trim() || "");
    const sss = escapeHtml($("sp-sss")?.value.trim() || "");
    const tin = escapeHtml($("sp-tin")?.value.trim() || "");
    const philhealth = escapeHtml($("sp-philhealth")?.value.trim() || "");
    const classification = $("sp-classification")?.value || "";
    const pension = $("sp-pension")?.value || "";
    const emergName = escapeHtml($("sp-emerg-name")?.value.trim() || "");
    const emergContact = escapeHtml($("sp-emerg-contact")?.value.trim() || "");
    const emergAddr = escapeHtml($("sp-emerg-addr")?.value.trim() || "");
    const selectedIds = Array.from(document.querySelectorAll("#sp-valid-id-checks input[type='checkbox']:checked")).map((b) => b.value);
    const sigFullName = escapeHtml($("sp-sig-fullname")?.value.trim() || [first, middle, last].filter(Boolean).join(" "));
    const photoHtml = spPhotoUrl ? `<img src="${spPhotoUrl}" alt="2x2 Photo" />` : `2" x 2"<br />Photo`;
    const sigHtml = processedSpSignatureUrl ? `<img class="osca-sig-img" src="${processedSpSignatureUrl}" alt="Senior Signature" />` : "";

    const pensionBrackets = ["P1,000.00 to P4,999.00", "P5,000.00 to P9,999.00", "P10,000.00 to P14,999.00", "P15,000.00 to P19,999.00", "P20,000.00 to P24,999.00", "P25,000.00 to P29,999.00", "P30,000.00 to P34,999.00", "P35,000.00 to P39,999.00", "P40,000.00 to P44,999.00", "P45,000.00 above"];
    const famRowsHtml = Array.from({ length: Math.max(6, spFamilyRows.length) }, (_, i) => { const r = spFamilyRows[i] || {}; return `<tr><td>${escapeHtml(r.name)}</td><td>${escapeHtml(r.birthday)}</td><td>${escapeHtml(r.occupation)}</td><td>${escapeHtml(r.relationship)}</td><td>${escapeHtml(r.civilStatus)}</td><td>${escapeHtml(r.income)}</td></tr>`; }).join("");
    const educRowsHtml = EDUC_LEVELS.map((lvl) => { const m = spEducRows.find((r) => r.level === lvl) || {}; return `<tr><td>${lvl}</td><td>${escapeHtml(m.school)}</td><td>${escapeHtml(m.course)}</td></tr>`; }).join("");
    const empRowsHtml = Array.from({ length: Math.max(4, spEmpRows.length) }, (_, i) => { const r = spEmpRows[i] || {}; return `<tr><td>${escapeHtml(r.company)}</td><td>${escapeHtml(r.position)}</td><td>${escapeHtml(r.income)}</td><td>${escapeHtml(r.years)}</td></tr>`; }).join("");
    const assocRowsHtml = Array.from({ length: Math.max(4, spAssocRows.length) }, (_, i) => { const r = spAssocRows[i] || {}; return `<tr><td>${escapeHtml(r.name)}</td><td>${escapeHtml(r.address)}</td><td>${escapeHtml(r.dateJoined)}</td><td>${escapeHtml(r.position)}</td></tr>`; }).join("");
    const validIds = ["Baptismal Certificate", "GSIS ID / SSS ID", "Barangay Clearance", "Marriage Certificate", "Birth Certificate", "Passport", "Comelec ID", "Postal ID", "Driver's License", "Voter's ID"];

    const page1 = `
      <div class="osca-page">
        <div class="osca-head"><div class="osca-head-center"><h4 class="osca-head-title">Office of the Senior Citizens Affairs Registration Form</h4><p class="osca-head-sub">A. Basic Personal Information · Page 1</p></div><div class="osca-photo">${photoHtml}</div></div>
        <div class="osca-row"><span class="osca-lbl">Membership No.:</span><span class="osca-val">${idNo || "&nbsp;"}</span><span class="osca-lbl">Date:</span><span class="osca-val">${date || "&nbsp;"}</span></div>
        <div class="osca-row"><span class="osca-lbl">Name:</span><div class="osca-name-grid" style="flex:1;"><div class="osca-name-col"><div class="osca-name-val">${first || "&nbsp;"}</div><div class="osca-name-sub">First Name</div></div><div class="osca-name-col"><div class="osca-name-val">${middle || "&nbsp;"}</div><div class="osca-name-sub">Middle Name</div></div><div class="osca-name-col"><div class="osca-name-val">${last || "&nbsp;"}</div><div class="osca-name-sub">Surname</div></div></div></div>
        <div class="osca-row"><span class="osca-lbl">Address:</span><span class="osca-val osca-val-wide">${fullAddr || "&nbsp;"}</span></div>
        <div class="osca-row"><span class="osca-lbl">Tel:</span><span class="osca-val">${tel || "&nbsp;"}</span><span class="osca-lbl">Mobile:</span><span class="osca-val">${mobile || "&nbsp;"}</span></div>
        <div class="osca-row"><span class="osca-lbl">E-mail:</span><span class="osca-val osca-val-wide">${email || "&nbsp;"}</span></div>
        <div class="osca-row"><span class="osca-lbl">Birthdate:</span><span class="osca-val">${dob || "&nbsp;"}</span><span class="osca-lbl">Place of Birth:</span><span class="osca-val osca-val-wide">${pob || "&nbsp;"}</span></div>
        <div class="osca-checks"><span class="osca-lbl">Sex:</span><span>${chk(sex === "M")} M</span><span>${chk(sex === "F")} F</span></div>
        <div class="osca-checks"><span class="osca-lbl">Civil Status:</span>${["Single", "Married", "Separated", "Divorced", "Widowed"].map((s) => `<span>${chk(civil === s)} ${s}</span>`).join("")}</div>
        <div class="osca-checks"><span class="osca-lbl">Blood Type:</span>${["O+", "A+", "A-", "B+", "B-", "AB+", "AB-"].map((bt) => `<span>${chk(blood === bt)} ${bt}</span>`).join("")}</div>
        <div class="osca-row"><span class="osca-lbl">Religion:</span><span class="osca-val osca-val-wide">${religion || "&nbsp;"}</span></div>
        <div class="osca-row"><span class="osca-lbl">GSIS:</span><span class="osca-val">${gsis || "&nbsp;"}</span><span class="osca-lbl">SSS:</span><span class="osca-val">${sss || "&nbsp;"}</span><span class="osca-lbl">TIN:</span><span class="osca-val">${tin || "&nbsp;"}</span><span class="osca-lbl">PhilHealth:</span><span class="osca-val">${philhealth || "&nbsp;"}</span></div>
        <div class="osca-checks"><span class="osca-lbl">Employment Status:</span>${["Self-Employed", "Employed", "Unemployed", "Others"].map((e) => `<span>${chk(empStat === e)} ${e}</span>`).join("")}</div>
        <div class="osca-checks"><span class="osca-lbl">Classification:</span>${["Pensioner", "Indigent", "Supported"].map((c) => `<span>${chk(classification === c)} ${c}</span>`).join("")}</div>
        <div class="osca-checks"><span class="osca-lbl">Monthly Pension:</span>${pensionBrackets.map((b) => `<span>${chk(pension === b)} ${b}</span>`).join("")}</div>
        <div class="osca-row"><span class="osca-lbl">In Case of Emergency:</span><span class="osca-val osca-val-wide">${emergName || "&nbsp;"}</span><span class="osca-lbl">Contact No:</span><span class="osca-val">${emergContact || "&nbsp;"}</span></div>
        <div class="osca-row"><span class="osca-lbl">Address:</span><span class="osca-val osca-val-wide">${emergAddr || "&nbsp;"}</span></div>
        <div class="osca-sec">B. Family Composition</div>
        <table class="osca-table"><thead><tr><th>Name</th><th>Birthday</th><th>Occupation</th><th>Relationship</th><th>Civil Status</th><th>Income</th></tr></thead><tbody>${famRowsHtml}</tbody></table>
      </div>`;

    const page2 = `
      <div class="osca-page">
        <div class="osca-sec">C. Educational Background</div>
        <table class="osca-table"><thead><tr><th>Level</th><th>School</th><th>Course</th></tr></thead><tbody>${educRowsHtml}</tbody></table>
        <div class="osca-sec">D. Employment</div>
        <table class="osca-table"><thead><tr><th>Institution / Company</th><th>Position</th><th>Monthly Income</th><th>Years of Service</th></tr></thead><tbody>${empRowsHtml}</tbody></table>
        <div class="osca-sec">E. Associations</div>
        <table class="osca-table"><thead><tr><th>Name</th><th>Address</th><th>Date of Membership</th><th>Position</th></tr></thead><tbody>${assocRowsHtml}</tbody></table>
        <div class="osca-sec">F. Valid Identification Presented</div>
        <div class="osca-two-col">${validIds.map((idLabel) => `<div>${chk(selectedIds.includes(idLabel))} ${idLabel}</div>`).join("")}</div>
        <p class="osca-cert">I HEREBY CERTIFIED THAT, above information is true and correct to the best of my knowledge and ability.</p>
        <div class="osca-sig-senior">
          <div class="osca-sig-box">
            <div class="osca-sig-visual">
              ${sigHtml}
              ${sigFullName ? `<div class="osca-sig-printed">${sigFullName}</div>` : ""}
            </div>
            <div class="osca-sig-line">Signature over Printed Name / Thumbmark<br />Senior Citizen</div>
          </div>
        </div>
        <div class="osca-cert" style="margin-bottom:6px;">CERTIFIED &amp; CORRECT:</div>
        <div class="osca-sig-three"><div class="osca-sig-box">Barangay President<br />Signature over Printed Name</div><div class="osca-sig-box">Barangay Chairman<br />Signature over Printed Name</div><div class="osca-sig-box">OSCA Head<br />Signature over Printed Name</div></div>
        <div class="osca-footer-qr"><div class="osca-qr-box">QR</div><div><div>CTC No. ___________________</div><div>Issued at: _________________</div><div>Issued on: _________________</div></div></div>
      </div>`;

    return [page1, page2];
  }

  function renderConfirmProofSummary() {
    const el = $("sp-confirm-proof-summary");
    if (!el) return;
    const filesText = spValidIdFileNames.length
      ? spValidIdFileNames.map((n) => escapeHtml(n)).join(", ")
      : "None uploaded";
    el.innerHTML = `<div class="sp-confirm-proof-item"><strong>Uploaded Valid IDs / Proofs (${spValidIdFileNames.length}):</strong> <span>${filesText}</span></div>`;
  }

  function renderSeniorPreview() {
    const body = $("sp-preview-body");
    if (!body) return;
    const pages = buildSeniorPreviewPagesHtml();
    body.innerHTML = pages[spPreviewPage - 1];
    if ($("sp-preview-badge")) $("sp-preview-badge").textContent = `OSCA · PAGE ${spPreviewPage} OF 2`;
    renderPageSwitcherInto("sp-page-switcher", 2, spPreviewPage, (p) => { spPreviewPage = p; renderSeniorPreview(); });

    if ($("sp-full-preview-modal") && !$("sp-full-preview-modal").hidden) {
      renderFullPreviewModal();
    }
    if ($("sp-confirm-modal") && !$("sp-confirm-modal").hidden) {
      renderConfirmPreviewModal();
    }
  }

  function renderFullPreviewModal() {
    const pages = buildSeniorPreviewPagesHtml();
    if ($("sp-full-preview-body")) $("sp-full-preview-body").innerHTML = pages[spPreviewPage - 1];
    renderPageSwitcherInto("sp-modal-page-switcher", 2, spPreviewPage, (p) => { spPreviewPage = p; renderSeniorPreview(); });
  }

  function renderConfirmPreviewModal() {
    const pages = buildSeniorPreviewPagesHtml();
    if ($("sp-confirm-preview-body")) {
      $("sp-confirm-preview-body").innerHTML = `<div style="display:flex;flex-direction:column;gap:14px;">${pages[0]}${pages[1]}</div>`;
    }
    renderConfirmProofSummary();
  }

  function submitSeniorRegistration() {
    const owner = [$("sp-first-name")?.value.trim(), $("sp-last-name")?.value.trim()].filter(Boolean).join(" ") || "Senior Resident";
    const membershipNo = $("sp-id-no")?.value.trim() || generateDraftOscaNo();
    const rec = {
      id: membershipNo,
      type: "senior",
      membershipNo,
      title: "Senior Citizen (OSCA) ID Renewal",
      owner,
      status: "submitted",
      submittedAt: $("sp-date")?.value || getTodayIso(),
      claimedAt: "",
      validIdFileNames: [...spValidIdFileNames],
    };
    try {
      const cur = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      cur.unshift(rec);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cur));
    } catch (_) {}
    window.parent.postMessage({ type: "KB_REG_SUBMITTED", record: rec }, "*");
    if ($("sp-confirm-modal")) $("sp-confirm-modal").hidden = true;
    spValidIdFileNames = [];
    if ($("sp-valid-id-file")) $("sp-valid-id-file").value = "";
    renderValidIdFileList();
    setSpStep(1);
    syncAutoIdNo(true);
    syncAutoDate();
    renderSeniorPreview();
  }

  function init() {
    syncAutoIdNo(true);
    syncAutoDate();
    renderValidIdFileList();
    renderRows("sp-family-container", spFamilyRows, [
      { key: "name", label: "Name", placeholder: "e.g. Maria Dela Cruz" },
      { key: "birthday", label: "Birthday", type: "date" },
      { key: "occupation", label: "Occupation", placeholder: "e.g. Teacher / Retired" },
      { key: "relationship", label: "Relationship", placeholder: "e.g. Spouse / Daughter" },
      { key: "civilStatus", label: "Civil Status", placeholder: "e.g. Married / Single" },
      { key: "income", label: "Income", placeholder: "e.g. P15,000 / N/A" },
    ], "Family Member", "sp-add-family-btn", () => ({ name: "", birthday: "", occupation: "", relationship: "", civilStatus: "", income: "" }));

    renderRows("sp-educ-container", spEducRows, [
      { key: "level", label: "Level", type: "select", options: EDUC_LEVELS },
      { key: "school", label: "School", placeholder: "e.g. San Pablo Central School" },
      { key: "course", label: "Course", placeholder: "e.g. BS Education (or N/A)", span2: true },
    ], "Education Row", "sp-add-educ-btn", () => ({ level: "College", school: "", course: "" }));

    renderRows("sp-emp-container", spEmpRows, [
      { key: "company", label: "Institution / Company", placeholder: "e.g. DepEd / ABC Corp." },
      { key: "position", label: "Position", placeholder: "e.g. Teacher / Clerk" },
      { key: "income", label: "Monthly Income", placeholder: "e.g. P20,000" },
      { key: "years", label: "Years of Service", placeholder: "e.g. 15 years" },
    ], "Employment Row", "sp-add-emp-btn", () => ({ company: "", position: "", income: "", years: "" }));

    renderRows("sp-assoc-container", spAssocRows, [
      { key: "name", label: "Name", placeholder: "e.g. Senior Citizens Assoc." },
      { key: "address", label: "Address", placeholder: "e.g. Brgy. San Diego Hall" },
      { key: "dateJoined", label: "Date of Membership", type: "date" },
      { key: "position", label: "Position", placeholder: "e.g. Member / Officer" },
    ], "Association Row", "sp-add-assoc-btn", () => ({ name: "", address: "", dateJoined: "", position: "" }));

    document.querySelectorAll("[data-sp-step-btn]").forEach((btn) => btn.addEventListener("click", () => setSpStep(Number(btn.dataset.spStepBtn))));
    $("sp-step-prev")?.addEventListener("click", () => setSpStep(spStep - 1));
    $("sp-step-next")?.addEventListener("click", () => setSpStep(spStep + 1));
    $("reg-senior-form")?.addEventListener("input", renderSeniorPreview);
    $("reg-senior-form")?.addEventListener("change", renderSeniorPreview);

    $("sp-photo-file")?.addEventListener("change", (e) => {
      const file = e.target?.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => { spPhotoUrl = String(reader.result || ""); renderSeniorPreview(); };
      reader.readAsDataURL(file);
    });

    $("sp-valid-id-file")?.addEventListener("change", (e) => {
      const picked = Array.from(e.target?.files || []);
      picked.forEach((f) => {
        if (f.name && !spValidIdFileNames.includes(f.name)) {
          spValidIdFileNames.push(f.name);
        }
      });
      e.target.value = "";
      renderValidIdFileList();
      renderConfirmProofSummary();
      setTimeout(reportHeight, 30);
    });

    $("sp-sig-file")?.addEventListener("change", (e) => {
      const file = e.target?.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => { rawSpSignatureSrc = String(reader.result || ""); await refreshSpSignaturePreview(); };
      reader.readAsDataURL(file);
    });
    $("sp-sig-remove-bg")?.addEventListener("change", refreshSpSignaturePreview);
    $("sp-sig-threshold")?.addEventListener("input", refreshSpSignaturePreview);
    $("sp-sig-clear")?.addEventListener("click", () => { rawSpSignatureSrc = ""; processedSpSignatureUrl = ""; if ($("sp-sig-file")) $("sp-sig-file").value = ""; renderSeniorPreview(); });

    $("sp-full-preview-btn")?.addEventListener("click", () => {
      renderFullPreviewModal();
      if ($("sp-full-preview-modal")) $("sp-full-preview-modal").hidden = false;
    });
    $("sp-full-preview-close")?.addEventListener("click", () => {
      if ($("sp-full-preview-modal")) $("sp-full-preview-modal").hidden = true;
    });

    $("sp-open-submit-modal-btn")?.addEventListener("click", () => {
      renderConfirmPreviewModal();
      if ($("sp-confirm-modal")) $("sp-confirm-modal").hidden = false;
    });
    $("sp-confirm-close")?.addEventListener("click", () => {
      if ($("sp-confirm-modal")) $("sp-confirm-modal").hidden = true;
    });
    $("sp-confirm-back")?.addEventListener("click", () => {
      if ($("sp-confirm-modal")) $("sp-confirm-modal").hidden = true;
    });
    $("sp-confirm-submit-btn")?.addEventListener("click", submitSeniorRegistration);

    $("reg-senior-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      renderConfirmPreviewModal();
      if ($("sp-confirm-modal")) $("sp-confirm-modal").hidden = false;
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

    setSpStep(1);
    window.addEventListener("load", () => setTimeout(reportHeight, 60));
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();