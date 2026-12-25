(function () {
  const STEPS = ["Submitted", "Verified", "Signed", "Pickup (OTC)", "Released"];

  const INITIAL_STATE = () => ({
    docs: [
      {
        id: "BSI-REQ-2026-104",
        type: "Barangay Clearance",
        purpose: "Local Employment",
        pickupDate: "2026-12-29",
        stepIndex: 1,
      },
    ],
    incidents: [
      {
        id: "BSI-INC-2026-019",
        category: "Broken Streetlight",
        priority: "Normal",
        location: "Purok 2, near Covered Court",
        note: "Lamp post flickering at night along the pedestrian lane.",
        status: "Assigned to Tanod",
      },
    ],
    bookings: [
      {
        id: "BSI-BK-2026-007",
        facility: "Barangay Covered Court",
        date: "2027-01-05",
        slot: "8:00 AM – 12:00 PM",
        purpose: "Purok 3 Youth Basketball Clinic",
        status: "Pending Approval",
      },
    ],
    health: [
      {
        badge: "HEALTH",
        title: "Free Medical & Dental Mission",
        date: "Jan 10, 2027 • 8:00 AM – 3:00 PM",
        body: "Barangay Covered Court. Bring 1 valid government ID.",
      },
      {
        badge: "VACCINATION",
        title: "Infant & Child Immunization",
        date: "Every Wednesday • 9:00 AM – 12:00 PM",
        body: "Barangay Health Center. Bring baby book / immunization card.",
      },
      {
        badge: "AYUDA",
        title: "Senior Citizen Cash Grant",
        date: "Jan 14, 2027 • 9:00 AM – 4:00 PM",
        body: "Batch A (Purok 1–3) morning, Batch B (Purok 4–6) afternoon. Strict OTC verification.",
      },
    ],
    news: [
      {
        badge: "TRANSPARENCY",
        title: "Q4 2026 Barangay Budget Report",
        date: "Posted Dec 20, 2026",
        cover: "shared/assets/news-budget.jpg",
        body: "Summary of infrastructure, health, and calamity fund allocations available for public viewing.",
      },
      {
        badge: "ADVISORY",
        title: "Holiday Office Schedule",
        date: "Posted Dec 24, 2026",
        cover: "shared/assets/news-holiday.jpg",
        body: "Barangay Hall Desk is closed on Dec 30 & Jan 1. 24/7 AI Assistant remains online for inquiries.",
      },
      {
        badge: "ORDINANCE",
        title: "Curfew & Waste Segregation Reminder",
        date: "Posted Dec 15, 2026",
        cover: "shared/assets/news-ordinance.jpg",
        body: "Biodegradable pickup: Mon/Wed/Fri. Non-biodegradable: Tue/Thu. Thank you for cooperating.",
      },
    ],
    messages: [
      {
        sender: "bot",
        text: "Magandang araw! Ako ang 24/7 AI Assistant ng Barangay San Isidro (Demo). Pwede kang magtanong tungkol sa clearance fees, requirements, facility booking, o office hours.",
      },
    ],
  });

  let state = INITIAL_STATE();
  let activeNewsFilter = "ALL";

  function getAiReply(qRaw) {
    const q = qRaw.toLowerCase();
    if (q.includes("gcash") || q.includes("maya") || q.includes("online") || q.includes("bayad")) {
      return "Hindi po kami tumatanggap ng GCash, Maya, o online bank transfer para maiwasan ang scam. Over-the-Counter (OTC) cash payment lang po sa Window 1 upon pickup with Official Receipt (OR).";
    }
    if (q.includes("clearance") || q.includes("magkano") || q.includes("fee")) {
      return "Ang Barangay Clearance ay ₱50 (OTC cash). Magdala ng 1 valid ID. Pwedeng mag-request sa 'Document Requests' tab at i-track sa 5-step tracker.";
    }
    if (q.includes("indigency")) {
      return "Libre po (₱0) ang Certificate of Indigency. Requirements: valid ID at malinaw na purpose (hal. scholarship, medical, o financial assistance).";
    }
    if (q.includes("court") || q.includes("book") || q.includes("facility")) {
      return "Pumunta lang sa 'Facility Booking' tab, piliin ang Covered Court o Multi-Purpose Hall, ilagay ang petsa at time slot, at maghintay ng approval notice.";
    }
    if (q.includes("oras") || q.includes("open") || q.includes("office") || q.includes("bukas")) {
      return "Bukas ang Barangay Hall Lunes–Biyernes, 8:00 AM – 5:00 PM. Kapag sarado o holiday, active ako 24/7 para sumagot sa mga tanong.";
    }
    return "Salamat sa tanong! Subukan ang quick buttons sa itaas (hal. 'Clearance fee?', 'GCash?', o 'Office hours?').";
  }

  function switchTab(tabName) {
    const root = document.getElementById("demo-root");
    if (!root) return;
    root.querySelectorAll(".gov-nav-item").forEach((b) =>
      b.classList.toggle("is-active", b.dataset.govTab === tabName)
    );
    root.querySelectorAll(".gov-panel").forEach((p) =>
      p.classList.toggle("is-active", p.dataset.govPanel === tabName)
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderDocs() {
    const kpi = document.getElementById("gov-kpi-docs");
    if (kpi) kpi.textContent = String(state.docs.length);
    const list = document.getElementById("gov-doc-list");
    if (!list) return;
    list.innerHTML = state.docs
      .map((doc) => {
        const stepsHtml = STEPS.map((label, i) => {
          const cls = i < doc.stepIndex ? "is-done" : i === doc.stepIndex ? "is-current" : "";
          return `<div class="gov-step ${cls}">${i + 1}. ${label}</div>`;
        }).join("");
        const done = doc.stepIndex >= STEPS.length - 1;
        return `
          <div class="gov-item">
            <div class="gov-item-head">
              <strong>${doc.type}</strong>
              <span class="gov-pill-blue">${doc.id}</span>
            </div>
            <p class="gov-item-meta">${doc.purpose} &bull; Pickup: ${doc.pickupDate}</p>
            <div class="gov-steps">${stepsHtml}</div>
            <button type="button" class="gov-btn-sm gov-btn-primary" data-adv-id="${doc.id}" ${done ? "disabled style='opacity:0.5;cursor:not-allowed;'" : ""}>
              ${done ? "Released (Complete)" : "Simulate Next Step →"}
            </button>
          </div>
        `;
      })
      .join("");

    list.querySelectorAll("[data-adv-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = state.docs.find((d) => d.id === btn.dataset.advId);
        if (target && target.stepIndex < STEPS.length - 1) {
          target.stepIndex += 1;
          renderDocs();
        }
      });
    });
  }

  function renderIncidents() {
    const kpi = document.getElementById("gov-kpi-incidents");
    if (kpi) kpi.textContent = String(state.incidents.length);
    const list = document.getElementById("gov-inc-list");
    if (!list) return;
    list.innerHTML = state.incidents
      .map(
        (inc) => `
        <div class="gov-item">
          <div class="gov-item-head">
            <strong>${inc.category}</strong>
            <span class="${inc.priority === "High" ? "gov-pill-red" : "gov-pill-blue"}">${inc.status}</span>
          </div>
          <p class="gov-item-meta">${inc.id} &bull; ${inc.location} &bull; Priority: ${inc.priority}</p>
          <p style="margin:0;font-size:0.84rem;color:#334155;">${inc.note}</p>
        </div>
      `
      )
      .join("");
  }

  function renderBookings() {
    const kpi = document.getElementById("gov-kpi-bookings");
    if (kpi) kpi.textContent = String(state.bookings.length);
    const list = document.getElementById("gov-book-list");
    if (!list) return;
    list.innerHTML = state.bookings
      .map(
        (b) => `
        <div class="gov-item">
          <div class="gov-item-head">
            <strong>${b.facility}</strong>
            <span class="gov-pill-green">${b.status}</span>
          </div>
          <p class="gov-item-meta">${b.id} &bull; ${b.date} &bull; ${b.slot}</p>
          <p style="margin:0;font-size:0.84rem;color:#334155;">${b.purpose}</p>
        </div>
      `
      )
      .join("");
  }

  function renderHomeNews() {
    const box = document.getElementById("gov-home-news-list");
    if (!box) return;
    const filtered =
      activeNewsFilter === "ALL"
        ? state.news
        : state.news.filter((n) => n.badge === activeNewsFilter);

    box.innerHTML = filtered
      .map(
        (n) => `
        <article class="gov-feed-card">
          <div class="gov-news-cover">
            <img src="${n.cover}" alt="${n.title}" onerror="this.style.display='none';" />
          </div>
          <div class="gov-news-body">
            <span class="gov-pill-blue">${n.badge}</span>
            <h4>${n.title}</h4>
            <p class="gov-item-meta">${n.date}</p>
            <p style="margin:0;font-size:0.82rem;color:#334155;line-height:1.4;">${n.body}</p>
          </div>
        </article>
      `
      )
      .join("");
  }

  function renderHomeEvents() {
    const box = document.getElementById("gov-home-events-list");
    if (!box) return;

    const bookingEvents = state.bookings.map((b) => ({
      title: `${b.facility} (${b.purpose})`,
      meta: `${b.date} • ${b.slot}`,
      tag: b.status,
      pill: "gov-pill-green",
    }));

    const scheduleEvents = state.health.map((h) => ({
      title: h.title,
      meta: h.date,
      tag: h.badge,
      pill: "gov-pill-blue",
    }));

    const all = [...scheduleEvents, ...bookingEvents];
    box.innerHTML = all
      .map(
        (ev) => `
        <div class="gov-event-row">
          <div>
            <strong>${ev.title}</strong>
            <span>${ev.meta}</span>
          </div>
          <span class="${ev.pill}">${ev.tag}</span>
        </div>
      `
      )
      .join("");
  }

  function renderCards(id, items) {
    const box = document.getElementById(id);
    if (!box) return;
    box.innerHTML = items
      .map(
        (it) => `
        <article class="gov-card ${it.cover ? "gov-card--news" : ""}">
          ${
            it.cover
              ? `<div class="gov-news-cover"><img src="${it.cover}" alt="${it.title}" onerror="this.style.display='none';" /></div>`
              : ""
          }
          <div class="${it.cover ? "gov-news-body" : ""}">
            <span class="gov-pill-blue">${it.badge}</span>
            <h3 style="margin-top:10px;">${it.title}</h3>
            <p class="gov-item-meta">${it.date}</p>
            <p style="margin:0;font-size:0.85rem;color:#334155;line-height:1.45;">${it.body}</p>
          </div>
        </article>
      `
      )
      .join("");
  }

  function renderChat() {
    const box = document.getElementById("gov-ai-messages");
    if (!box) return;
    box.innerHTML = state.messages
      .map((m) => `<div class="gov-msg ${m.sender === "bot" ? "gov-msg-bot" : "gov-msg-user"}">${m.text}</div>`)
      .join("");
    box.scrollTop = box.scrollHeight;
  }

  window.initDemoPage = function () {
    document.body.classList.add("demo-active-mode");

    const root = document.getElementById("demo-root");
    if (!root) return;

    root.querySelectorAll("[data-gov-tab]").forEach((btn) =>
      btn.addEventListener("click", () => switchTab(btn.dataset.govTab))
    );
    root.querySelectorAll("[data-gov-nav]").forEach((btn) =>
      btn.addEventListener("click", () => switchTab(btn.dataset.govNav))
    );

    root.querySelectorAll("[data-news-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeNewsFilter = btn.dataset.newsFilter;
        root.querySelectorAll("[data-news-filter]").forEach((b) =>
          b.classList.toggle("is-active", b === btn)
        );
        renderHomeNews();
      });
    });

    document.getElementById("demo-reset-btn")?.addEventListener("click", () => {
      state = INITIAL_STATE();
      activeNewsFilter = "ALL";
      root.querySelectorAll("[data-news-filter]").forEach((b) =>
        b.classList.toggle("is-active", b.dataset.newsFilter === "ALL")
      );
      renderDocs();
      renderIncidents();
      renderBookings();
      renderHomeNews();
      renderHomeEvents();
      renderCards("gov-health-list", state.health);
      renderCards("gov-news-list", state.news);
      renderChat();
    });

    document.getElementById("gov-doc-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      state.docs.unshift({
        id: `BSI-REQ-2026-${105 + state.docs.length}`,
        type: document.getElementById("gov-doc-type").value,
        purpose: document.getElementById("gov-doc-purpose").value.trim(),
        pickupDate: document.getElementById("gov-doc-date").value,
        stepIndex: 0,
      });
      e.target.reset();
      renderDocs();
    });

    document.getElementById("gov-inc-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      state.incidents.unshift({
        id: `BSI-INC-2026-0${20 + state.incidents.length}`,
        category: document.getElementById("gov-inc-category").value,
        priority: document.getElementById("gov-inc-priority").value,
        location: document.getElementById("gov-inc-location").value.trim(),
        note: document.getElementById("gov-inc-note").value.trim(),
        status: "Logged (Demo)",
      });
      e.target.reset();
      renderIncidents();
    });

    document.getElementById("gov-book-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      state.bookings.unshift({
        id: `BSI-BK-2026-0${10 + state.bookings.length}`,
        facility: document.getElementById("gov-book-facility").value,
        date: document.getElementById("gov-book-date").value,
        slot: document.getElementById("gov-book-slot").value,
        purpose: document.getElementById("gov-book-purpose").value.trim(),
        status: "Pending Approval",
      });
      e.target.reset();
      renderBookings();
      renderHomeEvents();
    });

    // Floating AI Chatbot toggle
    const aiWindow = document.getElementById("gov-ai-window");
    const aiToggle = document.getElementById("gov-ai-toggle");
    const aiClose = document.getElementById("gov-ai-close");

    aiToggle?.addEventListener("click", () => {
      const open = aiWindow.classList.toggle("is-open");
      aiWindow.setAttribute("aria-hidden", String(!open));
      if (open) {
        setTimeout(() => document.getElementById("gov-ai-input")?.focus(), 100);
      }
    });

    aiClose?.addEventListener("click", () => {
      aiWindow.classList.remove("is-open");
      aiWindow.setAttribute("aria-hidden", "true");
    });

    const sendAi = (text) => {
      const clean = text.trim();
      if (!clean) return;
      state.messages.push({ sender: "user", text: clean });
      state.messages.push({ sender: "bot", text: getAiReply(clean) });
      renderChat();
    };

    root.querySelectorAll("[data-ai-prompt]").forEach((btn) =>
      btn.addEventListener("click", () => sendAi(btn.dataset.aiPrompt))
    );

    document.getElementById("gov-ai-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.getElementById("gov-ai-input");
      sendAi(input.value);
      input.value = "";
    });

    renderDocs();
    renderIncidents();
    renderBookings();
    renderHomeNews();
    renderHomeEvents();
    renderCards("gov-health-list", state.health);
    renderCards("gov-news-list", state.news);
    renderChat();
  };
})();