(function () {
  const BRGY_LOGO_KEY = "kb_barangay_logo_url";
  const DRAFTS_KEY = "kb_doc_drafts_v1";
  const REQUESTS_KEY = "kb_doc_requests_v1";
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
      supportingLabel: "",
      checklist: [
        "1 Valid Government ID (Front & Back upload)",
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
      supportingLabel: "",
      checklist: [
        "1 Valid Government ID (Front & Back upload)",
        "1x1 or 2x2 ID Picture (White Background)",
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
      supportingLabel: "",
      checklist: [
        "1 Valid Government ID (Front & Back upload)",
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
      supportingLabel: "Supporting Proof (Medical Abstract / School Assessment / Billing)",
      checklist: [
        "1 Valid Government ID (Front & Back upload)",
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
      supportingLabel: "Proof of Billing (Electric / Water Bill)",
      checklist: [
        "1 Valid Government ID (Front & Back upload)",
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
      supportingLabel: "Proof of Graduation / Enrollment (Diploma, TOR, or Certificate)",
      checklist: [
        "Valid ID or School ID (Front & Back upload)",
        "Proof of Graduation / Enrollment",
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
      supportingLabel: "DTI / SEC / CDA Certificate or Lease Contract",
      checklist: [
        "Owner Valid ID (Front & Back upload)",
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
      supportingLabel: "Proof of Ownership / Lot Authorization or Sketch Plan",
      checklist: [
        "Applicant Valid ID (Front & Back upload)",
        "Proof of Ownership / Lot Authorization & Sketch",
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
      supportingLabel: "Utility Work Order / Site Sketch",
      checklist: [
        "Applicant Valid ID (Front & Back upload)",
        "Utility Work Order / Project Details",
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
      supportingLabel: "Venue / Street Clearance Letter (Optional)",
      checklist: [
        "Organizer Valid ID (Front & Back upload)",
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
      supportingLabel: "Proof of Ownership / Authorization Letter",
      checklist: [
        "Requestor / Driver Valid ID (Front & Back upload)",
        "List of Materials / Items & Plate Number",
        "Exact ₱100.00 Cash for OTC Window 1",
        "Scheduled Hauling Route & Hours",
      ],
    },
  ];

  const DEFAULT_REQUESTS = [
    {
      ref: "REQ-2026-0842",
      docId: "clearance",
      title: "Request for Barangay Clearance",
      copies: 1,
      fee: 50,
      status: "ready",
      badge: "● READY FOR PICKUP AT WINDOW 1",
      submittedLabel: "Dec 24, 2026",
      targetLabel: "Today, Dec 27, 2026",
      cancelReason: "",
      cancelledAt: null,
      steps: [
        { label: "Submitted", date: "Dec 24", state: "done" },
        { label: "Verified", date: "Dec 25", state: "done" },
        { label: "Signed by Captain", date: "Dec 26", state: "done" },
        { label: "Ready for Pickup", date: "Today", state: "current" },
        { label: "Released", date: "Pending", state: "pending" },
      ],
    },
    {
      ref: "REQ-2026-0910",
      docId: "residency",
      title: "Certificate of Residency",
      copies: 1,
      fee: 50,
      status: "process",
      badge: "● REVIEWING REQUIREMENTS",
      submittedLabel: "Dec 28, 2026",
      targetLabel: "Dec 30, 2026",
      cancelReason: "",
      cancelledAt: null,
      steps: [
        { label: "Submitted", date: "Dec 28", state: "done" },
        { label: "Verified", date: "In Review", state: "current" },
        { label: "Signed by Captain", date: "Pending", state: "pending" },
        { label: "Ready for Pickup", date: "Pending", state: "pending" },
        { label: "Released", date: "Pending", state: "pending" },
      ],
    },
    { ref: "REQ-2025-1104", docId: "clearance", title: "Request for Barangay Clearance", copies: 1, fee: 50, status: "released", submittedLabel: "Nov 12, 2025", targetLabel: "Nov 12, 2025", cancelReason: "", cancelledAt: null },
    { ref: "REQ-2025-0819", docId: "residency", title: "Certificate of Residency", copies: 1, fee: 50, status: "released", submittedLabel: "Aug 20, 2025", targetLabel: "Aug 20, 2025", cancelReason: "", cancelledAt: null },
    { ref: "REQ-2025-0502", docId: "jobseeker", title: "First-Time Jobseeker Cert", copies: 1, fee: 0, status: "released", submittedLabel: "May 02, 2025", targetLabel: "May 02, 2025", cancelReason: "", cancelledAt: null },
    { ref: "REQ-2025-0311", docId: "indigency", title: "Certificate of Indigency", copies: 1, fee: 0, status: "released", submittedLabel: "Mar 11, 2025", targetLabel: "Mar 11, 2025", cancelReason: "", cancelledAt: null },
  ];

  let activeTab = "catalog";
  let currentUser = null;
  let requests = [];
  let selectedActiveRef = null;
  let pendingCancelRef = null;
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
    const num = Number(fee || 0);
    return num === 0 ? "FREE (₱0.00)" : `₱${num.toFixed(2)}`;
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

  function getAuthToken() {
    if (window.kbAuth?.getToken) return window.kbAuth.getToken();
    try {
      return localStorage.getItem("kb_access_token") || localStorage.getItem("access_token") || null;
    } catch (_) {
      return null;
    }
  }

  function getApiBase() {
    return window.kbAuth?.API_BASE || "http://127.0.0.1:8000";
  }

  function mapBackendStatusToUi(status) {
    if (status === "ready_for_pickup") return "ready";
    if (status === "released") return "released";
    if (status === "cancelled") return "cancelled";
    return "process";
  }

  function buildStepsFromApi(row) {
    const s = row.status;
    const subDate = row.submitted_at
      ? new Date(row.submitted_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })
      : "Today";
    const verDate = row.verified_at
      ? new Date(row.verified_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })
      : s === "verified" ? "In Review" : "Pending";
    const sigDate = row.signed_at
      ? new Date(row.signed_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })
      : s === "signed" ? "Signing" : "Pending";
    const rdyDate = row.ready_at
      ? new Date(row.ready_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })
      : s === "ready_for_pickup" ? "Ready" : "Pending";
    const relDate = row.released_at
      ? new Date(row.released_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })
      : s === "released" ? "Done" : "Pending";

    const rank = {
      submitted: 0,
      verified: 1,
      signed: 2,
      ready_for_pickup: 3,
      released: 4,
    };
    const cur = rank[s] ?? 0;

    const defs = [
      { label: "Submitted", date: subDate, idx: 0 },
      { label: "Verified", date: verDate, idx: 1 },
      { label: "Signed by Captain", date: sigDate, idx: 2 },
      { label: "Ready for Pickup", date: rdyDate, idx: 3 },
      { label: "Released", date: relDate, idx: 4 },
    ];

    return defs.map((d) => ({
      label: d.label,
      date: d.date,
      state: d.idx < cur ? "done" : d.idx === cur ? (s === "released" ? "done" : "current") : "pending",
    }));
  }

  function mapApiRowToUi(row) {
    const uiStatus = mapBackendStatusToUi(row.status);
    const catalogMatch = CATALOG.find((c) => c.id === row.document_type);
    const submittedLabel = row.submitted_at
      ? new Date(row.submitted_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
      : "Today";
    const targetLabel = row.target_release_date
      ? new Date(`${row.target_release_date}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
      : submittedLabel;

    let badge = "● SUBMITTED · REVIEWING";
    if (row.status === "verified") badge = "● VERIFIED · FOR SIGNATURE";
    else if (row.status === "signed") badge = "● SIGNED BY CAPTAIN";
    else if (row.status === "ready_for_pickup") badge = "● READY FOR PICKUP AT WINDOW 1";
    else if (row.status === "released") badge = "● RELEASED";
    else if (row.status === "cancelled") badge = "● CANCELLED";

    return {
      ref: row.reference_code,
      docId: row.document_type,
      title: row.title || catalogMatch?.title || row.document_type,
      copies: Number(row.copies || 1),
      fee: Number(row.total_fee ?? 0),
      status: uiStatus,
      backendStatus: row.status,
      badge,
      submittedLabel,
      targetLabel,
      cancelReason: row.cancel_reason || "",
      cancelledAt: row.cancelled_at || null,
      steps: buildStepsFromApi(row),
    };
  }

  async function fetchMyDocumentRequestsFromApi() {
    const token = getAuthToken();
    if (!token) return null;
    try {
      const res = await fetch(`${getApiBase()}/api/document-requests/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (_) {
      return null;
    }
  }

  async function submitDocumentRequestToApi(item, data) {
    const token = getAuthToken();
    if (!token) return null;

    const formData = new FormData();
    formData.append("document_type", item.id);
    formData.append("copies", String(data.copies));
    formData.append("full_name", data.fullName);
    formData.append("mobile_number", data.mobile);
    formData.append("address", data.address);
    formData.append("purpose", data.purpose);
    formData.append("sms_alert", String(Boolean(data.smsAlert)));

    const idFront = $("docs-id-front-input")?.files?.[0];
    const idBack = $("docs-id-back-input")?.files?.[0];
    const idPhoto = $("docs-photo-input")?.files?.[0];
    const supporting = $("docs-supporting-input")?.files?.[0];

    if (idFront) formData.append("id_front", idFront);
    if (idBack) formData.append("id_back", idBack);
    if (idPhoto) formData.append("id_photo", idPhoto);
    if (supporting) formData.append("supporting_doc", supporting);

    const res = await fetch(`${getApiBase()}/api/document-requests/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || "Failed to submit document request.");
    }
    return res.json();
  }

  async function cancelDocumentRequestOnApi(ref, reason) {
    const token = getAuthToken();
    if (!token) return null;

    const res = await fetch(`${getApiBase()}/api/document-requests/${encodeURIComponent(ref)}/cancel`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ reason }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || "Failed to cancel request.");
    }
    return res.json();
  }

  function loadRequests() {
    try {
      const saved = JSON.parse(localStorage.getItem(REQUESTS_KEY) || "null");
      requests = Array.isArray(saved) && saved.length ? saved : DEFAULT_REQUESTS.slice();
    } catch (_) {
      requests = DEFAULT_REQUESTS.slice();
    }
    const activeList = getActiveRequests();
    selectedActiveRef = activeList[0]?.ref || null;
  }

  function saveRequests() {
    try {
      localStorage.setItem(REQUESTS_KEY, JSON.stringify(requests));
    } catch (_) {}
  }

  function getActiveRequests() {
    return requests.filter((r) => r.status === "ready" || r.status === "process");
  }

  function openCancelModal(req) {
    if (!req) return;
    pendingCancelRef = req.ref;
    if ($("docs-cancel-target-text")) {
      $("docs-cancel-target-text").innerHTML = `Request: <strong>${escapeHtml(req.ref)}</strong> · ${escapeHtml(req.title)}`;
    }
    if ($("docs-cancel-reason-select")) $("docs-cancel-reason-select").value = "";
    if ($("docs-cancel-reason-text")) {
      $("docs-cancel-reason-text").value = "";
      $("docs-cancel-reason-text").required = false;
    }
    if ($("docs-cancel-other-wrap")) $("docs-cancel-other-wrap").hidden = true;
    if ($("docs-cancel-modal-backdrop")) $("docs-cancel-modal-backdrop").hidden = false;
  }

  function closeCancelModal() {
    pendingCancelRef = null;
    if ($("docs-cancel-modal-backdrop")) $("docs-cancel-modal-backdrop").hidden = true;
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

  function buildQrSvgMarkup(seedText) {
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

    return `<svg class="docs-qr-svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="QR Code for ${escapeHtml(seedText)}">${rects.join("")}</svg>`;
  }

  function renderClaimQr(seedText) {
    const box = $("docs-qr-box");
    if (!box) return;
    box.innerHTML = buildQrSvgMarkup(seedText);
  }

  function downloadQrPassPng(req) {
    if (!req) return;
    const svgMarkup = buildQrSvgMarkup(`${req.ref}|${req.docId}|${req.copies}`);
    const svgBlob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const svgUrl = URL.createObjectURL(svgBlob);
    const img = new Image();

    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 480;
      canvas.height = 600;
      const ctx = canvas.getContext("2d");

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 4;
      ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

      ctx.fillStyle = "#07223a";
      ctx.fillRect(18, 18, canvas.width - 36, 92);

      ctx.fillStyle = "#ffffff";
      ctx.font = "700 26px Inter, Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("KaBarangay Claim Pass", canvas.width / 2, 62);
      ctx.font = "500 15px Inter, Segoe UI, sans-serif";
      ctx.fillStyle = "#cbd5e1";
      ctx.fillText("OTC Window 1 · Cash Only", canvas.width / 2, 90);

      ctx.fillStyle = "#0f172a";
      ctx.font = "700 28px Inter, Segoe UI, sans-serif";
      ctx.fillText(req.ref, canvas.width / 2, 162);

      ctx.fillStyle = "#475569";
      ctx.font = "600 18px Inter, Segoe UI, sans-serif";
      ctx.fillText(req.title, canvas.width / 2, 196);

      ctx.drawImage(img, 115, 224, 250, 250);

      ctx.fillStyle = "#0f766e";
      ctx.font = "700 20px Inter, Segoe UI, sans-serif";
      ctx.fillText(
        req.fee === 0 ? "Fee: FREE (₱0.00)" : `Fee: ₱${Number(req.fee).toFixed(2)} OTC Cash`,
        canvas.width / 2,
        522
      );

      ctx.fillStyle = "#64748b";
      ctx.font = "500 14px Inter, Segoe UI, sans-serif";
      ctx.fillText("Present QR & Request ID at Window 1", canvas.width / 2, 554);

      URL.revokeObjectURL(svgUrl);

      const link = document.createElement("a");
      link.download = `${req.ref}-claim-pass.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
      showToast(`Downloaded ${req.ref}-claim-pass.png`);
    };

    img.src = svgUrl;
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

  function applyHeaderUser(user) {
    currentUser = user || null;
    const fullName =
      (user && window.kbAuth?.formatFullName && window.kbAuth.formatFullName(user)) ||
      [user?.first_name, user?.middle_name, user?.last_name].filter(Boolean).join(" ") ||
      "Resident";

    if ($("docs-user-name")) $("docs-user-name").textContent = `${fullName}!`;

    const avatarImg = $("docs-user-avatar-img");
    const avatarInitials = $("docs-user-avatar-initials");
    const parts = fullName.trim().split(/\s+/);
    const initials = ((parts[0]?.[0] || "") + (parts[1]?.[0] || parts[0]?.[1] || "")).toUpperCase() || "KB";
    if (avatarInitials) avatarInitials.textContent = initials;

    if (avatarImg && user?.avatar_url) {
      const avatarSrc = user.avatar_url.startsWith("http")
        ? user.avatar_url
        : `${getApiBase()}${user.avatar_url.startsWith("/") ? "" : "/"}${user.avatar_url}`;
      avatarImg.src = avatarSrc;
      avatarImg.hidden = false;
      if (avatarInitials) avatarInitials.hidden = true;
      avatarImg.onerror = () => {
        avatarImg.hidden = true;
        if (avatarInitials) avatarInitials.hidden = false;
      };
    } else if (avatarImg) {
      avatarImg.hidden = true;
      if (avatarInitials) avatarInitials.hidden = false;
    }

    const purok = user?.street_purok || user?.purok || "";
    const status = user?.is_verified || user?.status === "active" ? "Verified" : "Pending Verification";
    const metaText = [purok, status].filter(Boolean).join(" · ");
    if ($("docs-user-meta")) $("docs-user-meta").textContent = `(${metaText})`;

    applyBarangayLogo(user);
  }

  async function hydrateAuthUser() {
    let user = window.kbAuth?.getUser ? window.kbAuth.getUser() : null;
    if (window.kbAuth?.restoreSession) {
      try {
        const session = await window.kbAuth.restoreSession();
        if (session?.user) user = session.user;
      } catch (_) {}
    }

    const token = getAuthToken();
    if (token && !user) {
      try {
        const res = await fetch(`${getApiBase()}/api/users/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) user = await res.json();
      } catch (_) {}
    }

    applyHeaderUser(user);
  }

  function getDefaultResidentProfile() {
    const user = currentUser || (window.kbAuth?.getUser ? window.kbAuth.getUser() : null);
    const fullName =
      (user && window.kbAuth?.formatFullName && window.kbAuth.formatFullName(user)) ||
      [user?.first_name, user?.middle_name, user?.last_name].filter(Boolean).join(" ") ||
      "Resident";
    const address =
      [user?.street_purok, user?.barangay_name || "Barangay San Jose", user?.city_name || user?.city_municipality || "San Pablo City, Laguna"]
        .filter(Boolean)
        .join(", ");
    const mobile = user?.mobile_number || user?.contact_number || "";
    return {
      fullName,
      address,
      mobile,
      barangay: user?.barangay_name || "Barangay San Jose",
      user,
    };
  }

  function renderKpisAndActive() {
    const readyList = requests.filter((r) => r.status === "ready");
    const processList = requests.filter((r) => r.status === "process");
    const releasedList = requests.filter((r) => r.status === "released");
    const activeList = getActiveRequests();

    if ($("docs-kpi-ready")) $("docs-kpi-ready").textContent = `${readyList.length} Ready for Pickup`;
    if ($("docs-kpi-process")) $("docs-kpi-process").textContent = `${processList.length} In Process`;
    if ($("docs-kpi-released")) $("docs-kpi-released").textContent = `${releasedList.length} Completed / Released`;
    if ($("docs-history-count")) $("docs-history-count").textContent = String(requests.length);

    const activeCard = $("docs-active-card");
    const switcher = $("docs-active-switcher");
    if (!activeCard) return;

    if (!activeList.length) {
      activeCard.hidden = true;
      renderRequirementsCard([]);
      return;
    }

    activeCard.hidden = false;
    const currentIndex = Math.max(
      0,
      activeList.findIndex((r) => r.ref === selectedActiveRef)
    );
    const currentReq = activeList[currentIndex] || activeList[0];
    selectedActiveRef = currentReq.ref;

    if ($("docs-active-title")) {
      $("docs-active-title").textContent =
        currentReq.copies > 1
          ? `Active Request: ${currentReq.title} (x${currentReq.copies})`
          : `Active Request: ${currentReq.title}`;
    }
    if ($("docs-active-ref")) {
      $("docs-active-ref").innerHTML =
        `Ref: <strong>${escapeHtml(currentReq.ref)}</strong> · Submitted: ${escapeHtml(currentReq.submittedLabel)} · Target Release: ${escapeHtml(currentReq.targetLabel)}`;
    }
    if ($("docs-active-badge")) {
      $("docs-active-badge").textContent =
        currentReq.badge || (currentReq.status === "ready" ? "● READY FOR PICKUP AT WINDOW 1" : "● IN PROCESS");
    }
    if ($("docs-claim-ref")) $("docs-claim-ref").textContent = currentReq.ref;
    if ($("docs-claim-fee")) {
      $("docs-claim-fee").textContent =
        currentReq.fee === 0 ? "Window 1 · Fee: FREE (₱0.00)" : `Window 1 · Fee: ₱${Number(currentReq.fee).toFixed(2)} OTC Cash`;
    }
    renderClaimQr(`${currentReq.ref}|${currentReq.docId}|${currentReq.copies}`);

    const stepper = $("docs-stepper");
    if (stepper && Array.isArray(currentReq.steps)) {
      stepper.innerHTML = currentReq.steps
        .map((step) => {
          const cls = step.state === "done" ? "is-done" : step.state === "current" ? "is-current" : "";
          const dot = step.state === "done" ? "✓" : "";
          return `
            <li class="${cls}">
              <span class="docs-step-dot" aria-hidden="true">${dot}</span>
              <strong>${escapeHtml(step.label)}</strong>
              <small>${escapeHtml(step.date)}</small>
            </li>
          `;
        })
        .join("");
    }

    if (switcher) {
      if (activeList.length > 1) {
        const dotsHtml = activeList
          .map(
            (r, idx) => `
              <button
                type="button"
                class="docs-pager-dot ${r.ref === currentReq.ref ? "is-selected" : ""}"
                data-select-ref="${escapeHtml(r.ref)}"
                aria-label="View request ${idx + 1} of ${activeList.length}: ${escapeHtml(r.ref)}"
                title="${escapeHtml(r.ref)} · ${escapeHtml(r.title)}"
              ></button>
            `
          )
          .join("");

        switcher.hidden = false;
        switcher.innerHTML = `
          <button type="button" class="docs-pager-arrow" id="docs-pager-prev" aria-label="Previous active request">&lsaquo;</button>
          <div class="docs-pager-dots">${dotsHtml}</div>
          <button type="button" class="docs-pager-arrow" id="docs-pager-next" aria-label="Next active request">&rsaquo;</button>
        `;

        $("docs-pager-prev")?.addEventListener("click", () => {
          const prevIdx = (currentIndex - 1 + activeList.length) % activeList.length;
          selectedActiveRef = activeList[prevIdx].ref;
          renderKpisAndActive();
        });

        $("docs-pager-next")?.addEventListener("click", () => {
          const nextIdx = (currentIndex + 1) % activeList.length;
          selectedActiveRef = activeList[nextIdx].ref;
          renderKpisAndActive();
        });

        switcher.querySelectorAll("[data-select-ref]").forEach((btn) => {
          btn.addEventListener("click", () => {
            selectedActiveRef = btn.dataset.selectRef;
            renderKpisAndActive();
          });
        });
      } else {
        switcher.hidden = true;
        switcher.innerHTML = "";
      }
    }

    renderRequirementsCard(activeList);
  }

  function renderRequirementsCard(activeList) {
    const card = $("docs-requirements-card");
    const container = $("docs-requirements-groups");
    if (!card || !container) return;

    if (!activeList.length) {
      card.hidden = true;
      container.innerHTML = "";
      return;
    }

    card.hidden = false;

    const isMultiple = activeList.length > 1;
    const totalFee = activeList.reduce((sum, req) => sum + Number(req.fee || 0), 0);
    const totalText = totalFee === 0 ? "FREE (₱0.00)" : `₱${totalFee.toFixed(2)}`;

    const headingEl = card.querySelector("h2");
    if (headingEl) {
      let headWrap = headingEl.parentElement;
      if (!headWrap || !headWrap.classList.contains("docs-rail-head")) {
        headWrap = document.createElement("div");
        headWrap.className = "docs-rail-head";
        headingEl.parentNode.insertBefore(headWrap, headingEl);
        headWrap.appendChild(headingEl);
      }

      let seeAllBtn = headWrap.querySelector(".docs-see-all-btn");
      if (isMultiple) {
        if (!seeAllBtn) {
          seeAllBtn = document.createElement("button");
          seeAllBtn.type = "button";
          seeAllBtn.className = "docs-see-all-btn";
          seeAllBtn.textContent = "See All";
          headWrap.appendChild(seeAllBtn);
        }
        seeAllBtn.hidden = false;
        seeAllBtn.onclick = () => openBundleRequirementsModal(activeList);
      } else if (seeAllBtn) {
        seeAllBtn.hidden = true;
      }
    }

    container.innerHTML = `
      <ul class="docs-req-simple-list">
        <li><span class="docs-check-mark">✓</span><span>1 Valid Government ID</span></li>
        <li><span class="docs-check-mark">✓</span><span>QR pass or Request ID (Photo or Print)</span></li>
      </ul>
      <div class="docs-req-total-row">
        <span>Total:</span>
        <span class="docs-req-total-amount">${escapeHtml(totalText)}</span>
      </div>
    `;
  }

  function openBundleRequirementsModal(activeList) {
    const backdrop = $("docs-status-modal-backdrop");
    const titleEl = $("docs-status-modal-title");
    const bodyEl = $("docs-status-modal-body");
    if (!backdrop || !bodyEl) return;

    const totalFee = activeList.reduce((sum, req) => sum + Number(req.fee || 0), 0);
    const totalText = totalFee === 0 ? "FREE (₱0.00)" : `₱${totalFee.toFixed(2)} OTC Cash`;
    const bundleRef = `TXN-2026-B${String(activeList.length).padStart(2, "0")}-${activeList
      .map((r) => r.ref.slice(-2))
      .join("")}`;

    if (titleEl) titleEl.textContent = `Requirements Check & Window 1 (${activeList.length} Requests)`;

    const listRows = activeList
      .map(
        (r) => `
          <div class="docs-bundle-item">
            <div>
              <strong>${escapeHtml(r.ref)} · ${escapeHtml(r.title)}</strong>
              <small>${escapeHtml(r.submittedLabel)}</small>
            </div>
            <span class="docs-bundle-fee">${escapeHtml(r.fee === 0 ? "FREE" : `₱${Number(r.fee).toFixed(2)}`)}</span>
          </div>
        `
      )
      .join("");

    bodyEl.innerHTML = `
      <div class="docs-bundle-section">
        <h4>Requirements Check & Window 1</h4>
        <ul class="docs-req-simple-list">
          <li><span class="docs-check-mark">✓</span><span>1 Valid Government ID</span></li>
          <li><span class="docs-check-mark">✓</span><span>QR pass or Request ID (Photo or Print)</span></li>
        </ul>
      </div>

      <div class="docs-bundle-section">
        <h4>List of Requests (${activeList.length})</h4>
        <div class="docs-bundle-list">${listRows}</div>
        <div class="docs-req-total-row">
          <span>Total:</span>
          <span class="docs-req-total-amount">${escapeHtml(totalText)}</span>
        </div>
      </div>

      <div class="docs-bundle-qr-card">
        <div class="docs-bundle-qr-box">${buildQrSvgMarkup(`${bundleRef}|${activeList.map((r) => r.ref).join(",")}`)}</div>
        <div class="docs-bundle-qr-info">
          <p class="docs-bundle-qr-label">Combined Window 1 Claim Pass</p>
          <p class="docs-bundle-tx-id">${escapeHtml(bundleRef)}</p>
          <p class="docs-bundle-qr-note">Isang scan o type lang sa Window 1 para sa lahat ng active requests.</p>
        </div>
      </div>
    `;

    backdrop.hidden = false;
  }

  function openStatusModal(filterKey) {
    const backdrop = $("docs-status-modal-backdrop");
    const titleEl = $("docs-status-modal-title");
    const bodyEl = $("docs-status-modal-body");
    if (!backdrop || !bodyEl) return;

    const map = {
      ready: { label: "Ready for Pickup", items: requests.filter((r) => r.status === "ready") },
      process: { label: "In Process", items: requests.filter((r) => r.status === "process") },
      released: { label: "Completed / Released", items: requests.filter((r) => r.status === "released") },
    };

    const selected = map[filterKey] || map.ready;
    if (titleEl) titleEl.textContent = `${selected.label} (${selected.items.length})`;

    if (!selected.items.length) {
      bodyEl.innerHTML = `<p class="docs-history-sub">No requests under ${escapeHtml(selected.label)}.</p>`;
    } else {
      bodyEl.innerHTML = selected.items
        .map(
          (r) => `
            <div class="docs-status-row">
              <div>
                <strong>${escapeHtml(r.ref)} · ${escapeHtml(r.title)}</strong>
                <small>${escapeHtml(r.submittedLabel)} · ${escapeHtml(formatFee(r.fee))}</small>
              </div>
              <div class="docs-status-row-actions">
                ${r.status !== "released" && r.status !== "cancelled" ? `<button type="button" class="docs-secondary-btn" data-track-ref="${escapeHtml(r.ref)}">Track</button>` : ""}
                <button type="button" class="docs-primary-btn" data-qr-ref="${escapeHtml(r.ref)}">QR PNG</button>
              </div>
            </div>
          `
        )
        .join("");

      bodyEl.querySelectorAll("[data-track-ref]").forEach((btn) => {
        btn.addEventListener("click", () => {
          selectedActiveRef = btn.dataset.trackRef;
          renderKpisAndActive();
          backdrop.hidden = true;
        });
      });

      bodyEl.querySelectorAll("[data-qr-ref]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const found = requests.find((item) => item.ref === btn.dataset.qrRef);
          if (found) downloadQrPassPng(found);
        });
      });
    }

    backdrop.hidden = false;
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
    const past = requests.filter((r) => r.status === "released" || r.status === "cancelled");

    if (railList) {
      railList.innerHTML = past
        .slice(0, 4)
        .map(
          (row) => `
            <div class="docs-history-row">
              <div>
                <p class="docs-history-title ${row.status === "cancelled" ? "docs-badge-cancelled" : ""}">
                  ● ${escapeHtml(row.ref)} · ${escapeHtml(row.title)}
                </p>
                <p class="docs-history-sub">
                  ${row.status === "cancelled" ? "Cancelled" : `Completed ${escapeHtml(row.submittedLabel)}`}
                  ${row.status === "cancelled" && row.cancelReason ? ` · ${escapeHtml(row.cancelReason)}` : ""}
                </p>
              </div>
              <span class="docs-history-fee">${row.status === "cancelled" ? "—" : `₱${Number(row.fee).toFixed(2)}`}</span>
            </div>
          `
        )
        .join("");
    }

    if (tbody) {
      tbody.innerHTML = requests
        .map((row) => {
          const statusLabel =
            row.status === "released"
              ? "Completed"
              : row.status === "cancelled"
              ? "Cancelled"
              : row.status === "ready"
              ? "Ready for Pickup"
              : "In Process";

          return `
            <tr>
              <td>${escapeHtml(row.ref)}</td>
              <td>
                <strong>${escapeHtml(row.title)}</strong>
                ${row.status === "cancelled" && row.cancelReason ? `<span class="docs-history-reason">Reason: ${escapeHtml(row.cancelReason)}</span>` : ""}
              </td>
              <td>${escapeHtml(row.submittedLabel)}</td>
              <td class="${row.status === "cancelled" ? "docs-badge-cancelled" : ""}">${escapeHtml(statusLabel)}</td>
              <td>${row.status === "cancelled" ? "—" : `₱${Number(row.fee).toFixed(2)}`}</td>
            </tr>
          `;
        })
        .join("");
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
      ctcName: composedCtcName || ($("docs-fullname-input")?.value || "RESIDENT").toUpperCase(),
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
      residencyStatus: ($("docs-residency-status")?.value || "Homeowner").trim(),
      residencyLandlord: ($("docs-residency-landlord")?.value || "").trim(),
      beneficiary: ($("docs-beneficiary-input")?.value || "").trim(),
      beneficiaryRel: ($("docs-beneficiary-rel")?.value || "").trim(),
      indigencyAgency: ($("docs-indigency-agency")?.value || "").trim(),
      notes: ($("docs-notes-input")?.value || "").trim(),
      edu: ($("docs-edu-input")?.value || "College Graduate").trim(),
      school: ($("docs-school-input")?.value || "").trim(),
      jobseekerYear: ($("docs-jobseeker-year")?.value || "").trim(),
      permitKind: ($("docs-permit-kind")?.value || "New Application").trim(),
      permitName: ($("docs-permit-name")?.value || "").trim(),
      permitSub: ($("docs-permit-sub")?.value || "").trim(),
      permitDetails: ($("docs-permit-details")?.value || "").trim(),
      idFrontName: $("docs-id-front-input")?.files?.[0]?.name || "",
      idBackName: $("docs-id-back-input")?.files?.[0]?.name || "",
      photoName: $("docs-photo-input")?.files?.[0]?.name || "",
      supportingName: $("docs-supporting-input")?.files?.[0]?.name || "",
      smsAlert: Boolean($("docs-sms-alert")?.checked),
    };
  }

  function applyDraftOrDefaults(itemId) {
    const defaults = getDefaultResidentProfile();
    const user = defaults.user || {};
    const draft = getAllDrafts()[itemId] || {};
    const nameParts = defaults.fullName.split(/\s+/);

    const firstVal = user.first_name || nameParts[0] || "";
    const middleVal = user.middle_name || "";
    const lastVal = user.last_name || nameParts.slice(1).join(" ") || "";

    if ($("docs-first-input")) $("docs-first-input").value = draft.first || firstVal;
    if ($("docs-middle-input")) $("docs-middle-input").value = draft.middle || middleVal;
    if ($("docs-last-input")) $("docs-last-input").value = draft.last || lastVal;
    if ($("docs-suffix-input")) $("docs-suffix-input").value = draft.suffix || user.suffix || "None";
    if ($("docs-dob-input")) $("docs-dob-input").value = draft.dob || user.birth_date || user.date_of_birth || "";
    if ($("docs-gender-input")) $("docs-gender-input").value = draft.gender || user.sex || "Male";
    if ($("docs-blood-input")) $("docs-blood-input").value = draft.blood || user.blood_type || "O+";
    if ($("docs-civil-input")) $("docs-civil-input").value = draft.civil || user.civil_status || "Single";
    if ($("docs-emer-name-input")) $("docs-emer-name-input").value = draft.emerName || user.emergency_contact_name || "";
    if ($("docs-emer-phone-input")) $("docs-emer-phone-input").value = draft.emerPhone || user.emergency_contact_phone || user.emergency_contact_number || "";

    if ($("docs-ctc-surname")) $("docs-ctc-surname").value = draft.ctcSurname || lastVal;
    if ($("docs-ctc-first")) $("docs-ctc-first").value = draft.ctcFirst || firstVal;
    if ($("docs-ctc-middle")) $("docs-ctc-middle").value = draft.ctcMiddle || middleVal;
    if ($("docs-ctc-tin")) $("docs-ctc-tin").value = draft.ctcTin || user.tin_number || "";
    if ($("docs-ctc-sex")) $("docs-ctc-sex").value = draft.ctcSex || user.sex || "Male";
    if ($("docs-ctc-citizenship")) $("docs-ctc-citizenship").value = draft.ctcCitizenship || user.citizenship || "Filipino";
    if ($("docs-ctc-pob")) $("docs-ctc-pob").value = draft.ctcPob || user.birth_place || user.place_of_birth || "San Pablo City, Laguna";
    if ($("docs-ctc-dob")) $("docs-ctc-dob").value = draft.ctcDob || user.birth_date || user.date_of_birth || "";
    if ($("docs-ctc-civil")) $("docs-ctc-civil").value = draft.ctcCivil || user.civil_status || "Single";
    if ($("docs-ctc-height")) $("docs-ctc-height").value = draft.ctcHeight || "170 cm";
    if ($("docs-ctc-weight")) $("docs-ctc-weight").value = draft.ctcWeight || "65 kg";
    if ($("docs-ctc-occupation")) $("docs-ctc-occupation").value = draft.ctcOccupation || user.occupation || "";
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
    if ($("docs-residency-status")) $("docs-residency-status").value = draft.residencyStatus || "Homeowner";
    if ($("docs-residency-landlord")) $("docs-residency-landlord").value = draft.residencyLandlord || "";
    if ($("docs-beneficiary-input")) $("docs-beneficiary-input").value = draft.beneficiary || "";
    if ($("docs-beneficiary-rel")) $("docs-beneficiary-rel").value = draft.beneficiaryRel || "";
    if ($("docs-indigency-agency")) $("docs-indigency-agency").value = draft.indigencyAgency || "";
    if ($("docs-notes-input")) $("docs-notes-input").value = draft.notes || "";
    if ($("docs-edu-input")) $("docs-edu-input").value = draft.edu || "College Graduate";
    if ($("docs-school-input")) $("docs-school-input").value = draft.school || "";
    if ($("docs-jobseeker-year")) $("docs-jobseeker-year").value = draft.jobseekerYear || "";
    if ($("docs-permit-kind")) $("docs-permit-kind").value = draft.permitKind || "New Application";
    if ($("docs-permit-name")) $("docs-permit-name").value = draft.permitName || "";
    if ($("docs-permit-sub")) $("docs-permit-sub").value = draft.permitSub || "";
    if ($("docs-permit-details")) $("docs-permit-details").value = draft.permitDetails || "";
    if ($("docs-sms-alert")) $("docs-sms-alert").checked = draft.smsAlert !== false;
    if ($("docs-certify-check")) $("docs-certify-check").checked = false;

    if ($("docs-id-front-name")) $("docs-id-front-name").textContent = "No file chosen";
    if ($("docs-id-back-name")) $("docs-id-back-name").textContent = "No file chosen";
    if ($("docs-photo-name")) $("docs-photo-name").textContent = "White background required for Barangay ID";
    if ($("docs-supporting-name")) $("docs-supporting-name").textContent = "No file chosen";
    if ($("docs-id-front-input")) $("docs-id-front-input").value = "";
    if ($("docs-id-back-input")) $("docs-id-back-input").value = "";
    if ($("docs-photo-input")) $("docs-photo-input").value = "";
    if ($("docs-supporting-input")) $("docs-supporting-input").value = "";
  }

  function buildPreviewMarkup(item, data) {
    const name = escapeHtml((data.fullName || "RESIDENT NAME").toUpperCase());
    const addr = escapeHtml(data.address || "Purok, Barangay, San Pablo City, Laguna");
    const purpose = escapeHtml((data.purpose || "LEGAL / GENERAL PURPOSES").toUpperCase());
    const today = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

    if (item.id === "indigency") {
      const beneficiary = escapeHtml((data.beneficiary || data.fullName || "RESIDENT NAME").toUpperCase());
      const rel = data.beneficiaryRel ? ` (${escapeHtml(data.beneficiaryRel)})` : "";
      const agency = data.indigencyAgency ? `<p>Target Agency / Institution: <strong>${escapeHtml(data.indigencyAgency)}</strong></p>` : "";
      const notes = data.notes ? `<p>Additional Details: ${escapeHtml(data.notes)}</p>` : "";
      return `
        <p class="docs-paper-salutation">TO WHOM IT MAY CONCERN:</p>
        <p>This is to certify that <strong>${beneficiary}</strong>${rel}, of legal age, Filipino citizen, is a bona fide resident of <strong>${addr}</strong>, whose family belongs to the low-income / indigent sector of this barangay.</p>
        <p>This certification is issued upon request for <strong>${purpose}</strong> purposes and is exempted from barangay fees.</p>
        ${agency}
        ${notes}
        <p>Draft generated on ${today}. Valid copy issued only at Window 1.</p>
      `;
    }

    if (item.id === "residency") {
      const landlord = data.residencyLandlord ? ` · Landlord / Head: ${escapeHtml(data.residencyLandlord)}` : "";
      return `
        <p class="docs-paper-salutation">TO WHOM IT MAY CONCERN:</p>
        <p>This is to certify that <strong>${name}</strong>, of legal age, Filipino citizen, is a bona fide resident of <strong>${addr}</strong> (${escapeHtml(data.residencyStatus)}${landlord}), having resided in this barangay for <strong>${escapeHtml(data.years)} year(s)</strong> and <strong>${escapeHtml(data.months)} month(s)</strong>.</p>
        <p>This certification is issued upon the request of the above-named person for <strong>${purpose}</strong>.</p>
        <p>Draft generated on ${today}. Official copy requires signature and dry seal at Window 1.</p>
      `;
    }

    if (item.id === "jobseeker") {
      const school = escapeHtml(data.school || "School / Institution");
      const yr = data.jobseekerYear ? `, ${escapeHtml(data.jobseekerYear)}` : "";
      return `
        <p class="docs-paper-salutation">TO WHOM IT MAY CONCERN:</p>
        <p>This is to certify that <strong>${name}</strong>, Filipino citizen, residing at <strong>${addr}</strong>, is a first-time jobseeker and qualifies for the benefits provided under <strong>Republic Act No. 11261</strong>.</p>
        <p>Educational Attainment: <strong>${escapeHtml(data.edu)}</strong> (${school}${yr}).</p>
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

    if ($("docs-upload-id-photo")) $("docs-upload-id-photo").hidden = !item.isIdCard;
    if ($("docs-photo-input")) $("docs-photo-input").required = item.isIdCard;

    const hasSupporting = Boolean(item.supportingLabel);
    if ($("docs-upload-supporting")) $("docs-upload-supporting").hidden = !hasSupporting;
    if ($("docs-supporting-label")) $("docs-supporting-label").textContent = item.supportingLabel || "Supporting Document";
    if ($("docs-supporting-input")) $("docs-supporting-input").required = hasSupporting && item.id !== "event-permit";

    if ($("docs-id-front-name")) $("docs-id-front-name").textContent = data.idFrontName || "No file chosen";
    if ($("docs-id-back-name")) $("docs-id-back-name").textContent = data.idBackName || "No file chosen";
    if ($("docs-photo-name")) $("docs-photo-name").textContent = data.photoName || "White background required for Barangay ID";
    if ($("docs-supporting-name")) $("docs-supporting-name").textContent = data.supportingName || "No file chosen";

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
      if ($("docs-id-prev-name")) $("docs-id-prev-name").textContent = (data.fullName || "RESIDENT NAME").toUpperCase();
      if ($("docs-id-prev-addr")) $("docs-id-prev-addr").textContent = data.address || "Purok, Barangay, San Pablo City";
      if ($("docs-id-prev-meta")) $("docs-id-prev-meta").textContent = `Blood: ${data.blood} · Civil: ${data.civil} · ${data.gender}`;
      if ($("docs-id-prev-emer")) {
        $("docs-id-prev-emer").textContent = `Emergency: ${data.emerName || "N/A"} (${data.emerPhone || "N/A"})`;
      }

      const photoInput = $("docs-photo-input");
      const prevImg = $("docs-id-prev-photo-img");
      const prevPlaceholder = $("docs-id-prev-photo-placeholder");

      if (prevImg && prevPlaceholder) {
        const file = photoInput?.files?.[0];
        if (file && file.type.startsWith("image/")) {
          const reader = new FileReader();
          reader.onload = (e) => {
            prevImg.src = e.target.result;
            prevImg.hidden = false;
            prevPlaceholder.hidden = true;
          };
          reader.readAsDataURL(file);
        } else {
          prevImg.src = "";
          prevImg.hidden = true;
          prevPlaceholder.hidden = false;
        }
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
      if ($("docs-ctc-sheet-addr")) $("docs-ctc-sheet-addr").textContent = (data.address || "SAN PABLO CITY, LAGUNA").toUpperCase();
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

    document.querySelectorAll("[data-status-filter]").forEach((btn) => {
      btn.addEventListener("click", () => openStatusModal(btn.dataset.statusFilter));
    });

    $("docs-status-modal-close")?.addEventListener("click", () => {
      const backdrop = $("docs-status-modal-backdrop");
      if (backdrop) backdrop.hidden = true;
    });

    $("docs-status-modal-backdrop")?.addEventListener("click", (e) => {
      if (e.target === $("docs-status-modal-backdrop")) {
        $("docs-status-modal-backdrop").hidden = true;
      }
    });

    $("docs-cancel-active-btn")?.addEventListener("click", () => {
      const activeList = getActiveRequests();
      const currentReq = activeList.find((r) => r.ref === selectedActiveRef) || activeList[0];
      openCancelModal(currentReq);
    });

    $("docs-cancel-modal-close")?.addEventListener("click", closeCancelModal);
    $("docs-cancel-dismiss-btn")?.addEventListener("click", closeCancelModal);
    $("docs-cancel-modal-backdrop")?.addEventListener("click", (e) => {
      if (e.target === $("docs-cancel-modal-backdrop")) closeCancelModal();
    });

    $("docs-cancel-reason-select")?.addEventListener("change", (e) => {
      const isOther = e.target.value === "Other";
      if ($("docs-cancel-other-wrap")) $("docs-cancel-other-wrap").hidden = !isOther;
      if ($("docs-cancel-reason-text")) $("docs-cancel-reason-text").required = isOther;
    });

    $("docs-cancel-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!pendingCancelRef) return;

      const selectedReason = $("docs-cancel-reason-select")?.value || "";
      const customReason = ($("docs-cancel-reason-text")?.value || "").trim();
      const finalReason = selectedReason === "Other" ? customReason : selectedReason;
      if (!finalReason) {
        showToast("Please provide a reason for cancellation.");
        return;
      }

      const confirmBtn = $("docs-cancel-confirm-btn");
      if (confirmBtn) confirmBtn.disabled = true;

      try {
        const apiRow = await cancelDocumentRequestOnApi(pendingCancelRef, finalReason);
        if (apiRow) {
          const idx = requests.findIndex((r) => r.ref === pendingCancelRef);
          if (idx !== -1) requests[idx] = mapApiRowToUi(apiRow);
        } else {
          const target = requests.find((r) => r.ref === pendingCancelRef);
          if (target) {
            target.status = "cancelled";
            target.backendStatus = "cancelled";
            target.badge = "● CANCELLED";
            target.cancelReason = finalReason;
          }
        }

        const activeList = getActiveRequests();
        selectedActiveRef = activeList[0]?.ref || null;
        saveRequests();
        renderKpisAndActive();
        renderHistory();
        closeCancelModal();
        showToast("Request cancelled. Saved in Request History.");
      } catch (err) {
        showToast(err?.message || "Failed to cancel request.");
      } finally {
        if (confirmBtn) confirmBtn.disabled = false;
      }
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

    $("docs-request-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const item = getSelectedItem();
      const data = collectFormData();
      const submitBtn = $("docs-submit-btn");

      if (submitBtn) submitBtn.disabled = true;
      try {
        const apiRow = await submitDocumentRequestToApi(item, data);
        if (apiRow) {
          const mapped = mapApiRowToUi(apiRow);
          requests.unshift(mapped);
          selectedActiveRef = mapped.ref;
          saveRequests();
          renderKpisAndActive();
          renderHistory();
          clearDraftFor(item.id);
          closeModal();
          showToast(
            mapped.fee === 0
              ? `Request ${mapped.ref} submitted for ${mapped.title} (FREE). Claim at Window 1.`
              : `Request ${mapped.ref} submitted for ${mapped.title}. Pay ₱${Number(mapped.fee).toFixed(2)} OTC at Window 1.`
          );
          return;
        }

        const unitFee = item.isCedula ? computeCedulaTotals(data).total : item.fee;
        const totalFee = unitFee * data.copies;
        const ref = `REQ-2026-${Math.floor(1000 + Math.random() * 9000)}`;
        const todayShort = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" });
        const targetLabel = getTargetDateLabel(item.workingDays);

        const newReq = {
          ref,
          docId: item.id,
          title: item.title,
          copies: data.copies,
          fee: totalFee,
          status: "process",
          badge: "● SUBMITTED · REVIEWING",
          submittedLabel: targetLabel === "Today" ? "Today" : new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
          targetLabel,
          cancelReason: "",
          cancelledAt: null,
          steps: [
            { label: "Submitted", date: todayShort, state: "done" },
            { label: "Verified", date: "Pending", state: "current" },
            { label: "Signed by Captain", date: "Pending", state: "pending" },
            { label: "Ready for Pickup", date: "Pending", state: "pending" },
            { label: "Released", date: "Pending", state: "pending" },
          ],
        };

        requests.unshift(newReq);
        selectedActiveRef = ref;
        saveRequests();
        renderKpisAndActive();
        renderHistory();
        clearDraftFor(item.id);
        closeModal();
        showToast(
          totalFee === 0
            ? `Request ${ref} submitted for ${item.title} (FREE). Claim at Window 1.`
            : `Request ${ref} submitted for ${item.title}. Pay ₱${totalFee.toFixed(2)} OTC at Window 1.`
        );
      } catch (err) {
        showToast(err?.message || "Failed to submit request.");
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });

    $("docs-download-pass-btn")?.addEventListener("click", () => {
      const activeList = getActiveRequests();
      const currentReq = activeList.find((r) => r.ref === selectedActiveRef) || activeList[0];
      downloadQrPassPng(currentReq);
    });
  }

  async function init() {
    loadRequests();
    renderCatalog();
    renderHistory();
    renderKpisAndActive();
    populateSelect(CATALOG[0].id);
    bindEvents();
    await hydrateAuthUser();

    const apiData = await fetchMyDocumentRequestsFromApi();
    if (apiData && Array.isArray(apiData.items)) {
      requests = apiData.items.map(mapApiRowToUi);
      const activeList = getActiveRequests();
      selectedActiveRef = activeList[0]?.ref || requests[0]?.ref || null;
      saveRequests();
      renderKpisAndActive();
      renderHistory();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();