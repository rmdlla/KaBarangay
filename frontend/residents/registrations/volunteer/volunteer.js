(function () {
  const STORAGE_KEY = "kb_registrations_records_v1";
  const API_BASE = window.KB_API_BASE || "http://127.0.0.1:8000/api";
  const $ = (id) => document.getElementById(id);

  const CATEGORIES = {
    HLT: {
      badge: "HLT · HEALTH TEMPLATE",
      accentClass: "tpl-accent-hlt",
      agency: "Barangay Health Committee · Red Cross & BHW Support",
      title: "Health & Blood Donation Volunteer Registration",
      subPrograms: [
        "Red Cross 143 (RC143) Volunteer",
        "Voluntary Blood Donor (Walking Blood Bank)",
        "Medical Mission & Vaccination Support",
        "Nutrition & Feeding Program Volunteer",
      ],
    },
    DRR: {
      badge: "DRR · DISASTER TEMPLATE",
      accentClass: "tpl-accent-drr",
      agency: "Barangay DRRM Committee · Peace & Order",
      title: "Disaster, Safety & Peacekeeping Volunteer Roster",
      subPrograms: [
        "BDRRMC / Disaster Response Volunteer",
        "Peace & Order / Tanod Auxiliary",
        "Traffic & School Zone Auxiliary",
        "Fire Brigade Volunteer",
      ],
    },
    ENV: {
      badge: "ENV · ENVIRONMENT TEMPLATE",
      accentClass: "tpl-accent-env",
      agency: "Barangay Environment & Infrastructure Committee",
      title: "Bayanihan & Environmental Volunteer Service Form",
      subPrograms: [
        "Bayanihan / Community Repair Crew",
        "Clean & Green / Clean-Up Drive",
        "Gulayan sa Barangay / Urban Gardening",
        "Solid Waste Management / MRF Volunteer",
      ],
    },
    EDU: {
      badge: "EDU · EDUCATION TEMPLATE",
      accentClass: "tpl-accent-edu",
      agency: "Barangay Education, Social Welfare & Livelihood",
      title: "Education, Welfare & Livelihood Volunteer Profile",
      subPrograms: [
        "Brigada Eskwela Volunteer",
        "Senior Citizen & PWD Assistance",
        "Day Care & Reading Tutor",
        "Livelihood & Seminar Facilitator",
      ],
    },
    EVT: {
      badge: "EVT · EVENTS TEMPLATE",
      accentClass: "tpl-accent-evt",
      agency: "Barangay Events, Logistics & Documentation",
      title: "Events, Logistics & Media Team Registration",
      subPrograms: [
        "Fiesta, Holiday & Gift-Giving Committee",
        "Event Logistics & Technical Support",
        "Barangay Documentation & Media",
      ],
    },
    SKK: {
      badge: "SKK · YOUTH PROFILING TEMPLATE",
      accentClass: "tpl-accent-skk",
      agency: "Republic of the Philippines · National Youth Commission / SK",
      title: "Katipunan ng Kabataan (KK) Survey & SK Profile",
      subPrograms: [
        "KK Official Profiling (General Youth Registry)",
        "SK Sports & Recreation Committee",
        "SK Education & Scholarship Support",
        "SK Arts, Culture & Media Team",
        "SK Health, Anti-Drug & Mental Health Advocacy",
        "SK Environmental & Youth Bayanihan",
        "SK Livelihood & Youth Entrepreneurship",
        "Red Cross Youth (Pledge 25)",
      ],
    },
  };

  let volStep = 1;
  let currentCat = "";
  let generatedIds = {};
  let selectedSubPrograms = new Set();
  let extraState = {};
  let volPhotoUrl = "";
  let volSigRawDataUrl = "";
  let volSigTransparentUrl = "";
  let printedNameEdited = false;
  let volReqFileNames = [];
  let volReqFiles = [];
  let volConsentFileName = "";
  let lastReportedHeight = 0;

  const getTodayIso = () => new Date().toISOString().slice(0, 10);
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

  function dataUrlToFile(dataUrl, filename) {
    if (!dataUrl || !dataUrl.startsWith("data:")) return null;
    const parts = dataUrl.split(",");
    const mimeMatch = parts[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : "image/png";
    const binary = atob(parts[1] || "");
    const len = binary.length;
    const arr = new Uint8Array(len);
    for (let i = 0; i < len; i += 1) arr[i] = binary.charCodeAt(i);
    return new File([arr], filename, { type: mime });
  }

  function hasCategory() {
    return Boolean(currentCat && CATEGORIES[currentCat]);
  }

  function hasSubProgram() {
    return hasCategory() && selectedSubPrograms.size > 0;
  }

  function getAutoPrintedName() {
    const first = $("vol-first-name")?.value.trim() || "";
    const middle = $("vol-middle-name")?.value.trim() || "";
    const last = $("vol-last-name")?.value.trim() || "";
    const suffix = $("vol-suffix")?.value.trim() || "";
    return [first, middle, last, suffix].filter(Boolean).join(" ").toUpperCase();
  }

  function syncPrintedNameAuto() {
    const el = $("vol-printed-name");
    if (!el || printedNameEdited) return;
    el.value = getAutoPrintedName();
  }

  function processSignatureBgErase(dataUrl, threshold) {
    if (!dataUrl) {
      volSigTransparentUrl = "";
      if ($("vol-sig-preview-wrap")) $("vol-sig-preview-wrap").hidden = true;
      renderPreview();
      return;
    }
    const img = new Image();
    img.onload = () => {
      const maxW = 600;
      const scale = img.width > maxW ? maxW / img.width : 1;
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imageData.data;
      const th = Number(threshold) || 215;

      for (let i = 0; i < d.length; i += 4) {
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        const brightness = (r + g + b) / 3;
        if (brightness >= th) {
          d[i + 3] = 0;
        } else if (brightness >= th - 35) {
          const factor = Math.max(0, (th - brightness) / 35);
          d[i + 3] = Math.round(d[i + 3] * factor);
        }
      }

      ctx.putImageData(imageData, 0, 0);
      volSigTransparentUrl = canvas.toDataURL("image/png");
      if ($("vol-sig-preview-img")) $("vol-sig-preview-img").src = volSigTransparentUrl;
      if ($("vol-sig-preview-wrap")) $("vol-sig-preview-wrap").hidden = false;
      renderPreview();
      setTimeout(reportHeight, 30);
    };
    img.src = dataUrl;
  }

  function syncGateVisibility() {
    const catOk = hasCategory();
    const subOk = hasSubProgram();

    if ($("vol-cat-hint")) $("vol-cat-hint").hidden = catOk;
    if ($("vol-after-cat-wrap")) $("vol-after-cat-wrap").hidden = !catOk;
    if ($("vol-subprog-hint")) $("vol-subprog-hint").hidden = subOk;
    if ($("vol-after-subprog-wrap")) $("vol-after-subprog-wrap").hidden = !subOk;

    if ($("vol-step2-hint")) $("vol-step2-hint").hidden = subOk;
    if ($("vol-step2-body")) $("vol-step2-body").hidden = !subOk;

    if ($("vol-step-next")) $("vol-step-next").disabled = !subOk;
    if ($("vol-open-submit-modal-btn")) $("vol-open-submit-modal-btn").disabled = !subOk;
  }

  function getOrCreateRegNo(cat) {
    if (!cat) return "";
    if (!generatedIds[cat]) {
      const year = new Date().getFullYear();
      const rand = Math.floor(1000 + Math.random() * 9000);
      generatedIds[cat] = `${cat}-${year}-${rand}`;
    }
    return generatedIds[cat];
  }

  function computeAgeFromDob(dobStr) {
    if (!dobStr) return "";
    const dob = new Date(dobStr);
    if (Number.isNaN(dob.getTime())) return "";
    const now = new Date();
    let age = now.getFullYear() - dob.getFullYear();
    const m = now.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age -= 1;
    return age >= 0 ? String(age) : "";
  }

  function syncAutoDate() {
    const input = $("vol-date");
    if (!input) return;
    input.value = getTodayIso();
  }

  function syncAgeValidation() {
    const dobVal = $("vol-dob")?.value || "";
    const ageStr = computeAgeFromDob(dobVal);
    if ($("vol-age")) $("vol-age").value = ageStr;

    const ageNum = ageStr === "" ? null : Number(ageStr);
    const alertEl = $("vol-age-alert");
    const consentWrap = $("vol-parental-consent-wrap");

    if (currentCat === "SKK" && ageNum !== null && (ageNum < 15 || ageNum > 30)) {
      if (alertEl) {
        alertEl.textContent = "SK / KK Registry is strictly for youth aged 15–30 years old.";
        alertEl.hidden = false;
      }
    } else if (alertEl) {
      alertEl.hidden = true;
    }

    if (consentWrap) {
      consentWrap.hidden = !(currentCat === "SKK" && ageNum !== null && ageNum >= 15 && ageNum <= 17);
    }
  }

  function reportHeight() {
    const workspace = document.querySelector(".reg-workspace");
    const rawHeight = workspace
      ? workspace.getBoundingClientRect().height + 24
      : Math.min(document.body.scrollHeight, 1500);
    const nextHeight = Math.max(680, Math.min(1900, Math.round(rawHeight)));
    if (Math.abs(nextHeight - lastReportedHeight) < 16) return;
    lastReportedHeight = nextHeight;
    window.parent.postMessage({ type: "KB_REG_HEIGHT", height: nextHeight }, "*");
  }

  function setVolStep(step) {
    volStep = Math.max(1, Math.min(2, Number(step) || 1));
    document.querySelectorAll("[data-vol-step]").forEach((panel) => {
      panel.hidden = Number(panel.dataset.volStep) !== volStep;
    });
    document.querySelectorAll("[data-vol-step-btn]").forEach((btn) => {
      const n = Number(btn.dataset.volStepBtn);
      btn.classList.toggle("is-active", n === volStep);
      btn.classList.toggle("is-done", n < volStep);
    });
    if ($("vol-step-badge")) $("vol-step-badge").textContent = `PAGE ${volStep} OF 2`;
    if ($("vol-step-prev")) $("vol-step-prev").hidden = volStep === 1;
    if ($("vol-step-next")) $("vol-step-next").hidden = volStep === 2;
    if ($("vol-open-submit-modal-btn")) $("vol-open-submit-modal-btn").hidden = volStep !== 2;
    syncGateVisibility();
    setTimeout(reportHeight, 30);
  }

  function renderSubPrograms() {
    const wrap = $("vol-subprog-wrap");
    const list = $("vol-subprog-list");
    const cfg = CATEGORIES[currentCat];
    if (!wrap || !list) return;
    if (!cfg) {
      wrap.hidden = true;
      list.innerHTML = "";
      return;
    }
    wrap.hidden = false;
    list.innerHTML = cfg.subPrograms
      .map((name) => {
        const checked = selectedSubPrograms.has(name) ? "checked" : "";
        return `<label class="vol-check-item"><input type="checkbox" data-subprog="${escapeHtml(name)}" ${checked} /><span>${escapeHtml(name)}</span></label>`;
      })
      .join("");
    list.querySelectorAll("[data-subprog]").forEach((cb) => {
      cb.addEventListener("change", () => {
        if (cb.checked) selectedSubPrograms.add(cb.dataset.subprog);
        else selectedSubPrograms.delete(cb.dataset.subprog);
        syncGateVisibility();
        renderPreview();
        setTimeout(reportHeight, 30);
      });
    });
  }

  function renderCategoryFields() {
    const titleEl = $("vol-cat-fields-title");
    const bodyEl = $("vol-cat-fields-body");
    if (!bodyEl) return;

    if (!currentCat) {
      if (titleEl) titleEl.textContent = "Category-Specific Details";
      bodyEl.innerHTML = "";
      return;
    }

    if (titleEl) titleEl.textContent = `${CATEGORIES[currentCat].badge} — Specific Details`;

    if (currentCat === "HLT") {
      bodyEl.innerHTML = `
        <label class="reg-field"><span>Blood Type</span>
          <select class="reg-input" data-extra="bloodType">
            <option value="">Select Blood Type</option>
            <option>A+</option><option>A-</option><option>B+</option><option>B-</option>
            <option>AB+</option><option>AB-</option><option>O+</option><option>O-</option><option>Unknown</option>
          </select>
        </label>
        <label class="reg-field"><span>Weight (kg) — for Blood Donor</span><input class="reg-input" data-extra="weightKg" type="number" min="30" max="250" placeholder="e.g. 58" /></label>
        <label class="reg-field"><span>First Aid / BLS Certified?</span>
          <select class="reg-input" data-extra="firstAidCert"><option value="">Select</option><option value="Yes">Yes</option><option value="No">No</option></select>
        </label>
        <label class="reg-field"><span>Preferred Schedule</span>
          <select class="reg-input" data-extra="availability"><option value="">Select</option><option>Weekdays</option><option>Weekends</option><option>On-Call / Emergency</option></select>
        </label>`;
    } else if (currentCat === "DRR") {
      bodyEl.innerHTML = `
        <label class="reg-field"><span>Availability / Shift</span>
          <select class="reg-input" data-extra="availability"><option value="">Select</option><option>24/7 On-Call</option><option>Night Patrol</option><option>Daytime</option><option>Weekends Only</option></select>
        </label>
        <label class="reg-field"><span>Driver's License</span>
          <select class="reg-input" data-extra="license"><option value="">Select</option><option>Professional</option><option>Non-Professional</option><option>None</option></select>
        </label>
        <label class="reg-field reg-span-2"><span>Physical Readiness / Health Notes</span><input class="reg-input" data-extra="readiness" type="text" placeholder="e.g. Fit for field response / No known heart condition" /></label>`;
    } else if (currentCat === "ENV") {
      bodyEl.innerHTML = `
        <label class="reg-field"><span>Special Trade Skills</span>
          <select class="reg-input" data-extra="tradeSkill"><option value="">Select</option><option>Carpentry</option><option>Electrical</option><option>Plumbing</option><option>Masonry</option><option>Gardening</option><option>General Helper / None</option></select>
        </label>
        <label class="reg-field"><span>Preferred Schedule</span>
          <select class="reg-input" data-extra="availability"><option value="">Select</option><option>Weekdays</option><option>Weekends</option><option>On-Call Bayanihan</option></select>
        </label>
        <label class="reg-field reg-span-2"><span>Tools / Equipment Owned (Optional)</span><input class="reg-input" data-extra="tools" type="text" placeholder="e.g. Shovel, pruning shears, hammer" /></label>`;
    } else if (currentCat === "EDU") {
      bodyEl.innerHTML = `
        <label class="reg-field"><span>Teaching / Facilitating Experience</span><input class="reg-input" data-extra="teachingExp" type="text" placeholder="e.g. Reading tutor / Livelihood trainer" /></label>
        <label class="reg-field"><span>Preferred Age Group / Sector</span>
          <select class="reg-input" data-extra="ageGroup"><option value="">Select</option><option>Day Care / Kids</option><option>Elementary / High School</option><option>Senior Citizens / PWD</option><option>Adults / Livelihood</option></select>
        </label>
        <label class="reg-field reg-span-2"><span>Livelihood / Seminar Skill Field (Optional)</span><input class="reg-input" data-extra="skillField" type="text" placeholder="e.g. Baking, Digital Literacy, Sewing" /></label>`;
    } else if (currentCat === "EVT") {
      bodyEl.innerHTML = `
        <label class="reg-field"><span>Available Equipment / Gear</span>
          <select class="reg-input" data-extra="equipment"><option value="">Select</option><option>DSLR / Camera</option><option>Sound / PA System</option><option>Laptop / Video Editing</option><option>Event Setup / None</option></select>
        </label>
        <label class="reg-field"><span>Preferred Schedule</span>
          <select class="reg-input" data-extra="availability"><option value="">Select</option><option>Weekends / Fiesta</option><option>Weekdays</option><option>Anytime / On-Call</option></select>
        </label>
        <label class="reg-field reg-span-2"><span>Portfolio / Social Media Page (Optional)</span><input class="reg-input" data-extra="portfolio" type="text" placeholder="e.g. fb.com/myportfolio" /></label>`;
    } else if (currentCat === "SKK") {
      bodyEl.innerHTML = `
        <label class="reg-field"><span>Youth Classification *</span>
          <select class="reg-input" data-extra="youthClass">
            <option value="">Select Classification</option>
            <option>In-School Youth</option><option>Out-of-School Youth</option>
            <option>Working Youth</option><option>Youth with Specific Needs</option>
          </select>
        </label>
        <label class="reg-field"><span>Highest Educational Attainment *</span>
          <select class="reg-input" data-extra="educLevel">
            <option value="">Select Attainment</option>
            <option>Elementary Level/Grad</option><option>High School Level/Grad</option>
            <option>Senior High Level/Grad</option><option>Vocational / Tech-Voc</option><option>College Level/Grad</option>
          </select>
        </label>
        <label class="reg-field"><span>Registered SK / National Voter?</span>
          <select class="reg-input" data-extra="isVoter"><option value="">Select</option><option value="Yes">Yes</option><option value="No">No</option></select>
        </label>
        <label class="reg-field"><span>Attended KK Assembly Before?</span>
          <select class="reg-input" data-extra="kkAttended"><option value="">Select</option><option value="Yes">Yes</option><option value="No">No</option></select>
        </label>
        <label class="reg-field reg-span-2"><span>School / Workplace Name (Optional)</span><input class="reg-input" data-extra="schoolWork" type="text" placeholder="e.g. PLSP / Brgy. San Diego" /></label>`;
    }

    bodyEl.querySelectorAll("[data-extra]").forEach((el) => {
      const key = el.dataset.extra;
      if (extraState[key] !== undefined) el.value = extraState[key];
      const handler = () => {
        extraState[key] = el.value;
        renderPreview();
      };
      el.addEventListener("input", handler);
      el.addEventListener("change", handler);
    });
  }

  function renderReqFileList() {
    const meta = $("vol-req-file-meta");
    const list = $("vol-req-file-list");
    if (meta) {
      meta.textContent = volReqFileNames.length
        ? `${volReqFileNames.length} file(s) attached. You can add more or remove any item.`
        : "No requirement files uploaded yet. You can select or add multiple files.";
    }
    if (!list) return;
    list.innerHTML = volReqFileNames
      .map((name, idx) => `<span class="vol-file-chip">${escapeHtml(name)}<button type="button" class="vol-file-chip-rm" data-rm-req="${idx}" aria-label="Remove ${escapeHtml(name)}">&times;</button></span>`)
      .join("");
    list.querySelectorAll("[data-rm-req]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.rmReq);
        volReqFileNames.splice(idx, 1);
        volReqFiles.splice(idx, 1);
        renderReqFileList();
        renderConfirmProofSummary();
        setTimeout(reportHeight, 30);
      });
    });
  }

  function buildCategorySectionHtml(cat) {
    const ex = extraState;
    if (cat === "HLT") {
      return `
        <div class="tpl-sec-bar">Health &amp; Blood Donation Details</div>
        <div class="tpl-row tpl-cols-3">
          <div class="tpl-cell"><div class="tpl-lbl">Blood Type:</div><div class="tpl-val">${escapeHtml(ex.bloodType || "")}</div></div>
          <div class="tpl-cell"><div class="tpl-lbl">Weight (kg):</div><div class="tpl-val">${escapeHtml(ex.weightKg || "")}</div></div>
          <div class="tpl-cell"><div class="tpl-lbl">First Aid / BLS Cert:</div><div class="tpl-val">${escapeHtml(ex.firstAidCert || "")}</div></div>
        </div>
        <div class="tpl-row"><div class="tpl-cell"><div class="tpl-lbl">Preferred Schedule:</div><div class="tpl-val">${escapeHtml(ex.availability || "")}</div></div></div>`;
    }
    if (cat === "DRR") {
      return `
        <div class="tpl-sec-bar">Disaster, Safety &amp; Peacekeeping Details</div>
        <div class="tpl-row tpl-cols-2">
          <div class="tpl-cell"><div class="tpl-lbl">Availability / Shift:</div><div class="tpl-val">${escapeHtml(ex.availability || "")}</div></div>
          <div class="tpl-cell"><div class="tpl-lbl">Driver's License:</div><div class="tpl-val">${escapeHtml(ex.license || "")}</div></div>
        </div>
        <div class="tpl-row"><div class="tpl-cell"><div class="tpl-lbl">Physical Readiness / Notes:</div><div class="tpl-val">${escapeHtml(ex.readiness || "")}</div></div></div>`;
    }
    if (cat === "ENV") {
      return `
        <div class="tpl-sec-bar">Bayanihan &amp; Environment Details</div>
        <div class="tpl-row tpl-cols-2">
          <div class="tpl-cell"><div class="tpl-lbl">Special Trade Skill:</div><div class="tpl-val">${escapeHtml(ex.tradeSkill || "")}</div></div>
          <div class="tpl-cell"><div class="tpl-lbl">Preferred Schedule:</div><div class="tpl-val">${escapeHtml(ex.availability || "")}</div></div>
        </div>
        <div class="tpl-row"><div class="tpl-cell"><div class="tpl-lbl">Tools / Equipment Owned:</div><div class="tpl-val">${escapeHtml(ex.tools || "")}</div></div></div>`;
    }
    if (cat === "EDU") {
      return `
        <div class="tpl-sec-bar">Education, Welfare &amp; Livelihood Details</div>
        <div class="tpl-row tpl-cols-2">
          <div class="tpl-cell"><div class="tpl-lbl">Teaching / Facilitating Exp:</div><div class="tpl-val">${escapeHtml(ex.teachingExp || "")}</div></div>
          <div class="tpl-cell"><div class="tpl-lbl">Preferred Age Group:</div><div class="tpl-val">${escapeHtml(ex.ageGroup || "")}</div></div>
        </div>
        <div class="tpl-row"><div class="tpl-cell"><div class="tpl-lbl">Livelihood / Seminar Skill:</div><div class="tpl-val">${escapeHtml(ex.skillField || "")}</div></div></div>`;
    }
    if (cat === "EVT") {
      return `
        <div class="tpl-sec-bar">Events, Logistics &amp; Media Details</div>
        <div class="tpl-row tpl-cols-2">
          <div class="tpl-cell"><div class="tpl-lbl">Available Equipment / Gear:</div><div class="tpl-val">${escapeHtml(ex.equipment || "")}</div></div>
          <div class="tpl-cell"><div class="tpl-lbl">Preferred Schedule:</div><div class="tpl-val">${escapeHtml(ex.availability || "")}</div></div>
        </div>
        <div class="tpl-row"><div class="tpl-cell"><div class="tpl-lbl">Portfolio / Social Media Link:</div><div class="tpl-val">${escapeHtml(ex.portfolio || "")}</div></div></div>`;
    }
    if (cat === "SKK") {
      const yc = ex.youthClass || "";
      return `
        <div class="tpl-sec-bar">II. Youth Classification &amp; Profile</div>
        <div class="tpl-checks">
          <div>${chk(yc === "In-School Youth")} In-School Youth</div>
          <div>${chk(yc === "Out-of-School Youth")} Out-of-School Youth</div>
          <div>${chk(yc === "Working Youth")} Working Youth</div>
          <div>${chk(yc === "Youth with Specific Needs")} Youth with Specific Needs</div>
        </div>
        <div class="tpl-row tpl-cols-3">
          <div class="tpl-cell"><div class="tpl-lbl">Educational Attainment:</div><div class="tpl-val">${escapeHtml(ex.educLevel || "")}</div></div>
          <div class="tpl-cell"><div class="tpl-lbl">Registered Voter?</div><div class="tpl-val">${chk(ex.isVoter === "Yes")} Yes &nbsp; ${chk(ex.isVoter === "No")} No</div></div>
          <div class="tpl-cell"><div class="tpl-lbl">Attended KK Assembly?</div><div class="tpl-val">${chk(ex.kkAttended === "Yes")} Yes &nbsp; ${chk(ex.kkAttended === "No")} No</div></div>
        </div>
        <div class="tpl-row"><div class="tpl-cell"><div class="tpl-lbl">School / Workplace:</div><div class="tpl-val">${escapeHtml(ex.schoolWork || "")}</div></div></div>`;
    }
    return "";
  }

  function buildPreviewHtml() {
    const cfg = CATEGORIES[currentCat];
    if (!cfg) {
      return `<div class="tpl-empty">Pumili muna ng <strong>Main Category</strong> sa Page 1 para lumabas ang kaukulang official form preview template.</div>`;
    }

    const regNo = escapeHtml(getOrCreateRegNo(currentCat));
    const date = escapeHtml($("vol-date")?.value || getTodayIso());
    const last = escapeHtml($("vol-last-name")?.value.trim() || "");
    const first = escapeHtml($("vol-first-name")?.value.trim() || "");
    const middle = escapeHtml($("vol-middle-name")?.value.trim() || "");
    const suffix = escapeHtml($("vol-suffix")?.value || "");
    const dob = escapeHtml($("vol-dob")?.value || "");
    const age = escapeHtml($("vol-age")?.value || "");
    const sex = escapeHtml($("vol-sex")?.value || "");
    const civil = escapeHtml($("vol-civil")?.value || "");
    const addr = escapeHtml($("vol-address")?.value.trim() || "");
    const res = escapeHtml($("vol-residency")?.value || "");
    const mobile = escapeHtml($("vol-mobile")?.value.trim() || "");
    const email = escapeHtml($("vol-email")?.value.trim() || "");
    const fb = escapeHtml($("vol-fb")?.value.trim() || "");
    const eName = escapeHtml($("vol-emerg-name")?.value.trim() || "");
    const eRel = escapeHtml($("vol-emerg-rel")?.value || "");
    const ePhone = escapeHtml($("vol-emerg-phone")?.value.trim() || "");
    const privacyOk = Boolean($("vol-privacy-consent")?.checked);
    const printedName = escapeHtml(($("vol-printed-name")?.value.trim() || getAutoPrintedName()).toUpperCase());

    const photoHtml = volPhotoUrl
      ? `<img src="${volPhotoUrl}" alt="2x2 Photo" />`
      : `Place<br />2" x 2"<br />Photo Here`;

    const sigImgHtml = volSigTransparentUrl
      ? `<img src="${volSigTransparentUrl}" class="tpl-sig-img" alt="Applicant Signature" />`
      : "";

    const subHtml = cfg.subPrograms
      .map((name) => `<div>${chk(selectedSubPrograms.has(name))} ${escapeHtml(name)}</div>`)
      .join("");

    const consentRow = currentCat === "SKK" && Number(age) >= 15 && Number(age) <= 17
      ? `<div class="tpl-row"><div class="tpl-cell"><div class="tpl-lbl">Parental / Guardian Consent (Minors 15–17):</div><div class="tpl-val">${escapeHtml(volConsentFileName || "Pending upload")}</div></div></div>`
      : "";

    return `
      <div class="tpl-form ${cfg.accentClass}">
        <div class="tpl-top">
          <div class="tpl-title-box">
            <div class="tpl-agency">${escapeHtml(cfg.agency)}</div>
            <h4>${escapeHtml(cfg.title)}</h4>
          </div>
          <div class="tpl-photo-box">${photoHtml}</div>
        </div>
        <div class="tpl-row tpl-cols-2">
          <div class="tpl-cell"><div class="tpl-lbl">Registration No.:</div><div class="tpl-val">${regNo}</div></div>
          <div class="tpl-cell"><div class="tpl-lbl">Date:</div><div class="tpl-val">${date}</div></div>
        </div>
        <div class="tpl-sec-bar">I. Personal Information</div>
        <div class="tpl-row tpl-cols-4">
          <div class="tpl-cell"><div class="tpl-lbl">Last Name</div><div class="tpl-val">${last}</div></div>
          <div class="tpl-cell"><div class="tpl-lbl">First Name</div><div class="tpl-val">${first}</div></div>
          <div class="tpl-cell"><div class="tpl-lbl">Middle Name</div><div class="tpl-val">${middle}</div></div>
          <div class="tpl-cell"><div class="tpl-lbl">Suffix</div><div class="tpl-val">${suffix}</div></div>
        </div>
        <div class="tpl-row tpl-cols-4">
          <div class="tpl-cell"><div class="tpl-lbl">Date of Birth</div><div class="tpl-val">${dob}</div></div>
          <div class="tpl-cell"><div class="tpl-lbl">Age</div><div class="tpl-val">${age}</div></div>
          <div class="tpl-cell"><div class="tpl-lbl">Sex</div><div class="tpl-val">${sex}</div></div>
          <div class="tpl-cell"><div class="tpl-lbl">Civil Status</div><div class="tpl-val">${civil}</div></div>
        </div>
        <div class="tpl-row tpl-cols-2">
          <div class="tpl-cell"><div class="tpl-lbl">Address / Purok / Sitio:</div><div class="tpl-val">${addr}</div></div>
          <div class="tpl-cell"><div class="tpl-lbl">Years of Residency:</div><div class="tpl-val">${res}</div></div>
        </div>
        <div class="tpl-row tpl-cols-3">
          <div class="tpl-cell"><div class="tpl-lbl">Mobile Number:</div><div class="tpl-val">${mobile}</div></div>
          <div class="tpl-cell"><div class="tpl-lbl">Email Address:</div><div class="tpl-val">${email}</div></div>
          <div class="tpl-cell"><div class="tpl-lbl">FB / Messenger:</div><div class="tpl-val">${fb}</div></div>
        </div>
        <div class="tpl-sec-bar">${currentCat === "SKK" ? "III. SK Committees / Program Preferences" : "Selected Sub-Programs"}</div>
        <div class="tpl-checks">${subHtml}</div>
        ${buildCategorySectionHtml(currentCat)}
        <div class="tpl-sec-bar">Emergency Contact Information</div>
        <div class="tpl-row tpl-cols-3">
          <div class="tpl-cell"><div class="tpl-lbl">Full Name:</div><div class="tpl-val">${eName}</div></div>
          <div class="tpl-cell"><div class="tpl-lbl">Relationship:</div><div class="tpl-val">${eRel}</div></div>
          <div class="tpl-cell"><div class="tpl-lbl">Contact No.:</div><div class="tpl-val">${ePhone}</div></div>
        </div>
        ${consentRow}
        <div class="tpl-consent-box">
          ${chk(privacyOk)} <strong><button type="button" class="tpl-privacy-link" data-open-privacy="1">Data Privacy Act of 2012 (RA 10173)</button>:</strong> I certify that the information above is true and correct and consent to its processing for Barangay / SK official records.
        </div>
        <div class="tpl-sig-row">
          <div class="tpl-sig-col">
            <div class="tpl-sig-slot">${sigImgHtml}</div>
            <div class="tpl-sig-name">${printedName}</div>
            <div class="tpl-sig-line">Signature Over Printed Name of Applicant</div>
          </div>
          <div class="tpl-sig-col">
            <div class="tpl-sig-slot"></div>
            <div class="tpl-sig-name"></div>
            <div class="tpl-sig-line">Received / Verified By (Barangay / SK Official)</div>
          </div>
        </div>
      </div>`;
  }

  function renderConfirmProofSummary() {
    const el = $("vol-confirm-proof-summary");
    if (!el) return;
    const filesText = volReqFileNames.length
      ? volReqFileNames.map((n) => escapeHtml(n)).join(", ")
      : "None uploaded";
    const consentPart = currentCat === "SKK" && volConsentFileName
      ? `<div><strong>Parental Consent:</strong> ${escapeHtml(volConsentFileName)}</div>`
      : "";
    const sigPart = `<div><strong>E-Signature:</strong> ${volSigTransparentUrl ? "Uploaded (Background Removed)" : "None"}</div>`;
    el.innerHTML = `<div><strong>Uploaded Requirements (${volReqFileNames.length}):</strong> <span>${filesText}</span></div>${consentPart}${sigPart}`;
  }

  function renderPreview() {
    const cfg = CATEGORIES[currentCat];
    if ($("vol-preview-badge")) $("vol-preview-badge").textContent = cfg ? cfg.badge : "SELECT CATEGORY";
    if ($("vol-full-modal-title")) {
      $("vol-full-modal-title").textContent = cfg
        ? `Full Size Preview — ${cfg.title}`
        : "Full Size Preview — Volunteer / SK Form";
    }
    const html = buildPreviewHtml();
    if ($("vol-preview-body")) $("vol-preview-body").innerHTML = html;
    if ($("vol-full-preview-body")) $("vol-full-preview-body").innerHTML = html;
    if ($("vol-confirm-preview-body")) $("vol-confirm-preview-body").innerHTML = html;
    renderConfirmProofSummary();
  }

  function openModal(id) {
    renderPreview();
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

  async function submitRegistration() {
    if (!currentCat) return;
    const submitBtn = $("vol-confirm-submit-btn");
    if (submitBtn) submitBtn.disabled = true;

    const first = $("vol-first-name")?.value.trim() || "Volunteer";
    const middle = $("vol-middle-name")?.value.trim() || "";
    const last = $("vol-last-name")?.value.trim() || "Resident";
    const suffix = $("vol-suffix")?.value || "";
    const owner = [first, middle, last, suffix].filter(Boolean).join(" ");
    const printedName = ($("vol-printed-name")?.value.trim() || getAutoPrintedName()).toUpperCase();
    const draftRegNo = getOrCreateRegNo(currentCat);
    const today = $("vol-date")?.value || getTodayIso();
    const programs = Array.from(selectedSubPrograms);

    const payloadObj = {
      dob: $("vol-dob")?.value || "",
      age: $("vol-age")?.value || "",
      residency_years: $("vol-residency")?.value || "",
      email: $("vol-email")?.value.trim() || "",
      facebook: $("vol-fb")?.value.trim() || "",
      emergency_name: $("vol-emerg-name")?.value.trim() || "",
      emergency_relationship: $("vol-emerg-rel")?.value || "",
      emergency_contact: $("vol-emerg-phone")?.value.trim() || "",
      printed_name: printedName,
      has_signature: Boolean(volSigTransparentUrl),
      programs,
      details: { ...extraState },
    };

    const photoFile = $("vol-photo-file")?.files?.[0] || null;
    const consentFile = $("vol-consent-file")?.files?.[0] || null;
    const sigFile = volSigTransparentUrl ? dataUrlToFile(volSigTransparentUrl, "signature.png") : null;
    const token = getAuthToken();
    const headers = token ? { Authorization: `Bearer ${token}` } : {};

    let created = null;
    try {
      let res;
      if (photoFile || consentFile || sigFile || volReqFiles.length) {
        const fd = new FormData();
        fd.append("category", currentCat);
        fd.append("first_name", first);
        fd.append("middle_name", middle);
        fd.append("last_name", last);
        fd.append("suffix", suffix);
        fd.append("sex", $("vol-sex")?.value || "");
        fd.append("civil_status", $("vol-civil")?.value || "");
        fd.append("contact_no", $("vol-mobile")?.value.trim() || "");
        fd.append("address_summary", $("vol-address")?.value.trim() || "");
        fd.append("payload_json", JSON.stringify(payloadObj));
        if (photoFile) fd.append("photo", photoFile);
        if (consentFile) fd.append("consent_file", consentFile);
        if (sigFile) fd.append("signature_file", sigFile);
        volReqFiles.forEach((f) => fd.append("requirements", f));
        res = await fetch(`${API_BASE}/registrations/volunteer/upload`, {
          method: "POST",
          headers,
          body: fd,
        });
      } else {
        res = await fetch(`${API_BASE}/registrations/volunteer`, {
          method: "POST",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify({
            category: currentCat,
            applicant_full_name: owner,
            first_name: first,
            middle_name: middle,
            last_name: last,
            suffix,
            sex: $("vol-sex")?.value || "",
            civil_status: $("vol-civil")?.value || "",
            contact_no: $("vol-mobile")?.value.trim() || "",
            address_summary: $("vol-address")?.value.trim() || "",
            payload: payloadObj,
          }),
        });
      }
      if (res.ok) {
        created = await res.json();
      } else {
        console.warn("Volunteer registration API failed:", res.status, await res.text());
      }
    } catch (err) {
      console.warn("Volunteer registration API unreachable, saving locally:", err);
    }

    const finalRegNo = created?.reg_no || draftRegNo;
    const rec = {
      id: created?.id ? String(created.id) : finalRegNo,
      type: "volunteer",
      category: created?.category || currentCat,
      regNo: finalRegNo,
      title: CATEGORIES[currentCat].title,
      owner: created?.applicant_full_name || owner,
      printedName,
      hasSignature: Boolean(volSigTransparentUrl),
      programs,
      status: created?.status || "submitted",
      submittedAt: (created?.submitted_at || today).slice(0, 10),
      claimedAt: created?.claimed_at ? String(created.claimed_at).slice(0, 10) : "",
      softCopyUrl: created?.soft_copy_url || "",
      requirementFiles: [...volReqFileNames],
      parentalConsentFile: volConsentFileName,
      details: { ...extraState },
    };

    try {
      const cur = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      cur.unshift(rec);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cur));
    } catch (_) {}

    window.parent.postMessage({ type: "KB_REG_SUBMITTED", record: rec, synced: Boolean(created) }, "*");
    closeModal("vol-confirm-modal");

    delete generatedIds[currentCat];
    selectedSubPrograms.clear();
    extraState = {};
    volReqFileNames = [];
    volReqFiles = [];
    volConsentFileName = "";
    volSigRawDataUrl = "";
    volSigTransparentUrl = "";
    printedNameEdited = false;
    if ($("vol-photo-file")) $("vol-photo-file").value = "";
    if ($("vol-req-files")) $("vol-req-files").value = "";
    if ($("vol-consent-file")) $("vol-consent-file").value = "";
    if ($("vol-sig-file")) $("vol-sig-file").value = "";
    if ($("vol-sig-preview-wrap")) $("vol-sig-preview-wrap").hidden = true;
    if ($("vol-consent-file-meta")) $("vol-consent-file-meta").textContent = "No consent file uploaded yet.";
    if ($("vol-reg-no")) $("vol-reg-no").value = getOrCreateRegNo(currentCat);
    renderSubPrograms();
    renderCategoryFields();
    renderReqFileList();
    setVolStep(1);
    renderPreview();
    if (submitBtn) submitBtn.disabled = false;
  }

  function init() {
    syncAutoDate();
    renderSubPrograms();
    renderCategoryFields();
    renderReqFileList();
    syncGateVisibility();
    renderPreview();

    $("vol-category")?.addEventListener("change", (e) => {
      currentCat = e.target.value || "";
      selectedSubPrograms.clear();
      extraState = {};
      if ($("vol-reg-no")) $("vol-reg-no").value = currentCat ? getOrCreateRegNo(currentCat) : "";
      renderSubPrograms();
      renderCategoryFields();
      syncAgeValidation();
      syncGateVisibility();
      renderPreview();
      setTimeout(reportHeight, 30);
    });

    $("vol-dob")?.addEventListener("change", () => {
      syncAgeValidation();
      renderPreview();
    });

    ["vol-first-name", "vol-middle-name", "vol-last-name", "vol-suffix"].forEach((id) => {
      $(id)?.addEventListener("input", () => {
        syncPrintedNameAuto();
        renderPreview();
      });
      $(id)?.addEventListener("change", () => {
        syncPrintedNameAuto();
        renderPreview();
      });
    });

    $("vol-printed-name")?.addEventListener("input", () => {
      printedNameEdited = true;
      renderPreview();
    });

    $("vol-sig-file")?.addEventListener("change", (e) => {
      const file = e.target?.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        volSigRawDataUrl = String(reader.result || "");
        const th = Number($("vol-sig-threshold")?.value || 215);
        processSignatureBgErase(volSigRawDataUrl, th);
      };
      reader.readAsDataURL(file);
    });

    $("vol-sig-threshold")?.addEventListener("input", (e) => {
      const val = Number(e.target.value || 215);
      if ($("vol-sig-threshold-val")) $("vol-sig-threshold-val").textContent = String(val);
      if (volSigRawDataUrl) processSignatureBgErase(volSigRawDataUrl, val);
    });

    $("vol-sig-clear-btn")?.addEventListener("click", () => {
      volSigRawDataUrl = "";
      volSigTransparentUrl = "";
      if ($("vol-sig-file")) $("vol-sig-file").value = "";
      if ($("vol-sig-preview-wrap")) $("vol-sig-preview-wrap").hidden = true;
      renderPreview();
    });

    $("vol-privacy-modal-btn")?.addEventListener("click", () => openModal("vol-privacy-modal"));
    $("vol-privacy-close")?.addEventListener("click", () => closeModal("vol-privacy-modal"));
    $("vol-privacy-agree-btn")?.addEventListener("click", () => {
      if ($("vol-privacy-consent")) {
        $("vol-privacy-consent").checked = true;
        renderPreview();
      }
      closeModal("vol-privacy-modal");
    });

    document.addEventListener("click", (e) => {
      if (e.target?.closest?.("[data-open-privacy]")) {
        e.preventDefault();
        openModal("vol-privacy-modal");
      }
    });

    document.querySelectorAll("[data-vol-step-btn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetStep = Number(btn.dataset.volStepBtn);
        if (targetStep === 2 && !hasSubProgram()) return;
        setVolStep(targetStep);
      });
    });
    $("vol-step-prev")?.addEventListener("click", () => setVolStep(volStep - 1));
    $("vol-step-next")?.addEventListener("click", () => {
      if (!hasSubProgram()) return;
      setVolStep(volStep + 1);
    });

    $("reg-vol-form")?.addEventListener("input", renderPreview);
    $("reg-vol-form")?.addEventListener("change", renderPreview);

    $("vol-photo-file")?.addEventListener("change", (e) => {
      const file = e.target?.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        volPhotoUrl = String(reader.result || "");
        renderPreview();
      };
      reader.readAsDataURL(file);
    });

    $("vol-req-files")?.addEventListener("change", (e) => {
      const picked = Array.from(e.target?.files || []);
      picked.forEach((f) => {
        if (f.name && !volReqFileNames.includes(f.name)) {
          volReqFileNames.push(f.name);
          volReqFiles.push(f);
        }
      });
      e.target.value = "";
      renderReqFileList();
      renderConfirmProofSummary();
      setTimeout(reportHeight, 30);
    });

    $("vol-consent-file")?.addEventListener("change", (e) => {
      const file = e.target?.files?.[0];
      volConsentFileName = file ? file.name : "";
      if ($("vol-consent-file-meta")) {
        $("vol-consent-file-meta").textContent = volConsentFileName || "No consent file uploaded yet.";
      }
      renderPreview();
    });

    $("vol-full-preview-btn")?.addEventListener("click", () => openModal("vol-full-preview-modal"));
    $("vol-full-preview-close")?.addEventListener("click", () => closeModal("vol-full-preview-modal"));

    $("vol-open-submit-modal-btn")?.addEventListener("click", () => openModal("vol-confirm-modal"));
    $("vol-confirm-close")?.addEventListener("click", () => closeModal("vol-confirm-modal"));
    $("vol-confirm-back")?.addEventListener("click", () => closeModal("vol-confirm-modal"));
    $("vol-confirm-submit-btn")?.addEventListener("click", submitRegistration);

    $("reg-vol-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      openModal("vol-confirm-modal");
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

    setVolStep(1);
    window.addEventListener("load", () => setTimeout(reportHeight, 60));
    window.addEventListener("resize", reportHeight);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();