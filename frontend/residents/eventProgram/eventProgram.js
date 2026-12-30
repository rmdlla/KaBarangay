(function () {
  const API_ORIGIN = "http://127.0.0.1:8000";
  const QA_STORAGE_KEY = "kb_event_program_qa_v1";
  const SAVED_EVENTS_KEY = "kb_saved_events_v1";
  const $ = (id) => document.getElementById(id);

  const MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const SAMPLE_EVENTS = [
    {
      id: "ev-past-1",
      title: "Purok 2 Dengue Fogging & Clean-up",
      category: "env",
      startDate: "2026-12-12",
      endDate: "2026-12-12",
      time: "6:30 AM – 9:30 AM",
      venue: "Purok 2 Covered Area",
      purok: "Purok 2",
      description: "Completed fogging and canal declogging activity.",
      registrationUrl: "",
    },
    {
      id: "ev-1",
      title: "Mobile Health Caravan & Dental Checkup",
      category: "health",
      startDate: "2026-12-28",
      endDate: "2026-12-28",
      time: "8:00 AM – 2:00 PM",
      venue: "Covered Court",
      purok: "All Puroks",
      description: "Free medical consultation, dental checkup, and basic maintenance meds.",
      registrationUrl: "https://forms.gle/example-health-caravan",
    },
    {
      id: "ev-2",
      title: "Purok 1–5 Drainage Clearing Drive",
      category: "env",
      startDate: "2026-12-29",
      endDate: "2026-12-31",
      time: "7:00 AM – 11:30 AM",
      venue: "Purok 1 to 5 Main Roads",
      purok: "Purok 1–5",
      description: "Multi-day flood-prevention de-clogging and waste collection operation.",
      registrationUrl: "",
    },
    {
      id: "ev-3",
      title: "Libreng Bakuna & Senior Checkup",
      category: "health",
      startDate: "2027-01-03",
      endDate: "2027-01-03",
      time: "8:30 AM – 1:00 PM",
      venue: "Barangay Health Center",
      purok: "All Puroks",
      description: "Flu and pneumococcal shots for senior citizens. Bring Senior ID.",
      registrationUrl: "https://forms.gle/example-senior-bakuna",
    },
    {
      id: "ev-4",
      title: "Senior & PWD Financial Ayuda Distribution",
      category: "ayuda",
      startDate: "2027-01-10",
      endDate: "2027-01-11",
      time: "9:00 AM – 4:00 PM",
      venue: "Barangay Hall — Window 1",
      purok: "Purok 1–6",
      description: "Two-day payout schedule by purok cluster. Bring valid ID and claim stub.",
      registrationUrl: "",
    },
    {
      id: "ev-5",
      title: "Barangay General Assembly & Town Hall",
      category: "assembly",
      startDate: "2027-01-09",
      endDate: "2027-01-09",
      time: "2:00 PM – 5:00 PM",
      venue: "Covered Court",
      purok: "All Puroks",
      description: "Annual budget transparency update, infra report, and open forum.",
      registrationUrl: "",
    },
    {
      id: "ev-6",
      title: "SK Inter-Purok Youth Basketball League",
      category: "youth",
      startDate: "2027-01-23",
      endDate: "2027-01-25",
      time: "3:00 PM – 8:00 PM",
      venue: "Covered Court",
      purok: "Purok 1–6",
      description: "Opening weekend tournament and youth sports clinic.",
      registrationUrl: "https://forms.gle/example-sk-league",
    },
  ];

  const SAMPLE_PROGRAMS = [
    {
      id: "prg-1",
      title: "Tulong Pangkalusugan & Maintenance Meds",
      category: "Health & Welfare",
      status: "open",
      purok: "All Puroks",
      schedule: "Weekdays, 8:00 AM – 4:00 PM",
      summary: "Ongoing health desk support for hypertension, diabetes, and maternal checkups.",
      eligibility: "Registered residents with Health Center record.",
      linkedDate: "2027-01-03",
      registrationUrl: "",
    },
    {
      id: "prg-2",
      title: "Kabuhayan Skills & Livelihood Training",
      category: "Livelihood",
      status: "upcoming",
      purok: "Purok 1–6",
      schedule: "Quarterly Batches",
      summary: "Vocational workshops on baking, basic electrical servicing, and digital freelancing.",
      eligibility: "18+ residents; external sign-up required when batch opens.",
      linkedDate: "2027-01-23",
      registrationUrl: "https://forms.gle/example-kabuhayan-signup",
    },
    {
      id: "prg-3",
      title: "SK Digital Literacy & Youth Hub",
      category: "SK & Youth",
      status: "open",
      purok: "All Puroks",
      schedule: "Saturdays, 1:00 PM – 5:00 PM",
      summary: "Free computer access, coding basics, and scholarship info sessions.",
      eligibility: "Youth ages 15–30.",
      linkedDate: "2027-01-23",
      registrationUrl: "https://forms.gle/example-sk-hub",
    },
    {
      id: "prg-4",
      title: "Tapat Ko, Linis Ko & MRF Segregation",
      category: "Environment",
      status: "seasonal",
      purok: "All Puroks",
      schedule: "Monthly & Storm Prep",
      summary: "Household waste sorting incentives and purok composting drive.",
      eligibility: "All households per purok.",
      linkedDate: "2026-12-30",
      registrationUrl: "",
    },
  ];

  const DEFAULT_QA = [
    {
      id: "qa-1",
      topic: "Schedule",
      question: "Puwede bang mag-claim ang authorized representative para sa Senior ayuda?",
      createdAt: "2026-12-28",
      flagged: false,
      officialReply: "Yes, bring an authorization letter, both valid IDs, and the Senior's OSCA ID.",
    },
  ];

  let activeTab = "events";
  let activeView = "month";
  let cursorDate = new Date(2026, 11, 30);
  let selectedDateStr = "2026-12-30";
  let savedEventIds = [];
  let savedOnlyFilter = false;
  let qaItems = [];
  let toastTimer = null;

  function toIsoDate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function parseIsoDate(str) {
    const [y, m, d] = String(str).split("-").map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  }

  function escapeHtml(v) {
    return String(v || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function safeExternalUrl(url) {
    const raw = String(url || "").trim();
    if (!raw) return "";
    try {
      const parsed = new URL(raw);
      return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : "";
    } catch (_) {
      return "";
    }
  }

  function getEventStatus(ev) {
    const today = toIsoDate(new Date());
    if (today < ev.startDate) return "upcoming";
    if (today > ev.endDate) return "past";
    return "ongoing";
  }

  function showToast(msg) {
    const el = $("ep-toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
  }

  function loadSavedEvents() {
    try {
      const raw = localStorage.getItem(SAVED_EVENTS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      savedEventIds = Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      savedEventIds = [];
    }
    updateSavedButtonLabel();
  }

  function saveSavedEvents() {
    try {
      localStorage.setItem(SAVED_EVENTS_KEY, JSON.stringify(savedEventIds));
    } catch (_) {}
    updateSavedButtonLabel();
  }

  function updateSavedButtonLabel() {
    const btn = $("ep-saved-only-btn");
    if (!btn) return;
    btn.textContent = `Saved (${savedEventIds.length})`;
    btn.classList.toggle("is-active", savedOnlyFilter);
    btn.setAttribute("aria-pressed", String(savedOnlyFilter));
  }

  function toggleSaveEvent(eventId) {
    if (savedEventIds.includes(eventId)) {
      savedEventIds = savedEventIds.filter((id) => id !== eventId);
      showToast("Removed from saved events.");
    } else {
      savedEventIds.push(eventId);
      showToast("Saved event for quick access.");
    }
    saveSavedEvents();
    renderCalendar();
  }

  function escapeIcs(text) {
    return String(text || "")
      .replace(/\\/g, "\\\\")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,")
      .replace(/\r?\n/g, "\\n");
  }

  function addDaysIso(isoDate, days) {
    const d = parseIsoDate(isoDate);
    d.setDate(d.getDate() + days);
    return toIsoDate(d);
  }

  function downloadEventIcs(ev) {
    const dtStart = ev.startDate.replace(/-/g, "");
    const dtEnd = addDaysIso(ev.endDate, 1).replace(/-/g, "");
    const stamp = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    const descParts = [ev.description || "", ev.time ? `Time: ${ev.time}` : "", ev.purok ? `Scope: ${ev.purok}` : ""];
    const safeUrl = safeExternalUrl(ev.registrationUrl);
    if (safeUrl) descParts.push(`Registration: ${safeUrl}`);

    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//KaBarangay//Events Calendar//EN",
      "BEGIN:VEVENT",
      `UID:${escapeIcs(ev.id)}@kabarangay.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${dtStart}`,
      `DTEND;VALUE=DATE:${dtEnd}`,
      `SUMMARY:${escapeIcs(ev.title)}`,
      `LOCATION:${escapeIcs(ev.venue || "Barangay Hall")}`,
      `DESCRIPTION:${escapeIcs(descParts.filter(Boolean).join(" | "))}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ];

    const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${ev.id}-${ev.startDate}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Downloaded .ics for ${ev.title}`);
  }

  function filteredEvents() {
    const cat = $("ep-event-category")?.value || "all";
    const statusFilter = $("ep-event-status")?.value || "all";
    return SAMPLE_EVENTS.filter((ev) => {
      const catOk = cat === "all" || ev.category === cat;
      const statusOk = statusFilter === "all" || getEventStatus(ev) === statusFilter;
      const savedOk = !savedOnlyFilter || savedEventIds.includes(ev.id);
      return catOk && statusOk && savedOk;
    });
  }

  function eventsOnDate(dateStr) {
    return filteredEvents().filter((ev) => dateStr >= ev.startDate && dateStr <= ev.endDate);
  }

  function setTab(tab, updateUrl = true) {
    activeTab = tab === "programs" ? "programs" : "events";
    document.querySelectorAll("[data-ep-tab]").forEach((btn) => {
      const isActive = btn.dataset.epTab === activeTab;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
    });
    $("ep-panel-events").hidden = activeTab !== "events";
    $("ep-panel-programs").hidden = activeTab !== "programs";

    if (updateUrl) {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", activeTab);
      window.history.replaceState({}, "", url.toString());
    }
  }

  function setView(view) {
    activeView = ["day", "week", "month", "year"].includes(view) ? view : "month";
    document.querySelectorAll("[data-ep-view]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.epView === activeView);
    });
    renderCalendar();
  }

  function shiftPeriod(delta) {
    if (activeView === "day") cursorDate.setDate(cursorDate.getDate() + delta);
    else if (activeView === "week") cursorDate.setDate(cursorDate.getDate() + delta * 7);
    else if (activeView === "year") cursorDate.setFullYear(cursorDate.getFullYear() + delta);
    else cursorDate.setMonth(cursorDate.getMonth() + delta);
    renderCalendar();
  }

  function jumpToNextEvent() {
    const list = filteredEvents().slice().sort((a, b) => a.startDate.localeCompare(b.startDate));
    const upcoming = list.find((ev) => ev.endDate >= selectedDateStr) || list[0];
    if (!upcoming) {
      showToast("No events found for this filter.");
      return;
    }
    selectedDateStr = upcoming.startDate;
    cursorDate = parseIsoDate(upcoming.startDate);
    if (activeView === "year") setView("month");
    else renderCalendar();
    showToast(`Jumped to ${upcoming.title}`);
  }

  function renderDetailsPanel() {
    const matches = eventsOnDate(selectedDateStr);
    $("ep-detail-date").textContent = selectedDateStr;
    $("ep-detail-title").textContent = matches.length ? `${matches.length} Scheduled Event(s)` : "No Events";
    $("ep-detail-badge").textContent = matches.length ? "Highlighted" : "Free Date";

    if (!matches.length) {
      $("ep-detail-body").innerHTML = `<p class="ep-muted">Walang naka-schedule na event sa petsang ito para sa kasalukuyang filter.</p>`;
      return;
    }

    $("ep-detail-body").innerHTML = matches
      .map((ev) => {
        const isMulti = ev.endDate !== ev.startDate;
        const status = getEventStatus(ev);
        const isSaved = savedEventIds.includes(ev.id);
        const safeUrl = safeExternalUrl(ev.registrationUrl);
        return `
          <article class="ep-event-item-card">
            <div class="ep-meta-pills">
              <span class="ep-event-chip cat-${escapeHtml(ev.category)}">${escapeHtml(ev.category.toUpperCase())}${isMulti ? " · MULTI-DAY" : ""}</span>
              <span class="ep-pill-status is-${status}">${status.toUpperCase()}</span>
              <span class="ep-pill-scope">${escapeHtml(ev.purok || "All Puroks")}</span>
            </div>
            <h4 style="margin:8px 0 4px;">${escapeHtml(ev.title)}</h4>
            <p class="ep-muted"><strong>When:</strong> ${escapeHtml(ev.startDate)}${isMulti ? ` to ${escapeHtml(ev.endDate)}` : ""} · ${escapeHtml(ev.time)}</p>
            <p class="ep-muted"><strong>Where:</strong> ${escapeHtml(ev.venue)}</p>
            <p class="ep-muted" style="margin-top:6px;">${escapeHtml(ev.description)}</p>
            <div class="ep-card-actions">
              <button type="button" class="ep-btn ep-btn-soft ${isSaved ? "is-active" : ""}" data-save-event="${escapeHtml(ev.id)}">${isSaved ? "Saved" : "Save Event"}</button>
              <button type="button" class="ep-btn ep-btn-soft" data-ics-event="${escapeHtml(ev.id)}">Add to Calendar (.ics)</button>
              ${safeUrl ? `<a class="ep-ext-link" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">Register</a>` : ""}
            </div>
          </article>
        `;
      })
      .join("");

    $("ep-detail-body").querySelectorAll("[data-save-event]").forEach((btn) => {
      btn.addEventListener("click", () => toggleSaveEvent(btn.dataset.saveEvent));
    });
    $("ep-detail-body").querySelectorAll("[data-ics-event]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ev = SAMPLE_EVENTS.find((item) => item.id === btn.dataset.icsEvent);
        if (ev) downloadEventIcs(ev);
      });
    });
  }

  function renderMonthView(container) {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    $("ep-period-label").textContent = `${MONTHS[month]} ${year}`;

    const firstDay = new Date(year, month, 1);
    const gridStart = new Date(year, month, 1 - firstDay.getDay());
    const todayStr = toIsoDate(new Date());

    let html = `<div class="ep-month-grid">`;
    html += DOW.map((d) => `<div class="ep-dow">${d}</div>`).join("");

    for (let i = 0; i < 42; i += 1) {
      const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      const iso = toIsoDate(d);
      const outside = d.getMonth() !== month;
      const isToday = iso === todayStr;
      const isSelected = iso === selectedDateStr;
      const dayEvents = eventsOnDate(iso);

      const chips = dayEvents
        .slice(0, 2)
        .map((ev) => {
          const isSpan = ev.endDate !== ev.startDate;
          const star = savedEventIds.includes(ev.id) ? "★ " : "";
          return `<div class="ep-event-chip cat-${escapeHtml(ev.category)} ${isSpan ? "is-span" : ""}">${star}${escapeHtml(ev.title)}</div>`;
        })
        .join("");
      const more = dayEvents.length > 2 ? `<div class="ep-muted">+${dayEvents.length - 2} more</div>` : "";

      html += `
        <div class="ep-day-cell ${outside ? "is-outside" : ""} ${isToday ? "is-today" : ""} ${isSelected ? "is-selected" : ""}" data-ep-date="${iso}">
          <span class="ep-day-num">${d.getDate()}</span>
          ${chips}
          ${more}
        </div>
      `;
    }
    html += `</div>`;
    container.innerHTML = html;
  }

  function renderWeekView(container) {
    const start = new Date(cursorDate.getFullYear(), cursorDate.getMonth(), cursorDate.getDate() - cursorDate.getDay());
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    $("ep-period-label").textContent = `${toIsoDate(start)} — ${toIsoDate(end)}`;

    let html = `<div class="ep-week-grid">`;
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const iso = toIsoDate(d);
      const evs = eventsOnDate(iso);
      const selected = iso === selectedDateStr ? "is-selected" : "";
      html += `
        <div class="ep-week-col ${selected}" data-ep-date="${iso}">
          <strong>${DOW[i]} · ${d.getMonth() + 1}/${d.getDate()}</strong>
          ${evs.length
            ? evs.map((ev) => `<div class="ep-event-chip cat-${escapeHtml(ev.category)}">${escapeHtml(ev.title)}</div>`).join("")
            : `<span class="ep-muted">No events</span>`
          }
        </div>
      `;
    }
    html += `</div>`;
    container.innerHTML = html;
  }

  function renderDayView(container) {
    const iso = toIsoDate(cursorDate);
    selectedDateStr = iso;
    $("ep-period-label").textContent = iso;
    const evs = eventsOnDate(iso);
    container.innerHTML = evs.length
      ? evs
          .map((ev) => {
            const status = getEventStatus(ev);
            return `
              <div class="ep-event-item-card">
                <div class="ep-meta-pills">
                  <span class="ep-event-chip cat-${escapeHtml(ev.category)}">${escapeHtml(ev.time)}</span>
                  <span class="ep-pill-status is-${status}">${status.toUpperCase()}</span>
                  <span class="ep-pill-scope">${escapeHtml(ev.purok || "All Puroks")}</span>
                </div>
                <h3 style="margin:8px 0 4px;">${escapeHtml(ev.title)}</h3>
                <p class="ep-muted">${escapeHtml(ev.venue)} · ${escapeHtml(ev.description)}</p>
              </div>
            `;
          })
          .join("")
      : `<p class="ep-muted">No events scheduled for ${iso}.</p>`;
  }

  function renderYearView(container) {
    const year = cursorDate.getFullYear();
    $("ep-period-label").textContent = String(year);
    let html = `<div class="ep-year-grid">`;
    for (let m = 0; m < 12; m += 1) {
      const daysInMonth = new Date(year, m + 1, 0).getDate();
      let cells = "";
      for (let day = 1; day <= daysInMonth; day += 1) {
        const iso = `${year}-${String(m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        const hasEv = eventsOnDate(iso).length > 0;
        cells += `<span class="ep-mini-day ${hasEv ? "has-event" : ""}" data-ep-date="${iso}">${day}</span>`;
      }
      html += `
        <div class="ep-mini-month">
          <div class="ep-mini-month-title">${MONTHS[m]}</div>
          <div class="ep-mini-days">${cells}</div>
        </div>
      `;
    }
    html += `</div>`;
    container.innerHTML = html;
  }

  function renderCalendar() {
    const container = $("ep-calendar-container");
    if (!container) return;

    if (activeView === "day") renderDayView(container);
    else if (activeView === "week") renderWeekView(container);
    else if (activeView === "year") renderYearView(container);
    else renderMonthView(container);

    container.querySelectorAll("[data-ep-date]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        selectedDateStr = el.dataset.epDate;
        cursorDate = parseIsoDate(selectedDateStr);
        if (activeView === "year") setView("month");
        else renderCalendar();
        renderDetailsPanel();
      });
    });

    renderDetailsPanel();
  }

  function renderPrograms() {
    const q = ($("ep-program-search")?.value || "").trim().toLowerCase();
    const cat = $("ep-program-category")?.value || "all";
    const status = $("ep-program-status")?.value || "all";

    const filtered = SAMPLE_PROGRAMS.filter((p) => {
      const catOk = cat === "all" || p.category === cat;
      const statusOk = status === "all" || p.status === status;
      const searchOk =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return catOk && statusOk && searchOk;
    });

    if (!filtered.length) {
      $("ep-programs-grid").innerHTML = `<p class="ep-muted">No matching programs found.</p>`;
      return;
    }

    $("ep-programs-grid").innerHTML = filtered
      .map((p) => {
        const safeUrl = safeExternalUrl(p.registrationUrl);
        return `
          <article class="ep-program-card">
            <div style="display:flex;justify-content:space-between;gap:8px;align-items:start;">
              <h3 style="margin:0;font-size:16px;">${escapeHtml(p.title)}</h3>
              <span class="ep-badge">${escapeHtml(p.status.toUpperCase())}</span>
            </div>
            <div class="ep-meta-pills">
              <span class="ep-pill-scope">${escapeHtml(p.purok || "All Puroks")}</span>
              <span class="ep-muted">${escapeHtml(p.category)}</span>
            </div>
            <p class="ep-muted"><strong>Schedule:</strong> ${escapeHtml(p.schedule)}</p>
            <p class="ep-muted">${escapeHtml(p.summary)}</p>
            <p class="ep-muted"><strong>Eligibility:</strong> ${escapeHtml(p.eligibility)}</p>
            <div class="ep-program-actions">
              <button type="button" class="ep-btn ep-btn-soft" data-jump-date="${escapeHtml(p.linkedDate)}">View on Calendar</button>
              ${safeUrl ? `<a class="ep-ext-link" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">Register</a>` : ""}
            </div>
          </article>
        `;
      })
      .join("");

    $("ep-programs-grid").querySelectorAll("[data-jump-date]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedDateStr = btn.dataset.jumpDate;
        cursorDate = parseIsoDate(selectedDateStr);
        setTab("events", true);
        setView("month");
        showToast(`Showing schedule for ${selectedDateStr}.`);
      });
    });
  }

  function loadQa() {
    try {
      const raw = localStorage.getItem(QA_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      qaItems = Array.isArray(parsed) && parsed.length ? parsed : [...DEFAULT_QA];
    } catch (_) {
      qaItems = [...DEFAULT_QA];
    }
  }

  function saveQa() {
    try {
      localStorage.setItem(QA_STORAGE_KEY, JSON.stringify(qaItems));
    } catch (_) {}
  }

  function renderQa() {
    const filter = $("ep-qa-filter")?.value || "all";
    const visible = filter === "all" ? qaItems : qaItems.filter((item) => item.topic === filter);
    $("ep-qa-count").textContent = `${visible.length} ${visible.length === 1 ? "post" : "posts"}`;

    $("ep-qa-list").innerHTML = visible
      .map(
        (item) => `
          <article class="ep-qa-item">
            <div class="ep-qa-meta">
              <span><strong>Anonymous Resident</strong> · ${escapeHtml(item.topic)}</span>
              <div style="display:flex;align-items:center;gap:8px;">
                <span>${escapeHtml(item.createdAt)}</span>
                <button type="button" class="ep-qa-flag" data-qa-flag="${escapeHtml(item.id)}">${item.flagged ? "Flagged" : "Flag"}</button>
              </div>
            </div>
            <div>${escapeHtml(item.question)}</div>
            ${item.officialReply ? `<div class="ep-qa-reply"><strong>Barangay Official:</strong> ${escapeHtml(item.officialReply)}</div>` : ""}
          </article>
        `
      )
      .join("");

    $("ep-qa-list").querySelectorAll("[data-qa-flag]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.qaFlag;
        qaItems = qaItems.map((q) => (q.id === id ? { ...q, flagged: !q.flagged } : q));
        saveQa();
        renderQa();
        showToast("Updated Q&A report flag.");
      });
    });
  }

  function hydrateEmblemFallbacks() {
    const kbImg = $("ep-kb-emblem");
    const bpImg = $("ep-bp-emblem");
    const candidates = [
      "../../assets/bagong-pilipinas.png",
      "../../assets/bagong_pilipinas.png",
      "../../assets/bp-logo.png",
      "../assets/bagong-pilipinas.png",
    ];
    if (bpImg) {
      let idx = 0;
      bpImg.onerror = () => {
        idx += 1;
        if (idx < candidates.length) {
          bpImg.style.display = "";
          bpImg.src = candidates[idx];
        } else {
          bpImg.style.display = "none";
        }
      };
    }
    if (kbImg) {
      const kbCandidates = ["../../assets/kb-logo.png", "../../assets/logo.png", "../assets/kb-logo.png"];
      let kIdx = 0;
      kbImg.onerror = () => {
        kIdx += 1;
        if (kIdx < kbCandidates.length) {
          kbImg.style.display = "";
          kbImg.src = kbCandidates[kIdx];
        } else {
          kbImg.style.display = "none";
        }
      };
    }
  }

  function hydrateUserChip() {
    try {
      const raw = localStorage.getItem("kb_user") || sessionStorage.getItem("kb_user");
      const user = raw ? JSON.parse(raw) : null;
      if (!user) return;
      const name = user.full_name || user.first_name || "Resident";
      $("ep-user-name").textContent = name;

      const verified = Boolean(user.is_verified || user.status === "verified");
      const scope = user.street_purok || user.barangay_name || "";
      $("ep-user-meta").textContent = verified
        ? `(${scope ? `${scope} · ` : ""}Verified Resident)`
        : "(Pending Verification)";

      const brgyLogo = user.barangay_logo_url || localStorage.getItem("kb_barangay_logo_url") || "";
      if (brgyLogo) {
        const logoImg = $("ep-barangay-logo");
        const logoFallback = $("ep-barangay-logo-fallback");
        logoImg.src = brgyLogo.startsWith("http") ? brgyLogo : `${API_ORIGIN}${brgyLogo}`;
        logoImg.hidden = false;
        logoFallback.classList.remove("is-visible");
        logoImg.onerror = () => {
          logoImg.hidden = true;
          logoFallback.classList.add("is-visible");
        };
      }

      const img = $("ep-user-avatar-img");
      const initialsEl = $("ep-user-avatar-initials");
      const parts = name.trim().split(/\s+/);
      const initials =
        parts.length > 1 ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase() : name.slice(0, 2).toUpperCase();

      if (user.avatar_url) {
        img.src = user.avatar_url.startsWith("http") ? user.avatar_url : `${API_ORIGIN}${user.avatar_url}`;
        img.hidden = false;
        initialsEl.hidden = true;
        img.onerror = () => {
          img.hidden = true;
          initialsEl.hidden = false;
          initialsEl.textContent = initials;
        };
      } else {
        img.hidden = true;
        initialsEl.hidden = false;
        initialsEl.textContent = initials;
      }
    } catch (_) {}
  }

  function bindEvents() {
    document.querySelectorAll("[data-ep-tab]").forEach((btn) => {
      btn.addEventListener("click", () => setTab(btn.dataset.epTab, true));
    });
    document.querySelectorAll("[data-ep-view]").forEach((btn) => {
      btn.addEventListener("click", () => setView(btn.dataset.epView));
    });

    $("ep-avatar-btn")?.addEventListener("click", () => {
      window.location.href = "../../index.html#residents";
    });

    $("ep-prev-btn").addEventListener("click", () => shiftPeriod(-1));
    $("ep-next-btn").addEventListener("click", () => shiftPeriod(1));
    $("ep-today-btn").addEventListener("click", () => {
      cursorDate = new Date();
      selectedDateStr = toIsoDate(cursorDate);
      renderCalendar();
    });

    $("ep-event-category").addEventListener("change", renderCalendar);
    $("ep-event-status").addEventListener("change", renderCalendar);
    $("ep-saved-only-btn").addEventListener("click", () => {
      savedOnlyFilter = !savedOnlyFilter;
      updateSavedButtonLabel();
      renderCalendar();
    });
    $("ep-next-event-btn").addEventListener("click", jumpToNextEvent);

    $("ep-program-search").addEventListener("input", renderPrograms);
    $("ep-program-category").addEventListener("change", renderPrograms);
    $("ep-program-status").addEventListener("change", renderPrograms);

    $("ep-qa-filter").addEventListener("change", renderQa);

    $("ep-qa-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const topic = $("ep-qa-topic").value;
      const question = $("ep-qa-input").value.trim();
      if (!question) return;

      const entry = {
        id: `qa-${Date.now()}`,
        topic,
        question,
        createdAt: toIsoDate(new Date()),
        flagged: false,
        officialReply: "",
      };

      try {
        await fetch(`${API_ORIGIN}/api/community/qa`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ topic, question, is_anonymous: true }),
        });
      } catch (_) {}

      qaItems.unshift(entry);
      saveQa();
      renderQa();
      $("ep-qa-input").value = "";
      showToast("Posted anonymously for public Q&A.");
    });
  }

  function init() {
    const params = new URLSearchParams(window.location.search);
    const initialTab = params.get("tab") === "programs" ? "programs" : "events";
    hydrateEmblemFallbacks();
    hydrateUserChip();
    loadSavedEvents();
    loadQa();
    bindEvents();
    setTab(initialTab, false);
    renderCalendar();
    renderPrograms();
    renderQa();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();