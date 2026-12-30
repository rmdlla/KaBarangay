(function () {
  const STORAGE_KEY = "kb_registrations_records_v1";
  const $ = (id) => document.getElementById(id);

  let pwdStep = 1;
  let pwdPhotoUrl = "";
  let pwdReqFileNames = [];
  let lastReportedHeight = 0;

  const getTodayIso = () => new Date().toISOString().slice(0, 10);
  const escapeHtml = (v) => String(v || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const chk = (a) => (a ? "&#9746;" : "&#9744;");

  function splitFamilyName(raw) {
    const clean = String(raw || "").trim();
    if (!clean) return { last: "", first: "", middle: "" };
    if (clean.includes(",")) {
      const parts = clean.split(",").map((p) => p.trim());
      return {
        last: parts[0] || "",
        first: parts[1] || "",
        middle: parts.slice(2).join(" ") || "",
      };
    }
    const tokens = clean.split(/\s+/);
    if (tokens.length === 1) return { last: tokens[0], first: "", middle: "" };
    if (tokens.length === 2) return { last: tokens[1], first: tokens[0], middle: "" };
    return {
      last: tokens[tokens.length - 1],
      first: tokens[0],
      middle: tokens.slice(1, -1).join(" "),
    };
  }

  function generateDraftPwdNo() {
    const year = new Date().getFullYear();
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `PWD-${year}-${rand}`;
  }

  function syncAutoRegNo(forceNew = false) {
    const input = $("pwd-reg-no");
    if (!input) return;
    if (forceNew || !input.value.trim()) {
      input.value = generateDraftPwdNo();
    }
    input.readOnly = true;
    input.setAttribute("aria-disabled", "true");
  }

  function syncAutoDate() {
    const input = $("pwd-date");
    if (!input) return;
    input.value = getTodayIso();
    input.readOnly = true;
    input.setAttribute("aria-disabled", "true");
  }

  function reportHeight() {
    const workspace = document.querySelector(".reg-workspace");
    const rawHeight = workspace
      ? workspace.getBoundingClientRect().height + 24
      : Math.min(document.body.scrollHeight, 1500);
    const nextHeight = Math.max(720, Math.min(1700, Math.round(rawHeight)));
    if (Math.abs(nextHeight - lastReportedHeight) < 16) return;
    lastReportedHeight = nextHeight;
    window.parent.postMessage({ type: "KB_REG_HEIGHT", height: nextHeight }, "*");
  }

  function setPwdStep(step) {
    pwdStep = Math.max(1, Math.min(2, Number(step) || 1));
    document.querySelectorAll("[data-pwd-step]").forEach((panel) => {
      panel.hidden = Number(panel.dataset.pwdStep) !== pwdStep;
    });
    document.querySelectorAll("[data-pwd-step-btn]").forEach((btn) => {
      const n = Number(btn.dataset.pwdStepBtn);
      btn.classList.toggle("is-active", n === pwdStep);
      btn.classList.toggle("is-done", n < pwdStep);
    });
    if ($("pwd-step-badge")) $("pwd-step-badge").textContent = `PAGE ${pwdStep} OF 2`;
    if ($("pwd-step-prev")) $("pwd-step-prev").hidden = pwdStep === 1;
    if ($("pwd-step-next")) $("pwd-step-next").hidden = pwdStep === 2;
    if ($("pwd-open-submit-modal-btn")) $("pwd-open-submit-modal-btn").hidden = pwdStep !== 2;
    setTimeout(reportHeight, 30);
  }

  function renderReqFileList() {
    const meta = $("pwd-req-file-meta");
    const list = $("pwd-req-file-list");
    if (meta) {
      meta.textContent = pwdReqFileNames.length
        ? `${pwdReqFileNames.length} file(s) attached. You can add more or remove any item.`
        : "No requirement files uploaded yet. You can select or add multiple files.";
    }
    if (!list) return;
    list.innerHTML = pwdReqFileNames
      .map((name, idx) => `<span class="pwd-file-chip">${escapeHtml(name)}<button type="button" class="pwd-file-chip-rm" data-rm-req="${idx}" aria-label="Remove ${escapeHtml(name)}">&times;</button></span>`)
      .join("");
    list.querySelectorAll("[data-rm-req]").forEach((btn) => {
      btn.addEventListener("click", () => {
        pwdReqFileNames.splice(Number(btn.dataset.rmReq), 1);
        renderReqFileList();
        renderConfirmProofSummary();
        setTimeout(reportHeight, 30);
      });
    });
  }

  function buildPwdPreviewHtml() {
    syncAutoRegNo(false);
    syncAutoDate();
    const regNo = escapeHtml($("pwd-reg-no")?.value.trim() || "");
    const date = escapeHtml($("pwd-date")?.value || getTodayIso());
    const last = escapeHtml($("pwd-last-name")?.value.trim() || "");
    const first = escapeHtml($("pwd-first-name")?.value.trim() || "");
    const middle = escapeHtml($("pwd-middle-name")?.value.trim() || "");
    const disType = $("pwd-disability-type")?.value || "";
    const ailment = escapeHtml($("pwd-ailment")?.value.trim() || "");
    const house = escapeHtml($("pwd-addr-house")?.value.trim() || "");
    const brgy = escapeHtml($("pwd-addr-brgy")?.value.trim() || "");
    const muni = escapeHtml($("pwd-addr-muni")?.value.trim() || "");
    const prov = escapeHtml($("pwd-addr-prov")?.value.trim() || "");
    const region = escapeHtml($("pwd-addr-region")?.value.trim() || "");
    const tel = escapeHtml($("pwd-tel")?.value.trim() || "");
    const contact = escapeHtml($("pwd-contact")?.value.trim() || "");
    const email = escapeHtml($("pwd-email")?.value.trim() || "");
    const dob = escapeHtml($("pwd-dob")?.value || "");
    const age = escapeHtml($("pwd-age")?.value || "");
    const sex = $("pwd-sex")?.value || "";
    const nationality = escapeHtml($("pwd-nationality")?.value.trim() || "");
    const blood = escapeHtml($("pwd-blood")?.value || "");
    const civil = $("pwd-civil")?.value || "";
    const educ = $("pwd-educ")?.value || "";
    const emp = $("pwd-employment")?.value || "";
    const empNature = $("pwd-employer-nature")?.value || "";
    const empType = $("pwd-employment-type")?.value || "";
    const skillType = $("pwd-skill-type")?.value || "";
    const sss = escapeHtml($("pwd-sss")?.value.trim() || "");
    const gsis = escapeHtml($("pwd-gsis")?.value.trim() || "");
    const philhealth = escapeHtml($("pwd-philhealth")?.value.trim() || "");
    const phMember = Boolean($("pwd-ph-member")?.checked);
    const phDependent = Boolean($("pwd-ph-dependent")?.checked);
    const orgName = escapeHtml($("pwd-org-name")?.value.trim() || "");
    const orgContactPerson = escapeHtml($("pwd-org-contact-person")?.value.trim() || "");
    const orgAddr = escapeHtml($("pwd-org-addr")?.value.trim() || "");
    const orgTel = escapeHtml($("pwd-org-tel")?.value.trim() || "");
    const taxName = escapeHtml($("pwd-tax-name")?.value.trim() || "");
    const taxTin = escapeHtml($("pwd-tax-tin")?.value.trim() || "");
    const father = splitFamilyName($("pwd-father-name")?.value);
    const mother = splitFamilyName($("pwd-mother-name")?.value);
    const guardian = splitFamilyName($("pwd-guardian-name")?.value);
    const accomplishedBy = escapeHtml($("pwd-accomplished-by")?.value.trim() || "");
    const emergPerson = escapeHtml($("pwd-emerg-person")?.value.trim() || "");
    const emergContact = escapeHtml($("pwd-emerg-contact")?.value.trim() || "");

    const photoHtml = pwdPhotoUrl
      ? `<img src="${pwdPhotoUrl}" alt="2x2 Photo" />`
      : `Place<br />2" x 2"<br />Photo Here`;

    return `
      <div class="pwd-form">
        <div class="pwd-top">
          <div class="pwd-title-box"><h4>Philippine Registry Form<br />for Persons with Disability</h4></div>
          <div class="pwd-photo-box">${photoHtml}</div>
        </div>
        <div class="pwd-row pwd-cols-2">
          <div class="pwd-cell"><div class="pwd-lbl">Registration Number:</div><div class="pwd-val">${regNo}</div></div>
          <div class="pwd-cell"><div class="pwd-lbl">Date:</div><div class="pwd-val">${date}</div></div>
        </div>
        <div class="pwd-row pwd-cols-3">
          <div class="pwd-cell"><div class="pwd-lbl">Last Name:</div><div class="pwd-val">${last}</div></div>
          <div class="pwd-cell"><div class="pwd-lbl">First Name:</div><div class="pwd-val">${first}</div></div>
          <div class="pwd-cell"><div class="pwd-lbl">Middle Name:</div><div class="pwd-val">${middle}</div></div>
        </div>
        <div class="pwd-sec-bar">Type of Disability (Please check only one):</div>
        <div class="pwd-check-3">
          <div>${chk(disType === "Psychosocial Disability")} Psychosocial Disability</div>
          <div>${chk(disType === "Visual Disability")} Visual Disability</div>
          <div>${chk(disType.includes("Orthopedic"))} Orthopedic (Musculoskeletal) Disability</div>
          <div>${chk(disType === "Mental Disability")} Mental Disability</div>
          <div>${chk(disType === "Learning Disability")} Learning Disability</div>
          <div>Specific Ailment: <strong>${ailment}</strong></div>
          <div>${chk(disType === "Hearing Disability")} Hearing Disability</div>
          <div>${chk(disType === "Speech Impairment")} Speech Impairment</div>
          <div></div>
        </div>
        <div class="pwd-sec-bar">Address</div>
        <div class="pwd-row pwd-cols-5">
          <div class="pwd-cell"><div class="pwd-lbl">House No. and Street</div><div class="pwd-val">${house}</div></div>
          <div class="pwd-cell"><div class="pwd-lbl">Barangay</div><div class="pwd-val">${brgy}</div></div>
          <div class="pwd-cell"><div class="pwd-lbl">Municipality</div><div class="pwd-val">${muni}</div></div>
          <div class="pwd-cell"><div class="pwd-lbl">Province</div><div class="pwd-val">${prov}</div></div>
          <div class="pwd-cell"><div class="pwd-lbl">Region</div><div class="pwd-val">${region}</div></div>
        </div>
        <div class="pwd-row pwd-cols-3">
          <div class="pwd-cell"><div class="pwd-lbl">Tel Nos.:</div><div class="pwd-val">${tel}</div></div>
          <div class="pwd-cell"><div class="pwd-lbl">Mobile No.:</div><div class="pwd-val">${contact}</div></div>
          <div class="pwd-cell"><div class="pwd-lbl">Email Address:</div><div class="pwd-val">${email}</div></div>
        </div>
        <div class="pwd-row pwd-cols-3">
          <div class="pwd-cell"><div class="pwd-lbl">Date of Birth (mm/dd/yyyy)</div><div class="pwd-val">${dob}</div></div>
          <div class="pwd-cell"><div class="pwd-lbl">Age</div><div class="pwd-val">${age}</div></div>
          <div class="pwd-cell"><div class="pwd-lbl">Sex (Please check one):</div><div class="pwd-val">${chk(sex === "Male")} Male &nbsp; ${chk(sex === "Female")} Female</div></div>
        </div>
        <div class="pwd-row pwd-cols-2">
          <div class="pwd-cell"><div class="pwd-lbl">Nationality:</div><div class="pwd-val">${nationality}</div></div>
          <div class="pwd-cell"><div class="pwd-lbl">Blood Type:</div><div class="pwd-val">${blood}</div></div>
        </div>
        <div class="pwd-sec-bar">Civil Status (Please check one):</div>
        <div class="pwd-check-3">
          <div>${chk(civil === "Single")} Single</div>
          <div>${chk(civil === "Married")} Married</div>
          <div>${chk(civil === "Widow/er")} Widow/er</div>
          <div>${chk(civil === "Separated")} Separated</div>
          <div>${chk(civil === "Co-Habitation")} Co-Habitation</div>
          <div></div>
        </div>
        <div class="pwd-sec-bar">Educational Status (Please check one):</div>
        <div class="pwd-check-3">
          <div>${chk(educ === "Elementary")} Elementary</div>
          <div>${chk(educ === "Elementary Undergraduate")} Elementary Undergraduate</div>
          <div>${chk(educ === "High School")} High School</div>
          <div>${chk(educ === "High School Undergraduate")} High School Undergraduate</div>
          <div>${chk(educ === "College")} College</div>
          <div>${chk(educ === "College Undergraduate")} College Undergraduate</div>
          <div>${chk(educ === "Post Graduate")} Post Graduate</div>
          <div>${chk(educ === "Vocational")} Vocational</div>
          <div>${chk(educ === "None")} None</div>
        </div>
        <div class="pwd-sec-bar">Employment Status (Please check one):</div>
        <div class="pwd-check-3">
          <div>${chk(emp === "Employed")} Employed</div>
          <div>${chk(emp === "Unemployed")} Unemployed</div>
          <div>${chk(emp === "Displaced Worker")} Displaced Worker</div>
          <div>${chk(emp === "Resigned")} Resigned</div>
          <div>${chk(emp === "Retired")} Retired</div>
          <div>${chk(emp === "Returning Overseas Filipino Worker")} Returning OFW</div>
        </div>
        <div class="pwd-sec-bar">Nature of Employer (Please check one if employed):</div>
        <div class="pwd-check-3">
          <div>${chk(empNature === "Private")} Private</div>
          <div>${chk(empNature === "Government")} Government</div>
          <div></div>
        </div>
        <div class="pwd-sec-bar">Type of Employment (Please check one if employed):</div>
        <div class="pwd-check-3">
          <div>${chk(empType === "Contractual")} Contractual</div>
          <div>${chk(empType === "Permanent")} Permanent</div>
          <div>${chk(empType === "Self-Employed")} Self-Employed</div>
          <div>${chk(empType === "Seasonal")} Seasonal</div>
          <div></div>
          <div></div>
        </div>
        <div class="pwd-bottom-grid">
          <div class="pwd-skill-col">
            <div class="pwd-lbl">Type of Skill (Please check one):</div>
            <div>${chk(skillType.startsWith("Officials"))} Officials of Gov't &amp; Special Interest Org / Executives / Managers</div>
            <div>${chk(skillType === "Professionals")} Professionals</div>
            <div>${chk(skillType === "Technicians and Associate Professionals")} Technicians and Associate Professionals</div>
            <div>${chk(skillType === "Farmers, Forestry Workers and Fishermen")} Farmers, Forestry Workers and Fishermen</div>
            <div>${chk(skillType === "Traders and Related Workers")} Traders and Related Workers</div>
            <div>${chk(skillType === "Others")} Others</div>
          </div>
          <div class="pwd-side-col">
            <div class="pwd-row"><div class="pwd-cell"><div class="pwd-lbl">SSS No.:</div><div class="pwd-val">${sss}</div></div></div>
            <div class="pwd-row"><div class="pwd-cell"><div class="pwd-lbl">GSIS No.:</div><div class="pwd-val">${gsis}</div></div></div>
            <div class="pwd-row"><div class="pwd-cell"><div class="pwd-lbl">PhilHealth No.:</div><div class="pwd-val">${philhealth}</div></div></div>
            <div class="pwd-row"><div class="pwd-cell"><div class="pwd-val">${chk(phMember)} PhilHealth Member &nbsp; ${chk(phDependent)} Dependent</div></div></div>
            <div class="pwd-sec-bar">Organizational Information (Optional)</div>
            <div class="pwd-row"><div class="pwd-cell"><div class="pwd-lbl">Organization Affiliated:</div><div class="pwd-val">${orgName}</div></div></div>
            <div class="pwd-row"><div class="pwd-cell"><div class="pwd-lbl">Contact Person:</div><div class="pwd-val">${orgContactPerson}</div></div></div>
            <div class="pwd-row"><div class="pwd-cell"><div class="pwd-lbl">Office Address:</div><div class="pwd-val">${orgAddr}</div></div></div>
            <div class="pwd-row"><div class="pwd-cell"><div class="pwd-lbl">Tel Nos.:</div><div class="pwd-val">${orgTel}</div></div></div>
          </div>
        </div>
        <div class="pwd-tax-block">
          <div class="pwd-sec-bar">Tax Claimant</div>
          <div class="pwd-tax-row">
            <div class="pwd-cell"><div class="pwd-lbl">Name:</div><div class="pwd-val">${taxName}</div></div>
            <div class="pwd-cell"><div class="pwd-lbl">TIN No.:</div><div class="pwd-val">${taxTin}</div></div>
          </div>
        </div>
        <div class="pwd-row pwd-family-4 pwd-family-hdr-4">
          <div class="pwd-cell pwd-family-spacer"></div>
          <div class="pwd-cell">Last Name</div>
          <div class="pwd-cell">First Name</div>
          <div class="pwd-cell">Middle Name</div>
        </div>
        <div class="pwd-row pwd-family-4">
          <div class="pwd-cell"><div class="pwd-lbl">Father's Name:</div></div>
          <div class="pwd-cell"><div class="pwd-val">${escapeHtml(father.last)}</div></div>
          <div class="pwd-cell"><div class="pwd-val">${escapeHtml(father.first)}</div></div>
          <div class="pwd-cell"><div class="pwd-val">${escapeHtml(father.middle)}</div></div>
        </div>
        <div class="pwd-row pwd-family-4">
          <div class="pwd-cell"><div class="pwd-lbl">Mother's Name:</div></div>
          <div class="pwd-cell"><div class="pwd-val">${escapeHtml(mother.last)}</div></div>
          <div class="pwd-cell"><div class="pwd-val">${escapeHtml(mother.first)}</div></div>
          <div class="pwd-cell"><div class="pwd-val">${escapeHtml(mother.middle)}</div></div>
        </div>
        <div class="pwd-row pwd-family-4">
          <div class="pwd-cell"><div class="pwd-lbl">Guardian's Name:</div></div>
          <div class="pwd-cell"><div class="pwd-val">${escapeHtml(guardian.last)}</div></div>
          <div class="pwd-cell"><div class="pwd-val">${escapeHtml(guardian.first)}</div></div>
          <div class="pwd-cell"><div class="pwd-val">${escapeHtml(guardian.middle)}</div></div>
        </div>
        <div class="pwd-row pwd-cols-2">
          <div class="pwd-cell"><div class="pwd-lbl">Accomplished By:</div><div class="pwd-val">${accomplishedBy}</div></div>
          <div class="pwd-cell"></div>
        </div>
        <div class="pwd-row pwd-cols-2" style="border-bottom:0;">
          <div class="pwd-cell"><div class="pwd-lbl">In Case of Emergency — Contact Person:</div><div class="pwd-val">${emergPerson}</div></div>
          <div class="pwd-cell"><div class="pwd-lbl">Contact Number/s:</div><div class="pwd-val">${emergContact}</div></div>
        </div>
      </div>`;
  }

  function renderConfirmProofSummary() {
    const el = $("pwd-confirm-proof-summary");
    if (!el) return;
    const filesText = pwdReqFileNames.length
      ? pwdReqFileNames.map((n) => escapeHtml(n)).join(", ")
      : "None uploaded";
    el.innerHTML = `<div><strong>Uploaded Requirements (${pwdReqFileNames.length}):</strong> <span>${filesText}</span></div>`;
  }

  function renderPwdPreview() {
    const html = buildPwdPreviewHtml();
    if ($("pwd-preview-body")) $("pwd-preview-body").innerHTML = html;
    if ($("pwd-full-preview-body")) $("pwd-full-preview-body").innerHTML = html;
    if ($("pwd-confirm-preview-body")) $("pwd-confirm-preview-body").innerHTML = html;
    renderConfirmProofSummary();
  }

  function openModal(id) {
    renderPwdPreview();
    const el = $(id);
    if (!el) return;
    el.removeAttribute("hidden");
    el.hidden = false;
    window.parent.postMessage({ type: "KB_REG_MODAL_OPEN", open: true }, "*");
  }

  function closeModal(id) {
    const el = $(id);
    if (!el) return;
    el.hidden = true;
    el.setAttribute("hidden", "");
    window.parent.postMessage({ type: "KB_REG_MODAL_OPEN", open: false }, "*");
  }

  function submitPwdRegistration() {
    const owner = [$("pwd-first-name")?.value.trim(), $("pwd-last-name")?.value.trim()].filter(Boolean).join(" ") || "PWD Resident";
    const regNo = $("pwd-reg-no")?.value.trim() || generateDraftPwdNo();
    const rec = {
      id: regNo,
      type: "pwd",
      regNo,
      title: "PWD ID Renewal",
      owner,
      status: "submitted",
      submittedAt: $("pwd-date")?.value || getTodayIso(),
      claimedAt: "",
      requirementFiles: [...pwdReqFileNames],
    };
    try {
      const cur = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      cur.unshift(rec);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cur));
    } catch (_) {}
    window.parent.postMessage({ type: "KB_REG_SUBMITTED", record: rec }, "*");
    closeModal("pwd-confirm-modal");
    pwdReqFileNames = [];
    if ($("pwd-req-files")) $("pwd-req-files").value = "";
    renderReqFileList();
    setPwdStep(1);
    syncAutoRegNo(true);
    syncAutoDate();
    renderPwdPreview();
  }

  function init() {
    syncAutoRegNo(true);
    syncAutoDate();
    renderReqFileList();
    renderPwdPreview();

    document.querySelectorAll("[data-pwd-step-btn]").forEach((btn) => {
      btn.addEventListener("click", () => setPwdStep(Number(btn.dataset.pwdStepBtn)));
    });
    $("pwd-step-prev")?.addEventListener("click", () => setPwdStep(pwdStep - 1));
    $("pwd-step-next")?.addEventListener("click", () => setPwdStep(pwdStep + 1));

    $("reg-pwd-form")?.addEventListener("input", renderPwdPreview);
    $("reg-pwd-form")?.addEventListener("change", renderPwdPreview);

    $("pwd-photo-file")?.addEventListener("change", (e) => {
      const file = e.target?.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => { pwdPhotoUrl = String(reader.result || ""); renderPwdPreview(); };
      reader.readAsDataURL(file);
    });

    $("pwd-req-files")?.addEventListener("change", (e) => {
      const picked = Array.from(e.target?.files || []);
      picked.forEach((f) => {
        if (f.name && !pwdReqFileNames.includes(f.name)) {
          pwdReqFileNames.push(f.name);
        }
      });
      e.target.value = "";
      renderReqFileList();
      renderConfirmProofSummary();
      setTimeout(reportHeight, 30);
    });

    $("pwd-full-preview-btn")?.addEventListener("click", () => openModal("pwd-full-preview-modal"));
    $("pwd-full-preview-close")?.addEventListener("click", () => closeModal("pwd-full-preview-modal"));

    $("pwd-open-submit-modal-btn")?.addEventListener("click", () => openModal("pwd-confirm-modal"));
    $("pwd-confirm-close")?.addEventListener("click", () => closeModal("pwd-confirm-modal"));
    $("pwd-confirm-back")?.addEventListener("click", () => closeModal("pwd-confirm-modal"));
    $("pwd-confirm-submit-btn")?.addEventListener("click", submitPwdRegistration);

    $("reg-pwd-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      openModal("pwd-confirm-modal");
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

    setPwdStep(1);
    window.addEventListener("load", () => setTimeout(reportHeight, 60));
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();