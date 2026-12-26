(function () {
  const BRGY_LOGO_KEY = "kb_barangay_logo_url";
  const DRAFTS_KEY = "kb_doc_drafts_v1";
  const $ = (id) => document.getElementById(id);

  const CATALOG = [
    {
      id: "clearance",
      category: "certificate",
      label: "Certificate",
      title: "Request for Barangay Clearance",
      paperTitle: "BARANGAY CLEARANCE",
      desc: "For employment, ID, legal use, or travel.",
      fee: 50,
      sla: "1–2 Working Days",
      workingDays: 2,
      isPermit: false,
      isIdCard: false,
      isCedula: false,
      checklist: [
        "1 Valid Government ID",
        "Verified Purok / Barangay Residency",
        "Exact ₱50.00 Cash for OTC Window 1",
        "Claim Pass QR Code (phone or printed)",
      ],
    },
    {
      id: "barangay-id",
      category: "certificate",
      label: "Resident ID",
      title: "Barangay ID",
      paperTitle: "BARANGAY RESIDENT ID",
      desc: "Official resident identification card with OTC pickup.",
      fee: 50,
      sla: "1 Working Day",
      workingDays: 1,
      isPermit: false,
      isIdCard: true,
      isCedula: false,
      checklist: [
        "1 Valid Government ID & Proof of Residency",
        "1x1 Photo taken/verified at Window 1",
        "Exact ₱50.00 Cash for OTC Window 1",
        "Claim Pass QR Code (phone or printed)",
      ],
    },
    {
      id: "cedula",
      category: "certificate",
      label: "Tax Certificate",
      title: "Cedula (Community Tax Certificate)",
      paperTitle: "COMMUNITY TAX CERTIFICATE",
      desc: "Individual CTC computation for basic tax, income, and OTC pickup.",
      fee: 5,
      sla: "Same Day",
      workingDays: 0,
      isPermit: false,
      isIdCard: false,
      isCedula: true,
      checklist: [
        "1 Valid Government ID",
        "Basic Tax (₱5.00 or ₱1.00) + Additional Tax if applicable",
        "Right Thumb Print & OTC Cash at Window 1",
        "Claim Pass QR Code (phone or printed)",
      ],
    },
    {
      id: "indigency",
      category: "certificate",
      label: "Certificate",
      title: "Certificate of Indigency",
      paperTitle: "CERTIFICATE OF INDIGENCY",
      desc: "For scholarship, medical aid, or social welfare assistance.",
      fee: 0,
      sla: "Same Day",
      workingDays: 0,
      isPermit: false,
      isIdCard: false,
      isCedula: false,
      checklist: [
        "1 Valid Government ID",
        "Supporting Proof of Need (if applicable)",
        "FREE (₱0.00) · No payment required",
        "Claim Pass QR Code for Window 1",
      ],
    },
    {
      id: "residency",
      category: "certificate",
      label: "Certificate",
      title: "Certificate of Residency",
      paperTitle: "CERTIFICATE OF RESIDENCY",
      desc: "Proof of residence for bank, work, or government requirements.",
      fee: 50,
      sla: "1 Working Day",
      workingDays: 1,
      isPermit: false,
      isIdCard: false,
      isCedula: false,
      checklist: [
        "1 Valid Government ID with address",
        "Proof of Residency / Utility Bill",
        "Exact ₱50.00 Cash for OTC Window 1",
        "Claim Pass QR Code for Window 1",
      ],
    },
    {
      id: "jobseeker",
      category: "certificate",
      label: "Certificate",
      title: "First-Time Jobseeker Certification",
      paperTitle: "CERTIFICATION (REPUBLIC ACT NO. 11261)",
      desc: "RA 11261 free certification for first-time job applicants.",
      fee: 0,
      sla: "Same Day",
      workingDays: 0,
      isPermit: false,
      isIdCard: false,
      isCedula: false,
      checklist: [
        "Valid ID, School ID, or Diploma/TOR",
        "Oath of Undertaking under RA 11261",
        "FREE (₱0.00) · Exempted under RA 11261",
        "Claim Pass QR Code for Window 1",
      ],
    },
    {
      id: "business-permit",
      category: "permit",
      label: "Barangay Permit",
      title: "Business Clearance / Permit",
      paperTitle: "BARANGAY BUSINESS CLEARANCE",
      desc: "New and renewal clearance for sari-sari stores and micro businesses.",
      fee: 100,
      sla: "2 Working Days",
      workingDays: 2,
      isPermit: true,
      isIdCard: false,
      isCedula: false,
      nameLabel: "Business Name",
      subLabel: "Business Type",
      checklist: [
        "Barangay Residency / Verified Owner ID",
        "DTI Certificate or Lease Contract",
        "Exact ₱100.00 Cash for OTC Window 1",
        "Business Address within Barangay",
      ],
    },
    {
      id: "building-permit",
      category: "permit",
      label: "Barangay Permit",
      title: "Building / Renovation / Fencing",
      paperTitle: "BARANGAY BUILDING / RENOVATION CLEARANCE",
      desc: "Barangay endorsement for repairs, extensions, or perimeter fencing.",
      fee: 150,
      sla: "2–3 Working Days",
      workingDays: 3,
      isPermit: true,
      isIdCard: false,
      isCedula: false,
      nameLabel: "Project / Property Owner Name",
      subLabel: "Scope of Work",
      checklist: [
        "Proof of Ownership or Lot Authorization",
        "Simple Sketch / Scope of Repair or Fence",
        "Exact ₱150.00 Cash for OTC Window 1",
        "Neighbor / Purok Coordination Clearance",
      ],
    },
    {
      id: "excavation-permit",
      category: "permit",
      label: "Barangay Permit",
      title: "Excavation / Utility Works",
      paperTitle: "BARANGAY EXCAVATION / UTILITY ENDORSEMENT",
      desc: "Road or drainage trenching endorsement with Purok coordination.",
      fee: 150,
      sla: "2–3 Working Days",
      workingDays: 3,
      isPermit: true,
      isIdCard: false,
      isCedula: false,
      nameLabel: "Contractor / Utility Provider",
      subLabel: "Work Description",
      checklist: [
        "Utility Work Order / Project Details",
        "Site Restoration & Safety Commitment",
        "Exact ₱150.00 Cash for OTC Window 1",
        "Purok Captain Coordination Notice",
      ],
    },
    {
      id: "event-permit",
      category: "permit",
      label: "Barangay Permit",
      title: "Event / Sound System Permit",
      paperTitle: "BARANGAY EVENT & SOUND SYSTEM PERMIT",
      desc: "Street gatherings, fiesta activities, or amplified sound clearance.",
      fee: 100,
      sla: "1–2 Working Days",
      workingDays: 2,
      isPermit: true,
      isIdCard: false,
      isCedula: false,
      nameLabel: "Event / Organizer Name",
      subLabel: "Event Type & Equipment",
      checklist: [
        "Valid ID of Organizer / Host",
        "Event Date, Time, and Noise-Curfew Compliance",
        "Exact ₱100.00 Cash for OTC Window 1",
        "Venue / Street Clearance Approval",
      ],
    },
    {
      id: "hauling-permit",
      category: "permit",
      label: "Barangay Permit",
      title: "Hauling / Transport Permit",
      paperTitle: "BARANGAY HAULING / TRANSPORT PASS",
      desc: "Local delivery, construction materials, or relocation transport pass.",
      fee: 100,
      sla: "1–2 Working Days",
      workingDays: 2,
      isPermit: true,
      isIdCard: false,
      isCedula: false,
      nameLabel: "Hauler / Recipient Name",
      subLabel: "Cargo / Materials Description",
      checklist: [
        "Valid ID of Requestor / Driver",
        "List of Materials / Items & Plate Number",
        "Exact ₱100.00 Cash for OTC Window 1",
        "Scheduled Hauling Route & Hours",
      ],
    },
  ];

  const HISTORY_ITEMS = [
    { ref: "REQ-2025-1104", title: "Request for Barangay Clearance", date: "Nov 12, 2025", status: "Completed", fee: 50 },
    { ref: "REQ-2025-0819", title: "Certificate of Residency", date: "Aug 20, 2025", status: "Completed", fee: 50 },
    { ref: "REQ-2025-0502", title: "First-Time Jobseeker Cert", date: "May 02, 2025", status: "Completed", fee: 0 },
    { ref: "REQ-2025-0311", title: "Certificate of Indigency", date: "Mar 11, 2025", status: "Completed", fee: 0 },
    { ref: "REQ-2025-0118", title: "Business Clearance / Permit", date: "Jan 18, 2025", status: "Completed", fee: 100 },
  ];

  let activeTab = "catalog";
  let toastTimer = null;

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function showToast(msg) {
    const el = $("docs-toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2800);
  }

  function formatFee(fee) {
    return fee === 0 ? "FREE (₱0.00)" : `₱${fee.toFixed(2)}`;
  }

  function getTargetDateLabel(workingDays) {
    const d = new Date();
    let added = 0;
    while (added < workingDays) {
      d.setDate(d.getDate() + 1);
      const day = d.getDay();
      if (day !== 0 && day !== 6) added += 1;
    }
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function getAllDrafts() {
    try {
      return JSON.parse(localStorage.getItem(DRAFTS_KEY) || "{}");
    } catch (_) {
      return {};
    }
  }

  function saveDraftFor(docId, data) {
    try {
      const drafts = getAllDrafts();
      drafts[docId] = { ...data, savedAt: new Date().toISOString() };
      localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
    } catch (_) {}
  }

  function clearDraftFor(docId) {
    try {
      const drafts = getAllDrafts();
      delete drafts[docId];
      localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
    } catch (_) {}
  }

  function renderClaimQr(seedText) {
    const box = $("docs-qr-box");
    if (!box) return;

    const size = 21;
    let hash = 2166136261;
    for (let i = 0; i < seedText.length; i += 1) {
      hash ^= seedText.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    const isFinder = (r, c) =>
      (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);

    const isFinderDark = (r, c) => {
      const lr = r >= size - 7 ? r - (size - 7) : r;
      const lc = c >= size - 7 ? c - (size - 7) : c;
      if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
      if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
      return false;
    };

    const rects = [];
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        let dark = false;
        if (isFinder(r, c)) {
          dark = isFinderDark(r, c);
        } else if (r === 6 || c === 6) {
          dark = (r + c) % 2 === 0;
        } else {
          const bit = (hash >>> ((r * size + c) % 31)) ^ ((r * 13 + c * 7) % 5);
          dark = (bit & 1) === 1;
        }
        if (dark) {
          rects.push(`<rect x="${c}" y="${r}" width="1" height="1" fill="#0f172a"/>`);
        }
      }
    }

    box.innerHTML = `<svg class="docs-qr-svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="QR Code for ${escapeHtml(seedText)}">${rects.join("")}</svg>`;
  }

  function getDashboardUrl() {
    const pathname = window.location.pathname || "/";
    const idx = pathname.indexOf("/frontend/");
    if (idx !== -1) {
      return `${window.location.origin}${pathname.slice(0, idx)}/frontend/index.html#residents`;
    }
    return `${window.location.origin}/frontend/index.html#residents`;
  }

  function applyBarangayLogo(user) {
    const img = $("docs-barangay-logo");
    const fallback = $("docs-barangay-logo-fallback");
    if (!img || !fallback) return;

    let url = user?.barangay_logo_url || "";
    if (!url) {
      try {
        url = localStorage.getItem(BRGY_LOGO_KEY) || "";
      } catch (_) {}
    }

    if (url) {
      img.src = url;
      img.hidden = false;
      fallback.style.display = "none";
      img.onerror = () => {
        img.hidden = true;
        fallback.style.display = "inline-flex";
      };
    } else {
      img.hidden = true;
      fallback.style.display = "inline-flex";
    }
  }

  function getDefaultResidentProfile() {
    const user = window.kbAuth?.getUser ? window.kbAuth.getUser() : null;
    const fullName =
      (user && window.kbAuth?.formatFullName && window.kbAuth.formatFullName(user)) ||
      user?.first_name ||
      "Juan Dela Cruz";
    const address =
      [user?.street_purok, user?.barangay_name || "Barangay San Jose", "San Pablo City, Laguna"]
        .filter(Boolean)
        .join(", ");
    const mobile = user?.mobile_number || "+63 912 345 6789";
    return { fullName, address, mobile, barangay: user?.barangay_name || "Barangay San Jose" };
  }

  function renderCatalog() {
    const grid = $("docs-items-grid");
    const countEl = $("docs-catalog-count");
    if (!grid) return;

    const filtered = CATALOG.filter((item) => {
      return (
        activeTab === "catalog" ||
        activeTab === "history" ||
        (activeTab === "certificates" && item.category === "certificate") ||
        (activeTab === "permits" && item.category === "permit")
      );
    });

    if (countEl) countEl.textContent = `${filtered.length} items`;

    grid.innerHTML = filtered
      .map(
        (item) => `
          <article class="docs-item-card">
            <div>
              <span class="docs-item-cat">${item.label}</span>
              <h3>${item.title}</h3>
              <p>${item.desc}</p>
            </div>
            <div>
              <div class="docs-item-meta">
                <span class="${item.fee === 0 ? "docs-fee-free" : "docs-fee-paid"}">${formatFee(item.fee)}</span>
                <span class="docs-item-sla">⏱ ${item.sla}</span>
              </div>
              <button type="button" class="docs-request-btn" data-request-id="${item.id}">
                Request Now →
              </button>
            </div>
          </article>
        `
      )
      .join("");

    grid.querySelectorAll("[data-request-id]").forEach((btn) => {
      btn.addEventListener("click", () => openModal(btn.dataset.requestId));
    });
  }

  function renderHistory() {
    const railList = $("docs-rail-history");
    const tbody = $("docs-history-tbody");

    if (railList) {
      railList.innerHTML = HISTORY_ITEMS.slice(0, 3)
        .map(
          (row) => `
            <div class="docs-history-row">
              <div>
                <p class="docs-history-title">● ${row.ref} · ${row.title}</p>
                <p class="docs-history-sub">${row.status} ${row.date}</p>
              </div>
              <span class="docs-history-fee">₱${row.fee.toFixed(2)}</span>
            </div>
          `
        )
        .join("");
    }

    if (tbody) {
      tbody.innerHTML = HISTORY_ITEMS.map(
        (row) => `
          <tr>
            <td>${row.ref}</td>
            <td><strong>${row.title}</strong></td>
            <td>${row.date}</td>
            <td>${row.status}</td>
            <td>₱${row.fee.toFixed(2)}</td>
          </tr>
        `
      ).join("");
    }
  }

  function getSelectedItem() {
    const id = $("docs-type-select")?.value;
    return CATALOG.find((c) => c.id === id) || CATALOG[0];
  }

  function populateSelect(selectedId) {
    const select = $("docs-type-select");
    if (!select) return;
    select.innerHTML = CATALOG.map(
      (item) => `<option value="${item.id}">${item.title} (${formatFee(item.fee)})</option>`
    ).join("");
    if (selectedId) select.value = selectedId;
  }

  function computeCedulaTotals(data) {
    const basic = Number(data.ctcBasic || 5);
    const gross = Math.max(0, Number(data.ctcGross || 0));
    const salaries = Math.max(0, Number(data.ctcSalaries || 0));
    const interest = Math.max(0, Number(data.ctcInterest || 0));
    const additional = Math.min(5000, Math.floor((gross + salaries) / 1000));
    const total = basic + additional + interest;
    return { basic, additional, interest, total };
  }

  function collectFormData() {
    const first = ($("docs-first-input")?.value || "").trim();
    const middle = ($("docs-middle-input")?.value || "").trim();
    const last = ($("docs-last-input")?.value || "").trim();
    const suffix = ($("docs-suffix-input")?.value || "").trim();
    const composedIdName = [first, middle, last, suffix && suffix !== "None" ? suffix : ""]
      .filter(Boolean)
      .join(" ");

    const ctcSurname = ($("docs-ctc-surname")?.value || "").trim();
    const ctcFirst = ($("docs-ctc-first")?.value || "").trim();
    const ctcMiddle = ($("docs-ctc-middle")?.value || "").trim();
    const composedCtcName = [ctcSurname ? `${ctcSurname},` : "", ctcFirst, ctcMiddle]
      .filter(Boolean)
      .join(" ");

    return {
      first,
      middle,
      last,
      suffix,
      dob: ($("docs-dob-input")?.value || "").trim(),
      gender: ($("docs-gender-input")?.value || "Male").trim(),
      blood: ($("docs-blood-input")?.value || "O+").trim(),
      civil: ($("docs-civil-input")?.value || "Single").trim(),
      emerName: ($("docs-emer-name-input")?.value || "").trim(),
      emerPhone: ($("docs-emer-phone-input")?.value || "").trim(),
      ctcSurname,
      ctcFirst,
      ctcMiddle,
      ctcName: composedCtcName || "DELA CRUZ, JUAN M.",
      ctcTin: ($("docs-ctc-tin")?.value || "").trim(),
      ctcSex: ($("docs-ctc-sex")?.value || "Male").trim(),
      ctcCitizenship: ($("docs-ctc-citizenship")?.value || "Filipino").trim(),
      ctcPob: ($("docs-ctc-pob")?.value || "San Pablo City, Laguna").trim(),
      ctcDob: ($("docs-ctc-dob")?.value || "").trim(),
      ctcCivil: ($("docs-ctc-civil")?.value || "Single").trim(),
      ctcHeight: ($("docs-ctc-height")?.value || "170 cm").trim(),
      ctcWeight: ($("docs-ctc-weight")?.value || "65 kg").trim(),
      ctcOccupation: ($("docs-ctc-occupation")?.value || "").trim(),
      ctcBasic: Number($("docs-ctc-basic")?.value || 5),
      ctcGross: Number($("docs-ctc-gross")?.value || 0),
      ctcSalaries: Number($("docs-ctc-salaries")?.value || 0),
      ctcInterest: Number($("docs-ctc-interest")?.value || 0),
      copies: Math.max(1, Number($("docs-copies-input")?.value || 1)),
      fullName: composedIdName || ($("docs-fullname-input")?.value || "").trim(),
      mobile: ($("docs-mobile-input")?.value || "").trim(),
      address: ($("docs-address-input")?.value || "").trim(),
      purpose: ($("docs-purpose-input")?.value || "").trim(),
      years: ($("docs-years-input")?.value || "0").trim(),
      months: ($("docs-months-input")?.value || "0").trim(),
      beneficiary: ($("docs-beneficiary-input")?.value || "").trim(),
      notes: ($("docs-notes-input")?.value || "").trim(),
      edu: ($("docs-edu-input")?.value || "College Graduate").trim(),
      school: ($("docs-school-input")?.value || "").trim(),
      permitKind: ($("docs-permit-kind")?.value || "New Application").trim(),
      permitName: ($("docs-permit-name")?.value || "").trim(),
      permitSub: ($("docs-permit-sub")?.value || "").trim(),
      permitDetails: ($("docs-permit-details")?.value || "").trim(),
      smsAlert: Boolean($("docs-sms-alert")?.checked),
    };
  }

  function applyDraftOrDefaults(itemId) {
    const defaults = getDefaultResidentProfile();
    const draft = getAllDrafts()[itemId] || {};
    const parts = defaults.fullName.split(/\s+/);

    if ($("docs-first-input")) $("docs-first-input").value = draft.first || parts[0] || "Juan";
    if ($("docs-middle-input")) $("docs-middle-input").value = draft.middle || "Mercado";
    if ($("docs-last-input")) $("docs-last-input").value = draft.last || parts.slice(1).join(" ") || "Dela Cruz";
    if ($("docs-suffix-input")) $("docs-suffix-input").value = draft.suffix || "None";
    if ($("docs-dob-input")) $("docs-dob-input").value = draft.dob || "1995-11-24";
    if ($("docs-gender-input")) $("docs-gender-input").value = draft.gender || "Male";
    if ($("docs-blood-input")) $("docs-blood-input").value = draft.blood || "O+";
    if ($("docs-civil-input")) $("docs-civil-input").value = draft.civil || "Single";
    if ($("docs-emer-name-input")) $("docs-emer-name-input").value = draft.emerName || "Maria M. Dela Cruz";
    if ($("docs-emer-phone-input")) $("docs-emer-phone-input").value = draft.emerPhone || "+63 918 765 4321";

    if ($("docs-ctc-surname")) $("docs-ctc-surname").value = draft.ctcSurname || "Dela Cruz";
    if ($("docs-ctc-first")) $("docs-ctc-first").value = draft.ctcFirst || parts[0] || "Juan";
    if ($("docs-ctc-middle")) $("docs-ctc-middle").value = draft.ctcMiddle || "Mercado";
    if ($("docs-ctc-tin")) $("docs-ctc-tin").value = draft.ctcTin || "";
    if ($("docs-ctc-sex")) $("docs-ctc-sex").value = draft.ctcSex || "Male";
    if ($("docs-ctc-citizenship")) $("docs-ctc-citizenship").value = draft.ctcCitizenship || "Filipino";
    if ($("docs-ctc-pob")) $("docs-ctc-pob").value = draft.ctcPob || "San Pablo City, Laguna";
    if ($("docs-ctc-dob")) $("docs-ctc-dob").value = draft.ctcDob || "1995-11-24";
    if ($("docs-ctc-civil")) $("docs-ctc-civil").value = draft.ctcCivil || "Single";
    if ($("docs-ctc-height")) $("docs-ctc-height").value = draft.ctcHeight || "170 cm";
    if ($("docs-ctc-weight")) $("docs-ctc-weight").value = draft.ctcWeight || "65 kg";
    if ($("docs-ctc-occupation")) $("docs-ctc-occupation").value = draft.ctcOccupation || "Employee";
    if ($("docs-ctc-basic")) $("docs-ctc-basic").value = String(draft.ctcBasic ?? 5);
    if ($("docs-ctc-gross")) $("docs-ctc-gross").value = String(draft.ctcGross ?? 0);
    if ($("docs-ctc-salaries")) $("docs-ctc-salaries").value = String(draft.ctcSalaries ?? 0);
    if ($("docs-ctc-interest")) $("docs-ctc-interest").value = String(draft.ctcInterest ?? 0);

    if ($("docs-copies-input")) $("docs-copies-input").value = draft.copies || 1;
    if ($("docs-fullname-input")) $("docs-fullname-input").value = draft.fullName || defaults.fullName;
    if ($("docs-mobile-input")) $("docs-mobile-input").value = draft.mobile || defaults.mobile;
    if ($("docs-address-input")) $("docs-address-input").value = draft.address || defaults.address;
    if ($("docs-purpose-input")) $("docs-purpose-input").value = draft.purpose || "";
    if ($("docs-years-input")) $("docs-years-input").value = draft.years ?? "5";
    if ($("docs-months-input")) $("docs-months-input").value = draft.months ?? "0";
    if ($("docs-beneficiary-input")) $("docs-beneficiary-input").value = draft.beneficiary || "";
    if ($("docs-notes-input")) $("docs-notes-input").value = draft.notes || "";
    if ($("docs-edu-input")) $("docs-edu-input").value = draft.edu || "College Graduate";
    if ($("docs-school-input")) $("docs-school-input").value = draft.school || "";
    if ($("docs-permit-kind")) $("docs-permit-kind").value = draft.permitKind || "New Application";
    if ($("docs-permit-name")) $("docs-permit-name").value = draft.permitName || "";
    if ($("docs-permit-sub")) $("docs-permit-sub").value = draft.permitSub || "";
    if ($("docs-permit-details")) $("docs-permit-details").value = draft.permitDetails || "";
    if ($("docs-sms-alert")) $("docs-sms-alert").checked = draft.smsAlert !== false;
    if ($("docs-certify-check")) $("docs-certify-check").checked = false;
  }

  function buildPreviewMarkup(item, data) {
    const name = escapeHtml((data.fullName || "RESIDENT NAME").toUpperCase());
    const addr = escapeHtml(data.address || "Purok, Barangay, San Pablo City, Laguna");
    const purpose = escapeHtml((data.purpose || "LEGAL / GENERAL PURPOSES").toUpperCase());
    const today = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

    if (item.id === "indigency") {
      const beneficiary = escapeHtml((data.beneficiary || data.fullName || "RESIDENT NAME").toUpperCase());
      const notes = data.notes ? `<p>Additional Details: ${escapeHtml(data.notes)}</p>` : "";
      return `
        <p class="docs-paper-salutation">TO WHOM IT MAY CONCERN:</p>
        <p>This is to certify that <strong>${beneficiary}</strong>, of legal age, Filipino citizen, is a bona fide resident of <strong>${addr}</strong>, whose family belongs to the low-income / indigent sector of this barangay.</p>
        <p>This certification is issued upon request for <strong>${purpose}</strong> purposes and is exempted from barangay fees.</p>
        ${notes}
        <p>Draft generated on ${today}. Valid copy issued only at Window 1.</p>
      `;
    }

    if (item.id === "residency") {
      return `
        <p class="docs-paper-salutation">TO WHOM IT MAY CONCERN:</p>
        <p>This is to certify that <strong>${name}</strong>, of legal age, Filipino citizen, is a bona fide resident of <strong>${addr}</strong>, having resided in this barangay for <strong>${escapeHtml(data.years)} year(s)</strong> and <strong>${escapeHtml(data.months)} month(s)</strong>.</p>
        <p>This certification is issued upon the request of the above-named person for <strong>${purpose}</strong>.</p>
        <p>Draft generated on ${today}. Official copy requires signature and dry seal at Window 1.</p>
      `;
    }

    if (item.id === "jobseeker") {
      const school = escapeHtml(data.school || "School / Institution");
      return `
        <p class="docs-paper-salutation">TO WHOM IT MAY CONCERN:</p>
        <p>This is to certify that <strong>${name}</strong>, Filipino citizen, residing at <strong>${addr}</strong>, is a first-time jobseeker and qualifies for the benefits provided under <strong>Republic Act No. 11261</strong>.</p>
        <p>Educational Attainment: <strong>${escapeHtml(data.edu)}</strong> (${school}).</p>
        <p>Issued free of charge upon execution of the Oath of Undertaking. Draft date: ${today}.</p>
      `;
    }

    if (item.isPermit) {
      const entityName = escapeHtml((data.permitName || "BUSINESS / PROJECT / EVENT NAME").toUpperCase());
      const sub = escapeHtml(data.permitSub || item.title);
      const details = escapeHtml(data.permitDetails || data.address || "Within Barangay Jurisdiction");
      return `
        <p class="docs-paper-salutation">TO WHOM IT MAY CONCERN:</p>
        <p>This draft confirms that <strong>${entityName}</strong> (${escapeHtml(data.permitKind)}), owned/requested by <strong>${name}</strong>, with details <strong>${sub}</strong>, is applying for barangay clearance/endorsement.</p>
        <p>Location / Route / Schedule: <strong>${details}</strong></p>
        <p>Purpose: <strong>${purpose}</strong>. This document is unsigned and serves as an application preview only. Official permit is released upon OTC verification at Window 1.</p>
      `;
    }

    return `
      <p class="docs-paper-salutation">TO WHOM IT MAY CONCERN:</p>
      <p>This is to certify that <strong>${name}</strong>, of legal age, Filipino citizen, is a resident of <strong>${addr}</strong>, and has no derogatory record filed in this office as of this date.</p>
      <p>This clearance is issued upon request for <strong>${purpose}</strong> (${data.copies} ${data.copies > 1 ? "copies" : "copy"}).</p>
      <p>Draft generated on ${today}. Official signed copy with dry seal is claimed at Window 1.</p>
    `;
  }

  function syncModalView() {
    const item = getSelectedItem();
    const data = collectFormData();
    const ctcTotals = computeCedulaTotals(data);
    const unitFee = item.isCedula ? ctcTotals.total : item.fee;
    const totalFee = unitFee * data.copies;
    const isFree = totalFee === 0;
    const hasDraft = Boolean(getAllDrafts()[item.id]);

    if ($("docs-id-extra")) $("docs-id-extra").hidden = !item.isIdCard;
    if ($("docs-cedula-extra")) $("docs-cedula-extra").hidden = !item.isCedula;
    if ($("docs-standard-name-row")) $("docs-standard-name-row").hidden = item.isIdCard || item.isCedula;
    if ($("docs-residency-extra")) $("docs-residency-extra").hidden = item.id !== "residency";
    if ($("docs-indigency-extra")) $("docs-indigency-extra").hidden = item.id !== "indigency";
    if ($("docs-jobseeker-extra")) $("docs-jobseeker-extra").hidden = item.id !== "jobseeker";
    if ($("docs-permit-extra")) $("docs-permit-extra").hidden = !item.isPermit;

    if (item.isPermit) {
      if ($("docs-permit-name-label")) $("docs-permit-name-label").textContent = item.nameLabel || "Business / Project Name";
      if ($("docs-permit-sub-label")) $("docs-permit-sub-label").textContent = item.subLabel || "Type / Scope";
    }

    if ($("docs-modal-title")) $("docs-modal-title").textContent = `${item.title} Form`;
    if ($("docs-modal-otc-text")) {
      $("docs-modal-otc-text").innerHTML = isFree
        ? "<strong>PAALALA:</strong> FREE OF CHARGE (₱0.00). Strictly Over-the-Counter pickup at Window 1 ng Barangay Hall."
        : `<strong>PAALALA:</strong> Over-the-Counter (OTC) Cash Only (₱${totalFee.toFixed(2)}) sa Window 1 ng Barangay Hall. Walang online payment upang iwas-scam.`;
    }

    if ($("docs-sum-doc")) $("docs-sum-doc").textContent = data.copies > 1 ? `${item.title} (x${data.copies})` : item.title;
    if ($("docs-sum-fee")) $("docs-sum-fee").textContent = isFree ? "FREE (₱0.00)" : `₱${totalFee.toFixed(2)}`;
    if ($("docs-sum-fee-note")) {
      $("docs-sum-fee-note").textContent = isFree
        ? "(No payment required · Pickup at Window 1)"
        : "(Pay strictly Over-the-Counter Cash at Window 1)";
    }
    if ($("docs-sum-sla")) $("docs-sum-sla").textContent = item.sla;
    if ($("docs-sum-target")) $("docs-sum-target").textContent = `Target: ${getTargetDateLabel(item.workingDays)}`;
    if ($("docs-sum-status")) $("docs-sum-status").textContent = hasDraft ? "Saved Draft / Ready to Submit" : "Draft / Ready to Submit";
    if ($("docs-submit-btn")) $("docs-submit-btn").textContent = isFree ? "Submit Free Request →" : "Submit Request →";

    const checklistEl = $("docs-sum-checklist");
    if (checklistEl) {
      checklistEl.innerHTML = item.checklist
        .map((line) => `<li><span class="docs-summary-check">✓</span><span>${escapeHtml(line)}</span></li>`)
        .join("");
    }

    if ($("docs-paper-doc")) $("docs-paper-doc").hidden = item.isIdCard || item.isCedula;
    if ($("docs-id-card-preview")) $("docs-id-card-preview").hidden = !item.isIdCard;
    if ($("docs-cedula-preview")) $("docs-cedula-preview").hidden = !item.isCedula;

    if (item.isIdCard) {
      if ($("docs-id-prev-name")) $("docs-id-prev-name").textContent = (data.fullName || "JUAN M. DELA CRUZ").toUpperCase();
      if ($("docs-id-prev-addr")) $("docs-id-prev-addr").textContent = data.address || "Purok 3, Barangay San Jose";
      if ($("docs-id-prev-meta")) $("docs-id-prev-meta").textContent = `Blood: ${data.blood} · Civil: ${data.civil} · ${data.gender}`;
      if ($("docs-id-prev-emer")) {
        $("docs-id-prev-emer").textContent = `Emergency: ${data.emerName || "N/A"} (${data.emerPhone || "N/A"})`;
      }
    } else if (item.isCedula) {
      const now = new Date();
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const dd = String(now.getDate()).padStart(2, "0");
      const yy = String(now.getFullYear()).slice(-2);
      const grossTaxDue = Math.floor(Math.max(0, data.ctcGross) / 1000);
      const salTaxDue = Math.floor(Math.max(0, data.ctcSalaries) / 1000);
      const subTotal = ctcTotals.basic + ctcTotals.additional;

      if ($("docs-ctc-sheet-year")) $("docs-ctc-sheet-year").textContent = String(now.getFullYear());
      if ($("docs-ctc-sheet-place")) $("docs-ctc-sheet-place").textContent = (data.ctcPob || "SAN PABLO CITY, LAGUNA").toUpperCase();
      if ($("docs-ctc-sheet-date")) $("docs-ctc-sheet-date").textContent = `${mm}-${dd}-${yy}`;
      if ($("docs-ctc-sheet-name")) $("docs-ctc-sheet-name").textContent = data.ctcName.toUpperCase();
      if ($("docs-ctc-sheet-tin")) $("docs-ctc-sheet-tin").textContent = data.ctcTin || "—";
      if ($("docs-ctc-sheet-addr")) $("docs-ctc-sheet-addr").textContent = (data.address || "BARANGAY SAN JOSE, SAN PABLO CITY, LAGUNA").toUpperCase();
      if ($("docs-ctc-sex-m")) $("docs-ctc-sex-m").textContent = data.ctcSex === "Male" ? "[x] 1 MALE" : "[ ] 1 MALE";
      if ($("docs-ctc-sex-f")) $("docs-ctc-sex-f").textContent = data.ctcSex === "Female" ? "[x] 2 FEMALE" : "[ ] 2 FEMALE";
      if ($("docs-ctc-sheet-cit")) $("docs-ctc-sheet-cit").textContent = data.ctcCitizenship || "Filipino";
      if ($("docs-ctc-sheet-pob")) $("docs-ctc-sheet-pob").textContent = data.ctcPob || "San Pablo City, Laguna";
      if ($("docs-ctc-sheet-height")) $("docs-ctc-sheet-height").textContent = data.ctcHeight || "170 cm";
      if ($("docs-ctc-sheet-civil")) $("docs-ctc-sheet-civil").textContent = data.ctcCivil || "Single";
      if ($("docs-ctc-sheet-dob")) $("docs-ctc-sheet-dob").textContent = data.ctcDob || "11/24/1995";
      if ($("docs-ctc-sheet-weight")) $("docs-ctc-sheet-weight").textContent = data.ctcWeight || "65 kg";
      if ($("docs-ctc-sheet-occ")) $("docs-ctc-sheet-occ").textContent = data.ctcOccupation || "Employee";
      if ($("docs-ctc-sheet-basic")) $("docs-ctc-sheet-basic").textContent = ctcTotals.basic.toFixed(2);
      if ($("docs-ctc-sheet-add")) $("docs-ctc-sheet-add").textContent = ctcTotals.additional.toFixed(2);
      if ($("docs-ctc-sheet-gross")) $("docs-ctc-sheet-gross").textContent = Math.max(0, data.ctcGross).toFixed(2);
      if ($("docs-ctc-sheet-gross-due")) $("docs-ctc-sheet-gross-due").textContent = grossTaxDue.toFixed(2);
      if ($("docs-ctc-sheet-sal")) $("docs-ctc-sheet-sal").textContent = Math.max(0, data.ctcSalaries).toFixed(2);
      if ($("docs-ctc-sheet-sal-due")) $("docs-ctc-sheet-sal-due").textContent = salTaxDue.toFixed(2);
      if ($("docs-ctc-sheet-sub")) $("docs-ctc-sheet-sub").textContent = subTotal.toFixed(2);
      if ($("docs-ctc-sheet-int")) $("docs-ctc-sheet-int").textContent = ctcTotals.interest.toFixed(2);
      if ($("docs-ctc-sheet-total")) $("docs-ctc-sheet-total").textContent = `₱${ctcTotals.total.toFixed(2)}`;
    } else {
      const profile = getDefaultResidentProfile();
      if ($("docs-prev-brgy")) $("docs-prev-brgy").textContent = profile.barangay.toUpperCase();
      if ($("docs-prev-title")) $("docs-prev-title").textContent = item.paperTitle;
      if ($("docs-prev-content")) $("docs-prev-content").innerHTML = buildPreviewMarkup(item, data);
    }
  }

  function openModal(itemId) {
    const backdrop = $("docs-modal-backdrop");
    if (!backdrop) return;
    const targetId = itemId || CATALOG[0].id;
    populateSelect(targetId);
    applyDraftOrDefaults(targetId);
    $("docs-modal-body")?.classList.remove("is-showing-preview");
    if ($("docs-preview-toggle-btn")) $("docs-preview-toggle-btn").textContent = "Show Preview";
    syncModalView();
    backdrop.hidden = false;
  }

  function closeModal() {
    const backdrop = $("docs-modal-backdrop");
    if (backdrop) backdrop.hidden = true;
  }

  function setActiveTab(tab) {
    activeTab = tab;
    document.querySelectorAll("[data-docs-tab]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.docsTab === tab);
    });

    const isHistory = tab === "history";
    const catalogSec = $("docs-catalog-section");
    const historySec = $("docs-history-section");
    const heading = $("docs-catalog-heading");

    if (catalogSec) catalogSec.hidden = isHistory;
    if (historySec) historySec.hidden = !isHistory;

    if (heading) {
      if (tab === "certificates") heading.textContent = "Available Certificates & Clearances";
      else if (tab === "permits") heading.textContent = "Available Barangay Permits";
      else heading.textContent = "Available Documents & Permits to Request";
    }

    renderCatalog();
  }

  function bindEvents() {
    const backUrl = getDashboardUrl();
    if ($("docs-back-home-link")) $("docs-back-home-link").href = backUrl;
    if ($("docs-logo-home-link")) $("docs-logo-home-link").href = backUrl;

    document.querySelectorAll("[data-docs-tab]").forEach((btn) => {
      btn.addEventListener("click", () => setActiveTab(btn.dataset.docsTab));
    });

    $("docs-open-modal-btn")?.addEventListener("click", () => openModal());
    $("docs-modal-close")?.addEventListener("click", closeModal);

    $("docs-modal-backdrop")?.addEventListener("click", (e) => {
      if (e.target === $("docs-modal-backdrop")) closeModal();
    });

    $("docs-preview-toggle-btn")?.addEventListener("click", () => {
      const body = $("docs-modal-body");
      const btn = $("docs-preview-toggle-btn");
      if (!body || !btn) return;
      const showing = body.classList.toggle("is-showing-preview");
      btn.textContent = showing ? "Hide Preview" : "Show Preview";
    });

    $("docs-type-select")?.addEventListener("change", () => {
      const item = getSelectedItem();
      applyDraftOrDefaults(item.id);
      syncModalView();
    });

    $("docs-request-form")?.addEventListener("input", syncModalView);
    $("docs-request-form")?.addEventListener("change", syncModalView);

    $("docs-save-draft-btn")?.addEventListener("click", () => {
      const item = getSelectedItem();
      saveDraftFor(item.id, collectFormData());
      syncModalView();
      showToast(`Draft saved for ${item.title}. You can resume it anytime.`);
    });

    $("docs-request-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const item = getSelectedItem();
      const data = collectFormData();
      const unitFee = item.isCedula ? computeCedulaTotals(data).total : item.fee;
      const totalFee = unitFee * data.copies;
      const ref = `REQ-2026-${Math.floor(1000 + Math.random() * 9000)}`;

      if ($("docs-active-title")) {
        $("docs-active-title").textContent =
          data.copies > 1 ? `Active Request: ${item.title} (x${data.copies})` : `Active Request: ${item.title}`;
      }
      if ($("docs-active-ref")) {
        $("docs-active-ref").textContent = `Ref: ${ref} · Submitted: Today · Target Release: ${getTargetDateLabel(item.workingDays)}`;
      }
      if ($("docs-claim-fee")) {
        $("docs-claim-fee").textContent =
          totalFee === 0 ? "Window 1 · Fee: FREE (₱0.00)" : `Window 1 · Fee: ₱${totalFee.toFixed(2)} OTC Cash`;
      }
      renderClaimQr(`${ref}|${item.id}|${data.copies}`);
      clearDraftFor(item.id);

      closeModal();
      showToast(
        totalFee === 0
          ? `Request ${ref} submitted for ${item.title} (FREE). Claim at Window 1.`
          : `Request ${ref} submitted for ${item.title}. Pay ₱${totalFee.toFixed(2)} OTC at Window 1.`
      );
    });

    $("docs-download-pass-btn")?.addEventListener("click", () => {
      showToast("Claim Pass PDF preview ready for Window 1 pickup.");
    });

    const user = window.kbAuth?.getUser ? window.kbAuth.getUser() : null;
    if (user) {
      const fullName =
        (window.kbAuth?.formatFullName && window.kbAuth.formatFullName(user)) ||
        user.first_name;
      if (fullName && $("docs-user-name")) $("docs-user-name").textContent = fullName;
      if (fullName && $("docs-user-avatar")) {
        const parts = fullName.trim().split(/\s+/);
        const initials = ((parts[0]?.[0] || "") + (parts[1]?.[0] || parts[0]?.[1] || "")).toUpperCase();
        $("docs-user-avatar").textContent = initials || "JD";
      }
      const meta = [user.street_purok, user.is_verified ? "Verified" : "Pending"].filter(Boolean).join(" · ");
      if (meta && $("docs-user-meta")) $("docs-user-meta").textContent = `(${meta})`;
    }
    applyBarangayLogo(user);
  }

  function init() {
    renderClaimQr("REQ-2026-0842|clearance");
    renderCatalog();
    renderHistory();
    populateSelect(CATALOG[0].id);
    bindEvents();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();