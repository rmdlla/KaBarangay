(function () {
  const STORAGE_KEY = "kb_registrations_records_v1";
  const API_BASE = window.KB_API_BASE || "http://127.0.0.1:8000/api";
  const AUTO_SYNC_MS = 10000;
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

  const ICONS = {
    qr: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3z"/><path d="M20 14v7h-6"/></svg>`,
    cancel: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/></svg>`,
    delete: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>`,
    download: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></svg>`,
  };

  let activeTab = "my-registration";
  let typeFilter = "all";
  let records = [];
  let activeQrRec = null;
  let pendingConfirmFn = null;
  let toastTimer = null;
  let syncTimer = null;
  let isSyncing = false;
  let lastSyncSignature = "";

  function escapeHtml(v) {
    return String(v || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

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

  function getRecordTagNo(rec) {
    return rec?.tagNo || rec?.tag_no || rec?.pwdNo || rec?.pwd_no || rec?.oscaNo || rec?.osca_no || rec?.membershipNo || rec?.regNo || rec?.id || "";
  }

  function buildRecordsSignature(list) {
    return (list || [])
      .map((r) => `${getRecordTagNo(r)}:${String(r.status || "").toLowerCase()}:${r.claimedAt || ""}:${r.softCopyUrl || ""}`)
      .join("|");
  }

  function mapBackendPetRecord(item) {
    return {
      id: String(item.id ?? item.tag_no),
      regNo: item.tag_no,
      tagNo: item.tag_no,
      type: "pet",
      title: `Pet Registration — ${item.pet_name} (${item.species})`,
      owner: item.owner_full_name || "Resident",
      status: item.status || "submitted",
      submittedAt: item.submitted_at ? String(item.submitted_at).slice(0, 10) : "",
      claimedAt: item.claimed_at ? String(item.claimed_at).slice(0, 10) : "",
      softCopyUrl: item.soft_copy_url || "",
    };
  }

  function mapBackendSeniorRecord(item) {
    return {
      id: String(item.id ?? item.osca_no),
      regNo: item.osca_no,
      oscaNo: item.osca_no,
      membershipNo: item.osca_no,
      type: "senior",
      title: "Senior Citizen (OSCA) ID Renewal",
      owner: item.applicant_full_name || "Senior Resident",
      status: item.status || "submitted",
      submittedAt: item.submitted_at ? String(item.submitted_at).slice(0, 10) : "",
      claimedAt: item.claimed_at ? String(item.claimed_at).slice(0, 10) : "",
      softCopyUrl: item.soft_copy_url || "",
    };
  }

  function mapBackendPwdRecord(item) {
    return {
      id: String(item.id ?? item.pwd_no),
      regNo: item.pwd_no,
      pwdNo: item.pwd_no,
      type: "pwd",
      title: "PWD ID Renewal",
      owner: item.applicant_full_name || "PWD Resident",
      status: item.status || "submitted",
      submittedAt: item.submitted_at ? String(item.submitted_at).slice(0, 10) : "",
      claimedAt: item.claimed_at ? String(item.claimed_at).slice(0, 10) : "",
      softCopyUrl: item.soft_copy_url || "",
    };
  }

  function upsertRecord(incoming) {
    const code = getRecordTagNo(incoming);
    const idx = records.findIndex(
      (r) => String(r.id) === String(incoming.id) || (code && getRecordTagNo(r) === code)
    );
    if (idx >= 0) {
      records[idx] = { ...records[idx], ...incoming };
    } else {
      records.unshift(incoming);
    }
  }

  function pdfEscape(v) {
    return String(v || "")
      .replace(/[^\x20-\x7E]/g, "-")
      .replace(/\\/g, "\\\\")
      .replace(/\(/g, "\\(")
      .replace(/\)/g, "\\)");
  }

  function buildSoftCopyPdfBlob(rec, code) {
    const claimedDate = rec.claimedAt || new Date().toISOString().slice(0, 10);
    const lines = [
      "KaBarangay - Official Registration Soft Copy",
      "Status: CLAIMED / RELEASED",
      `Reference No.: ${code}`,
      `Registration: ${rec.title || rec.type || ""}`,
      `Applicant: ${rec.owner || "Resident"}`,
      `Submitted Date: ${rec.submittedAt || ""}`,
      `Claimed Date: ${claimedDate}`,
      "Generated from KaBarangay My Registration portal.",
    ];

    const ops = [
      "0.03 0.10 0.18 rg",
      "0 730 612 62 re f",
      "1 1 1 rg",
      "BT /F1 16 Tf 36 756 Td (KaBarangay Official Soft Copy) Tj ET",
      "0.06 0.14 0.26 RG 1.5 w 36 120 540 580 re S",
      "0.06 0.14 0.26 rg",
      "BT /F1 12 Tf 56 668 Td (CLAIMED / RELEASED RECORD) Tj ET",
      "0.12 0.16 0.22 rg",
    ];

    let y = 632;
    for (let i = 2; i < lines.length; i += 1) {
      const fontSize = i === lines.length - 1 ? 10 : 12;
      ops.push(`BT /F1 ${fontSize} Tf 56 ${y} Td (${pdfEscape(lines[i])}) Tj ET`);
      y -= i === lines.length - 2 ? 42 : 26;
    }

    const stream = ops.join("\n");
    const objects = [
      "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
      "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
      "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj",
      `4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`,
      "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
    ];

    let pdf = "%PDF-1.4\n";
    const offsets = [0];
    for (const obj of objects) {
      offsets.push(pdf.length);
      pdf += `${obj}\n`;
    }
    const xrefStart = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i < offsets.length; i += 1) {
      pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
    }
    pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

    return new Blob([pdf], { type: "application/pdf" });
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
    lastSyncSignature = buildRecordsSignature(records);
  }

  async function fetchModuleList(path, mapper) {
    const token = getAuthToken();
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return { ok: false, status: res.status, items: [] };
    const data = await res.json();
    const rawItems = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [];
    return { ok: true, status: res.status, items: rawItems.map(mapper) };
  }

  async function syncRecordsFromBackend(options = {}) {
    const { silent = false, notifyOnChange = false } = options;
    if (isSyncing) return;
    const token = getAuthToken();
    if (!token) {
      if (!silent) showToast("No auth token found; showing local records.");
      return;
    }
    isSyncing = true;
    try {
      const [petRes, seniorRes, pwdRes] = await Promise.allSettled([
        fetchModuleList("/registrations/pet/me", mapBackendPetRecord),
        fetchModuleList("/registrations/senior/me", mapBackendSeniorRecord),
        fetchModuleList("/registrations/pwd/me", mapBackendPwdRecord),
      ]);

      const syncedTypes = new Set();
      const apiItems = [];

      if (petRes.status === "fulfilled" && petRes.value.ok) {
        syncedTypes.add("pet");
        apiItems.push(...petRes.value.items);
      }
      if (seniorRes.status === "fulfilled" && seniorRes.value.ok) {
        syncedTypes.add("senior");
        apiItems.push(...seniorRes.value.items);
      }
      if (pwdRes.status === "fulfilled" && pwdRes.value.ok) {
        syncedTypes.add("pwd");
        apiItems.push(...pwdRes.value.items);
      }

      if (!syncedTypes.size) {
        if (!silent) showToast("Backend sync failed.");
        return;
      }

      const preserved = records.filter((r) => !syncedTypes.has(r.type));
      const nextRecords = [...apiItems, ...preserved];
      const nextSig = buildRecordsSignature(nextRecords);
      const changed = nextSig !== lastSyncSignature;

      records = nextRecords;
      saveRecords();
      if (changed) {
        lastSyncSignature = nextSig;
        updateKpis();
        renderTracker();
        if (notifyOnChange) showToast("Synced latest registration status from backend.");
      }
    } catch (_) {
      if (!silent) showToast("Cannot reach backend API.");
    } finally {
      isSyncing = false;
    }
  }

  function startAutoSync() {
    stopAutoSync();
    syncTimer = setInterval(() => {
      if (document.hidden || activeTab !== "my-registration") return;
      syncRecordsFromBackend({ silent: true, notifyOnChange: true });
    }, AUTO_SYNC_MS);
  }

  function stopAutoSync() {
    if (syncTimer) {
      clearInterval(syncTimer);
      syncTimer = null;
    }
  }

  function saveRecords() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch (_) {}
  }

  function updateKpis() {
    const active = records.filter((r) => String(r.status || "").toLowerCase() !== "cancelled");
    if ($("reg-kpi-pet")) $("reg-kpi-pet").textContent = String(active.filter((r) => r.type === "pet").length);
    if ($("reg-kpi-senior")) $("reg-kpi-senior").textContent = String(active.filter((r) => r.type === "senior").length);
    if ($("reg-kpi-pwd")) $("reg-kpi-pwd").textContent = String(active.filter((r) => r.type === "pwd").length);
    if ($("reg-kpi-volunteer")) $("reg-kpi-volunteer").textContent = String(active.filter((r) => r.type === "volunteer").length);

    document.querySelectorAll("[data-kpi-type]").forEach((card) => {
      card.classList.toggle("is-active", typeFilter !== "all" && card.dataset.kpiType === typeFilter);
    });
    if ($("reg-tracker-heading")) {
      $("reg-tracker-heading").textContent = KPI_LABELS[typeFilter] || KPI_LABELS.all;
    }
  }

  const QR_GF_EXP = new Uint8Array(512);
  const QR_GF_LOG = new Uint8Array(256);
  (() => {
    let x = 1;
    for (let i = 0; i < 255; i += 1) {
      QR_GF_EXP[i] = x;
      QR_GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i += 1) QR_GF_EXP[i] = QR_GF_EXP[i - 255];
  })();

  function gfMul(a, b) {
    return a === 0 || b === 0 ? 0 : QR_GF_EXP[(QR_GF_LOG[a] + QR_GF_LOG[b]) % 255];
  }

  function rsGenerator(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i += 1) {
      const next = new Array(poly.length + 1).fill(0);
      for (let j = 0; j < poly.length; j += 1) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], QR_GF_EXP[i]);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecLen) {
    const gen = rsGenerator(ecLen);
    const out = new Array(ecLen).fill(0);
    for (let i = 0; i < data.length; i += 1) {
      const factor = data[i] ^ out[0];
      out.shift();
      out.push(0);
      for (let j = 0; j < ecLen; j += 1) out[j] ^= gfMul(gen[j], factor);
    }
    return out;
  }

  const QR_SPECS = {
    1: { totalCodewords: 26, ecPerBlock: 10, blocks: 1, maxData: 16 },
    2: { totalCodewords: 44, ecPerBlock: 16, blocks: 1, maxData: 28 },
    3: { totalCodewords: 70, ecPerBlock: 26, blocks: 1, maxData: 44 },
    4: { totalCodewords: 100, ecPerBlock: 18, blocks: 2, maxData: 64 },
  };

  function encodeQrText(text) {
    const bytes = new TextEncoder().encode(String(text || ""));
    let version = 0;
    for (const v of [1, 2, 3, 4]) {
      if (bytes.length <= QR_SPECS[v].maxData) {
        version = v;
        break;
      }
    }
    if (!version) return null;

    const spec = QR_SPECS[version];
    const size = version * 4 + 17;
    const dataCodewordsTotal = spec.totalCodewords - spec.ecPerBlock * spec.blocks;

    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i -= 1) bits.push((val >>> i) & 1);
    };

    pushBits(0b0100, 4);
    pushBits(bytes.length, 8);
    for (const b of bytes) pushBits(b, 8);
    const bitCap = dataCodewordsTotal * 8;
    pushBits(0, Math.min(4, Math.max(0, bitCap - bits.length)));
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCw = [];
    for (let i = 0; i < bits.length; i += 8) {
      let val = 0;
      for (let j = 0; j < 8; j += 1) val = (val << 1) | bits[i + j];
      dataCw.push(val);
    }
    const pads = [0xec, 0x11];
    let pIdx = 0;
    while (dataCw.length < dataCodewordsTotal) {
      dataCw.push(pads[pIdx % 2]);
      pIdx += 1;
    }

    const dataBlocks = [];
    const ecBlocks = [];
    const baseLen = Math.floor(dataCodewordsTotal / spec.blocks);
    const extra = dataCodewordsTotal % spec.blocks;
    let offset = 0;
    for (let b = 0; b < spec.blocks; b += 1) {
      const len = baseLen + (b >= spec.blocks - extra ? 1 : 0);
      const chunk = dataCw.slice(offset, offset + len);
      offset += len;
      dataBlocks.push(chunk);
      ecBlocks.push(rsEncode(chunk, spec.ecPerBlock));
    }

    const stream = [];
    const maxBlockLen = Math.max(...dataBlocks.map((d) => d.length));
    for (let i = 0; i < maxBlockLen; i += 1) {
      for (const blk of dataBlocks) if (i < blk.length) stream.push(blk[i]);
    }
    for (let i = 0; i < spec.ecPerBlock; i += 1) {
      for (const ec of ecBlocks) stream.push(ec[i]);
    }

    const matrix = Array.from({ length: size }, () => new Array(size).fill(null));
    const reserved = Array.from({ length: size }, () => new Array(size).fill(false));

    const placeFinder = (r0, c0) => {
      for (let r = -1; r <= 7; r += 1) {
        for (let c = -1; c <= 7; c += 1) {
          const rr = r0 + r;
          const cc = c0 + c;
          if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
          const inBox = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          matrix[rr][cc] = inBox && (isBorder || isCenter) ? 1 : 0;
          reserved[rr][cc] = true;
        }
      }
    };

    placeFinder(0, 0);
    placeFinder(0, size - 7);
    placeFinder(size - 7, 0);

    if (version >= 2) {
      const center = size - 7;
      for (let r = -2; r <= 2; r += 1) {
        for (let c = -2; c <= 2; c += 1) {
          const dark = Math.max(Math.abs(r), Math.abs(c)) === 2 || (r === 0 && c === 0);
          matrix[center + r][center + c] = dark ? 1 : 0;
          reserved[center + r][center + c] = true;
        }
      }
    }

    for (let i = 8; i < size - 8; i += 1) {
      const v = i % 2 === 0 ? 1 : 0;
      if (!reserved[6][i]) {
        matrix[6][i] = v;
        reserved[6][i] = true;
      }
      if (!reserved[i][6]) {
        matrix[i][6] = v;
        reserved[i][6] = true;
      }
    }

    matrix[size - 8][8] = 1;
    reserved[size - 8][8] = true;

    for (let i = 0; i < 9; i += 1) {
      if (i !== 6) {
        reserved[8][i] = true;
        reserved[i][8] = true;
      }
      if (i < 8) {
        reserved[8][size - 1 - i] = true;
        reserved[size - 1 - i][8] = true;
      }
    }

    const bitStream = [];
    for (const cw of stream) {
      for (let i = 7; i >= 0; i -= 1) bitStream.push((cw >>> i) & 1);
    }

    let bitIdx = 0;
    let dir = -1;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col = 5;
      for (let row = dir === -1 ? size - 1 : 0; dir === -1 ? row >= 0 : row < size; row += dir) {
        for (let cOff = 0; cOff < 2; cOff += 1) {
          const c = col - cOff;
          if (!reserved[row][c]) {
            matrix[row][c] = bitIdx < bitStream.length ? bitStream[bitIdx] : 0;
            bitIdx += 1;
          }
        }
      }
      dir = -dir;
    }

    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (!reserved[r][c] && (r + c) % 2 === 0) matrix[r][c] ^= 1;
      }
    }

    const fmtData = (0b00 << 3) | 0b000;
    let rem = fmtData << 10;
    const gen = 0x537;
    for (let i = 14; i >= 10; i -= 1) {
      if ((rem >>> i) & 1) rem ^= gen << (i - 10);
    }
    const fmtBits = ((fmtData << 10) | rem) ^ 0x5412;

    const getFmtBit = (idx) => (fmtBits >>> (14 - idx)) & 1;
    const hCoords = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [8, size - 8], [8, size - 7], [8, size - 6], [8, size - 5], [8, size - 4], [8, size - 3], [8, size - 2], [8, size - 1],
    ];
    const vCoords = [
      [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [7, 8], [8, 8],
      [size - 7, 8], [size - 6, 8], [size - 5, 8], [size - 4, 8], [size - 3, 8], [size - 2, 8], [size - 1, 8],
    ];
    for (let i = 0; i < 8; i += 1) {
      const [hr, hc] = hCoords[i];
      matrix[hr][hc] = getFmtBit(i);
      const [vr, vc] = vCoords[i];
      matrix[vr][vc] = getFmtBit(i);
    }
    for (let i = 8; i < 15; i += 1) {
      const [hr, hc] = hCoords[i + 1];
      if (hr !== undefined) matrix[hr][hc] = getFmtBit(i);
      const [vr, vc] = vCoords[i - 1];
      if (vr !== undefined) matrix[vr][vc] = getFmtBit(i);
    }

    return { size, matrix };
  }

  function renderQrCanvas(rec) {
    const canvas = $("reg-qr-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    const status = String(rec.status || "submitted").toUpperCase();
    const code = String(getRecordTagNo(rec));

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#07192d";
    ctx.fillRect(0, 0, w, 78);
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 20px system-ui, sans-serif";
    ctx.fillText("KaBarangay QR Pass", 22, 36);
    ctx.font = "600 13px system-ui, sans-serif";
    ctx.fillStyle = "#cbd5e1";
    ctx.fillText(`${code} · ${status}`, 22, 59);

    const payload = `KB|${code}|${rec.type || "reg"}|${status}`;
    const qr = encodeQrText(payload);

    const boxSize = 310;
    const ox = Math.round((w - boxSize) / 2);
    const oy = 104;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(ox, oy, boxSize, boxSize);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.strokeRect(ox, oy, boxSize, boxSize);

    if (qr) {
      const quiet = 3;
      const totalCells = qr.size + quiet * 2;
      const cell = (boxSize - 16) / totalCells;
      const startX = ox + 8;
      const startY = oy + 8;

      ctx.fillStyle = "#0f172a";
      for (let r = 0; r < qr.size; r += 1) {
        for (let c = 0; c < qr.size; c += 1) {
          if (qr.matrix[r][c] === 1) {
            ctx.fillRect(
              Math.round(startX + (c + quiet) * cell),
              Math.round(startY + (r + quiet) * cell),
              Math.ceil(cell),
              Math.ceil(cell)
            );
          }
        }
      }
    }

    const infoY = oy + boxSize + 36;
    ctx.fillStyle = "#0f2342";
    ctx.font = "800 17px system-ui, sans-serif";
    ctx.fillText(code, 26, infoY);
    ctx.font = "600 14px system-ui, sans-serif";
    ctx.fillStyle = "#334155";
    ctx.fillText(`Applicant: ${String(rec.owner || "Resident")}`, 26, infoY + 26);
    ctx.fillText(`Form: ${String(rec.title || rec.type || "")}`, 26, infoY + 50);
    ctx.fillText(`Date: ${String(rec.submittedAt || "")}`, 26, infoY + 74);
  }

  function downloadSoftCopy(rec) {
    const code = getRecordTagNo(rec);
    const attachedUrl = rec.softCopyUrl || rec.attachmentUrl || rec.officialCopyUrl;
    if (attachedUrl) {
      const link = document.createElement("a");
      link.href = attachedUrl.startsWith("http") ? attachedUrl : `${API_BASE.replace(/\/api$/, "")}${attachedUrl}`;
      link.download = `KB-SoftCopy-${code}.pdf`;
      link.target = "_blank";
      link.rel = "noopener";
      link.click();
      showToast(`Downloading official PDF for ${code}.`);
      return;
    }

    const blob = buildSoftCopyPdfBlob(rec, code);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `KB-SoftCopy-${code}.pdf`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Downloaded PDF soft copy for ${code}.`);
  }

  function openQrModal(rec) {
    activeQrRec = rec;
    const code = getRecordTagNo(rec);
    if ($("reg-qr-title")) $("reg-qr-title").textContent = `Show QR Pass · ${code}`;
    if ($("reg-qr-sub")) $("reg-qr-sub").textContent = `${rec.owner || "Resident"} · ${String(rec.status || "submitted").toUpperCase()}`;
    renderQrCanvas(rec);
    if ($("reg-qr-modal")) $("reg-qr-modal").hidden = false;
  }

  function openConfirm(title, desc, yesLabel, fn) {
    pendingConfirmFn = fn;
    if ($("reg-confirm-title")) $("reg-confirm-title").textContent = title;
    if ($("reg-confirm-desc")) $("reg-confirm-desc").textContent = desc;
    if ($("reg-confirm-yes")) $("reg-confirm-yes").textContent = yesLabel || "Confirm";
    if ($("reg-confirm-modal")) $("reg-confirm-modal").hidden = false;
  }

  function closeConfirm() {
    pendingConfirmFn = null;
    if ($("reg-confirm-modal")) $("reg-confirm-modal").hidden = true;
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
        const code = getRecordTagNo(rec);
        const status = String(rec.status || "submitted").toLowerCase();
        const isCancelled = status === "cancelled";
        const isSubmitted = status === "submitted";
        const isClaimed = status === "claimed" || status === "approved";
        const currentIdx = Math.max(0, order.indexOf(status === "approved" ? "claimed" : status));
        const pillText = isCancelled
          ? "• CANCELLED"
          : isClaimed
          ? "• CLAIMED"
          : status === "ready"
          ? "• READY FOR PICKUP"
          : status === "review" || status === "in_review"
          ? "• IN REVIEW"
          : "• SUBMITTED";
        const stepperHtml = stages
          .map((st, idx) => {
            const isDone = !isCancelled && idx <= currentIdx;
            const isCurrent = !isCancelled && idx === currentIdx;
            const subText = isCancelled
              ? "Cancelled"
              : idx === 0
              ? rec.submittedAt || "Submitted"
              : idx === 3 && rec.claimedAt
              ? rec.claimedAt
              : isDone
              ? "Done"
              : "Pending";
            return `<div class="reg-stepper-node ${isDone ? "is-done" : ""} ${isCurrent ? "is-current" : ""}"><div class="reg-stepper-circle"></div><div class="reg-stepper-title">${st.title}</div><div class="reg-stepper-sub">${escapeHtml(subText)}</div></div>`;
          })
          .join("");

        let rightActions = `<button type="button" class="reg-btn reg-btn-soft" data-qr="${escapeHtml(rec.id)}">${ICONS.qr}<span>Show QR Pass</span></button>`;
        if (isClaimed) {
          rightActions += `<button type="button" class="reg-btn reg-btn-primary" data-softcopy="${escapeHtml(rec.id)}">${ICONS.download}<span>Soft Copy (PDF)</span></button>`;
        } else {
          const cancelBtn = isSubmitted
            ? `<button type="button" class="reg-icon-btn" data-cancel="${escapeHtml(rec.id)}" title="Cancel Registration" aria-label="Cancel Registration">${ICONS.cancel}</button>`
            : "";
          rightActions += `
            <div class="reg-icon-row">
              ${cancelBtn}
              <button type="button" class="reg-icon-btn is-danger" data-delete="${escapeHtml(rec.id)}" title="Delete Registration" aria-label="Delete Registration">${ICONS.delete}</button>
            </div>
          `;
        }

        return `
          <article class="reg-tracker-item">
            <div class="reg-tracker-left">
              <div class="reg-tracker-title">${escapeHtml(code)} · ${escapeHtml(rec.title)}</div>
              <div class="reg-tracker-meta">Applicant: ${escapeHtml(rec.owner)} · ${escapeHtml(rec.submittedAt || "")}</div>
              <span class="reg-status-pill ${isCancelled ? "is-cancelled" : ""}">${pillText}</span>
            </div>
            <div class="reg-tracker-center"><div class="reg-stepper">${stepperHtml}</div></div>
            <div class="reg-tracker-right">
              <div class="reg-claim-actions">${rightActions}</div>
            </div>
          </article>
        `;
      })
      .join("");

    list.querySelectorAll("[data-qr]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const rec = records.find((r) => String(r.id) === String(btn.dataset.qr));
        if (rec) openQrModal(rec);
      })
    );

    list.querySelectorAll("[data-softcopy]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const rec = records.find((r) => String(r.id) === String(btn.dataset.softcopy));
        if (rec) downloadSoftCopy(rec);
      })
    );

    list.querySelectorAll("[data-cancel]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const rec = records.find((r) => String(r.id) === String(btn.dataset.cancel));
        if (!rec || String(rec.status || "submitted").toLowerCase() !== "submitted") return;
        const code = getRecordTagNo(rec);
        openConfirm(
          "Cancel Registration?",
          `Mark ${code} as CANCELLED? Audit trail stays intact.`,
          "Yes, Cancel",
          async () => {
            const token = getAuthToken();
            if (token && rec.type === "pet" && /^PET-/i.test(code)) {
              try {
                const res = await fetch(`${API_BASE}/registrations/pet/${encodeURIComponent(code)}/cancel`, {
                  method: "PATCH",
                  headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
                  body: JSON.stringify({ reason: "Cancelled by resident via portal" }),
                });
                if (!res.ok) { showToast(`Cancel failed (${res.status}).`); return; }
                const updated = await res.json();
                Object.assign(rec, mapBackendPetRecord(updated));
                lastSyncSignature = buildRecordsSignature(records);
                saveRecords(); updateKpis(); renderTracker();
                showToast(`Cancelled ${code} in backend.`);
                return;
              } catch (_) { showToast("Cannot reach backend API."); return; }
            }

            if (token && rec.type === "senior" && /^OSCA-/i.test(code)) {
              try {
                const res = await fetch(`${API_BASE}/registrations/senior/${encodeURIComponent(code)}/cancel`, {
                  method: "PATCH",
                  headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
                  body: JSON.stringify({ reason: "Cancelled by resident via portal" }),
                });
                if (!res.ok) { showToast(`Cancel failed (${res.status}).`); return; }
                const updated = await res.json();
                Object.assign(rec, mapBackendSeniorRecord(updated));
                lastSyncSignature = buildRecordsSignature(records);
                saveRecords(); updateKpis(); renderTracker();
                showToast(`Cancelled ${code} in backend.`);
                return;
              } catch (_) { showToast("Cannot reach backend API."); return; }
            }

            if (token && rec.type === "pwd" && /^PWD-/i.test(code)) {
              try {
                const res = await fetch(`${API_BASE}/registrations/pwd/${encodeURIComponent(code)}/cancel`, {
                  method: "PATCH",
                  headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
                  body: JSON.stringify({ reason: "Cancelled by resident via portal" }),
                });
                if (!res.ok) { showToast(`Cancel failed (${res.status}).`); return; }
                const updated = await res.json();
                Object.assign(rec, mapBackendPwdRecord(updated));
                lastSyncSignature = buildRecordsSignature(records);
                saveRecords(); updateKpis(); renderTracker();
                showToast(`Cancelled ${code} in backend.`);
                return;
              } catch (_) { showToast("Cannot reach backend API."); return; }
            }

            rec.status = "cancelled";
            lastSyncSignature = buildRecordsSignature(records);
            saveRecords(); updateKpis(); renderTracker();
            showToast(`Cancelled ${code} locally.`);
          }
        );
      })
    );

    list.querySelectorAll("[data-delete]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const targetId = String(btn.dataset.delete);
        const rec = records.find((r) => String(r.id) === targetId);
        const code = getRecordTagNo(rec) || targetId;
        openConfirm(
          "Delete Registration?",
          `Permanently remove ${code} from My Registration?`,
          "Delete",
          async () => {
            const token = getAuthToken();
            if (token && rec?.type === "pet" && /^PET-/i.test(code)) {
              try {
                const res = await fetch(`${API_BASE}/registrations/pet/${encodeURIComponent(code)}`, {
                  method: "DELETE", headers: { Authorization: `Bearer ${token}` },
                });
                if (!res.ok && res.status !== 404) { showToast(`Delete failed (${res.status}).`); return; }
              } catch (_) {}
            } else if (token && rec?.type === "senior" && /^OSCA-/i.test(code)) {
              try {
                const res = await fetch(`${API_BASE}/registrations/senior/${encodeURIComponent(code)}`, {
                  method: "DELETE", headers: { Authorization: `Bearer ${token}` },
                });
                if (!res.ok && res.status !== 404) { showToast(`Delete failed (${res.status}).`); return; }
              } catch (_) {}
            } else if (token && rec?.type === "pwd" && /^PWD-/i.test(code)) {
              try {
                const res = await fetch(`${API_BASE}/registrations/pwd/${encodeURIComponent(code)}`, {
                  method: "DELETE", headers: { Authorization: `Bearer ${token}` },
                });
                if (!res.ok && res.status !== 404) { showToast(`Delete failed (${res.status}).`); return; }
              } catch (_) {}
            }
            records = records.filter((r) => String(r.id) !== targetId);
            lastSyncSignature = buildRecordsSignature(records);
            saveRecords(); updateKpis(); renderTracker();
            showToast(`Deleted ${code}.`);
          }
        );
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
    } else if (isMyReg) {
      syncRecordsFromBackend({ silent: true });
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
        updateKpis(); renderTracker();
      })
    );

    $("reg-clear-filter-btn")?.addEventListener("click", () => { typeFilter = "all"; updateKpis(); renderTracker(); });
    $("reg-confirm-no")?.addEventListener("click", closeConfirm);
    $("reg-confirm-yes")?.addEventListener("click", () => { const fn = pendingConfirmFn; closeConfirm(); if (typeof fn === "function") fn(); });
    $("reg-avatar-btn")?.addEventListener("click", () => { window.location.href = "../../index.html#residents"; });
    $("reg-demo-claim-btn")?.addEventListener("click", () => {
      if (!records.length) return;
      records[0].status = "claimed";
      records[0].claimedAt = new Date().toISOString().slice(0, 10);
      lastSyncSignature = buildRecordsSignature(records);
      saveRecords(); updateKpis(); renderTracker();
      showToast(`Marked ${getRecordTagNo(records[0])} as Claimed.`);
    });

    $("reg-qr-close")?.addEventListener("click", () => { activeQrRec = null; if ($("reg-qr-modal")) $("reg-qr-modal").hidden = true; });
    $("reg-qr-download-btn")?.addEventListener("click", () => {
      if (!activeQrRec) return;
      const canvas = $("reg-qr-canvas");
      if (!canvas) return;
      const link = document.createElement("a");
      link.download = `KB-QR-${getRecordTagNo(activeQrRec)}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    });

    window.addEventListener("scroll", syncFrameStickyOffset, { passive: true });
    window.addEventListener("resize", syncFrameStickyOffset, { passive: true });
    window.addEventListener("focus", () => { if (activeTab === "my-registration") syncRecordsFromBackend({ silent: true, notifyOnChange: true }); });
    window.addEventListener("pageshow", () => { if (activeTab === "my-registration") syncRecordsFromBackend({ silent: true }); });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && activeTab === "my-registration") syncRecordsFromBackend({ silent: true, notifyOnChange: true });
    });

    window.addEventListener("message", (event) => {
      const data = event.data;
      if (!data || typeof data !== "object") return;
      if (data.type === "KB_REG_HEIGHT" && $("reg-module-frame")) {
        const frame = $("reg-module-frame");
        const nextHeight = Math.max(760, Math.min(1800, Math.round(Number(data.height) || 920)));
        const prevHeight = parseInt(frame.style.height || "0", 10) || 0;
        if (Math.abs(nextHeight - prevHeight) >= 16) frame.style.height = `${nextHeight}px`;
      }
      if (data.type === "KB_REG_SUBMITTED" && data.record) {
        upsertRecord(data.record);
        lastSyncSignature = buildRecordsSignature(records);
        saveRecords(); updateKpis(); renderTracker();
        showToast(`Submitted ${getRecordTagNo(data.record)}.`);
      }
    });
  }

  async function init() {
    const params = new URLSearchParams(window.location.search);
    const requestedTab = params.get("tab");
    loadRecords();
    hydrateUser();
    bindEvents();
    const validTab = requestedTab === "my-registration" || MODULE_PATHS[requestedTab] ? requestedTab : "my-registration";
    setTab(validTab);
    updateKpis();
    renderTracker();
    await syncRecordsFromBackend({ silent: true });
    startAutoSync();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();