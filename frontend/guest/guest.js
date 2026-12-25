const landingData = {
  features: [
    {
      variant: "ai",
      image: "shared/assets/visual8.jpeg",
      imageAlt: "24/7 Autonomous AI Assistant with Philippine shield",
      title: "24/7 Autonomous AI Assistant",
      desc: "Answers FAQs on fees, requirements, and operating hours in Tagalog, English, and Taglish 24/7 — even when officials are logged out.",
    },
    {
      variant: "tracker",
      image: "shared/assets/visual9.jpeg",
      imageAlt: "Shopee-Style Document Tracker 5-step flow and QR pass",
      title: "Shopee-Style Document Tracker",
      desc: "Real-time 5-step tracking (Submitted → Verified → Signed → Ready for Pickup → Released). Guards against online scams with OTC cash only.",
    },
    {
      variant: "dispatch",
      image: "shared/assets/visual10.jpeg",
      imageAlt: "Incident map pin, dispatch map, and Tanod badge",
      title: "Incident & Emergency Dispatch",
      desc: "Drop map pins, attach photos, and dispatch Tanod/crew. Supports offline drafting in weak-signal areas with before-and-after resolution verification.",
    },
    {
      variant: "rbac",
      image: "shared/assets/visual11.jpeg",
      imageAlt: "2FA key and lock with Captain, Secretary, Treasurer, and Tanod shields",
      title: "Role-Based Access & Mandatory 2FA",
      desc: "Strict RBAC with 2FA/OTP login for Captain, Secretary, Treasurer, and Tanod. Auto-locks idle shared PCs to protect resident records.",
    },
    {
      variant: "lupon",
      image: "shared/assets/visual12.jpeg",
      imageAlt: "Lupon gavel, shield, and locked case folder",
      title: "Confidential Lupon & Blotter Desk",
      desc: "PD 1508 compliant Katarungang Pambarangay workflow. Private case tracking, hearing schedulers, and restricted access for authorized members.",
    },
    {
      variant: "audit",
      image: "shared/assets/visual13.jpeg",
      imageAlt: "RA 10173 locked shield, verified shield, and audit log rows",
      title: "RA 10173 Security & Audit Logs",
      desc: "Full Data Privacy Act compliance with read-only, tamper-proof audit trails tracking every document print, view, or action across the platform.",
    },
  ],
  services: [
    {
      icon: `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
          <polyline points="14 2 14 8 20 8"></polyline>
          <line x1="8" y1="13" x2="16" y2="13"></line>
          <line x1="8" y1="17" x2="13" y2="17"></line>
        </svg>
      `,
      title: "Document & Clearance Center",
      tag: "OTC Cash Only • Quick Print",
      items: [
        "Barangay Clearance",
        "Certificate of Indigency",
        "Certificate of Residency",
        "Business Clearance",
        "First-Time Jobseeker Certificate",
        "Digital Barangay ID",
      ],
      image: "shared/assets/visual14.png",
      imageAlt: "Live Document Queue and QR clearance pass preview",
    },
    {
      icon: `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
          <circle cx="12" cy="11" r="2"></circle>
        </svg>
      `,
      title: "Incident & Peace & Order Desk",
      tag: "GPS Map • Tanod Dispatch",
      items: [
        "Hazard & Infrastructure Reporting",
        "Tanod Emergency SOS Dispatch",
        "Offline Incident Drafting",
        "Before & After Photo Proof",
        "Reopen Ticket Support",
      ],
      image: "shared/assets/visual15.png",
      imageAlt: "GPS hazard map, Hazard Category, and Dispatch Priority preview",
    },
    {
      icon: `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 3v18"></path>
          <path d="M5 7h14"></path>
          <path d="M5 7l-2 6h4l-2-6z"></path>
          <path d="M19 7l-2 6h4l-2-6z"></path>
          <path d="M8 21h8"></path>
        </svg>
      `,
      title: "Lupon Mediation & Blotter System",
      tag: "PD 1508 • Strictly Confidential",
      items: [
        "Confidential Case Filing",
        "Complainant & Respondent Records",
        "Mediation Hearing Scheduler",
        "Summons & Case History",
        "Katarungang Pambarangay Tracker",
      ],
      image: "shared/assets/visual16.png",
      imageAlt: "Case Hearing schedule and Mediation Outcome preview",
    },
    {
      icon: `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="3" y="7" width="18" height="13" rx="2"></rect>
          <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
          <line x1="12" y1="11" x2="12" y2="16"></line>
          <line x1="9.5" y1="13.5" x2="14.5" y2="13.5"></line>
        </svg>
      `,
      title: "Health Center, Ayuda & Bookings",
      tag: "Social Services • Resources",
      items: [
        "Free Medicine Inventory Tracking",
        "Senior / PWD Ayuda Payout Roster",
        "Health Center Checkup Booking",
        "Covered Court & Table/Tent Scheduling",
      ],
      image: "shared/assets/visual17.png",
      imageAlt: "Live Medicine Inventory and Booking Preview",
    },
  ],
  whyUs: [
    {
      icon: `
        <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="34" height="34" rx="10" fill="#133d3a"/>
          <circle cx="24.5" cy="14.5" r="5.5" fill="#fbbf24"/>
          <text x="24.5" y="16.8" text-anchor="middle" font-size="6.8" font-weight="800" fill="#78350f">$</text>
          <path d="M10.5 23.5c0-3.2 2.7-5.5 6-5.5s6 2.3 6 5.5v4.5h-12v-4.5z" fill="#34d399"/>
          <circle cx="16.5" cy="15.5" r="3.4" fill="#6ee7b7"/>
        </svg>
      `,
      tone: "gold",
      title: "Zero Upfront Cost & Free Setup",
      desc: "No expensive software licenses or initial investment. Access standard features completely free, tailored to LGU budgets.",
    },
    {
      icon: `
        <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="34" height="34" rx="10" fill="#103838"/>
          <path d="M18.5 7.5L9.5 21.5h7.2l-1.2 11 12.2-15.2h-7.4l3.2-9.8z" fill="#fbbf24"/>
          <rect x="20.5" y="21.5" width="12.5" height="9" rx="2.2" fill="#38bdf8"/>
          <path d="M26.7 23.8v2.4l1.8 1" stroke="#0f172a" stroke-width="1.6" stroke-linecap="round"/>
        </svg>
      `,
      tone: "",
      title: "48-Hour Rapid Deployment",
      desc: "Get your barangay live in under 48 hours. Ready-to-use cloud templates with pre-configured ordinances, fees, and services.",
    },
    {
      icon: `
        <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="34" height="34" rx="10" fill="#123a46"/>
          <rect x="10.5" y="14.5" width="17" height="12.5" rx="3.5" fill="#e2e8f0"/>
          <path d="M19 10.5v4" stroke="#94a3b8" stroke-width="2.2" stroke-linecap="round"/>
          <circle cx="15.5" cy="20.5" r="1.7" fill="#0f172a"/>
          <circle cx="22.5" cy="20.5" r="1.7" fill="#0f172a"/>
          <rect x="25.5" y="9.5" width="8.5" height="7.5" rx="2" fill="#38bdf8"/>
          <text x="29.75" y="15.1" text-anchor="middle" font-size="5.3" font-weight="800" fill="#06202a">AI</text>
        </svg>
      `,
      tone: "blue",
      title: "24/7 Autonomous AI Assistant",
      desc: "Answers resident questions in Taglish, Tagalog, and English 24/7, routing documents and emergency SOS even when officials are offline.",
    },
    {
      icon: `
        <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="34" height="34" rx="10" fill="#103b37"/>
          <rect x="8.5" y="11.5" width="16.5" height="10.5" rx="2.2" fill="#4ade80"/>
          <circle cx="16.75" cy="16.75" r="2.6" fill="#14532d"/>
          <path d="M26.5 17.5l6.5 2.6v5.4c0 4.2-3 7.2-6.5 8.6-3.5-1.4-6.5-4.4-6.5-8.6v-5.4l6.5-2.6z" fill="#38bdf8"/>
          <path d="M24 25.5l1.8 1.8 3.4-3.6" stroke="#06202a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      `,
      tone: "",
      title: "Anti-Scam OTC Cash Safety",
      desc: "Strict Over-the-Counter (OTC) cash policy with official receipt (OR) logging at Window 1. Zero online payment scam risks.",
    },
    {
      icon: `
        <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="34" height="34" rx="10" fill="#103838"/>
          <path d="M13 26.5h14.5a5.5 5.5 0 0 0 .8-10.9A7.5 7.5 0 0 0 13.8 14a5 5 0 0 0-.8 9.9V26.5z" fill="#f8fafc"/>
          <path d="M9.5 10.5l21 19.5" stroke="#fb7185" stroke-width="3.2" stroke-linecap="round"/>
        </svg>
      `,
      tone: "blue",
      title: "Offline-First Resilience",
      desc: "Incident reporting and field updates work offline with local storage, auto-syncing as soon as mobile data or Wi-Fi returns.",
    },
    {
      icon: `
        <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="34" height="34" rx="10" fill="#103b37"/>
          <circle cx="20" cy="20" r="10.2" fill="#f59e0b"/>
          <circle cx="20" cy="20" r="7.2" fill="#fef08a"/>
          <path d="M16.2 20.2l2.6 2.6 5.2-5.4" stroke="#b45309" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      `,
      tone: "gold",
      title: "RA 10173 & PD 1508 Compliant",
      desc: "Full Data Privacy Act compliance with read-only audit logging, 2FA security, and confidential Katarungang Pambarangay case vaults.",
    },
  ],
};

function renderCards(id, items, fn) {
  const el = document.getElementById(id);
  if (!el) return;
  el.innerHTML = items.map(fn).join("");
}

window.initGuestPage = function () {
  renderCards(
    "features-grid",
    landingData.features,
    (f) => `
      <div class="feature-card feature-card--visual feature-card--${f.variant}">
        <img
          class="feature-card-bg-art"
          src="${f.image}"
          alt="${f.imageAlt}"
          loading="lazy"
          onerror="this.style.display='none'"
        />
        <div class="feature-card-content">
          <h3>${f.title}</h3>
          <p>${f.desc}</p>
        </div>
      </div>
    `
  );

  renderCards(
    "services-grid",
    landingData.services,
    (s) => `
      <div class="service-4-card">
        <div class="s4-head">
          <div class="s4-icon">${s.icon}</div>
          <h3>${s.title}</h3>
        </div>
        <span class="s4-tag">${s.tag}</span>
        <ul class="s4-list">
          ${s.items.map((i) => `<li>${i}</li>`).join("")}
        </ul>
        <div class="s4-preview-visual">
          <img
            src="${s.image}"
            alt="${s.imageAlt}"
            loading="lazy"
            onerror="this.style.display='none'"
          />
        </div>
      </div>
    `
  );

  renderCards(
    "why-grid",
    landingData.whyUs,
    (w) => `
      <div class="why-card">
        <div class="why-card-head">
          <div class="why-icon ${w.tone}">${w.icon}</div>
          <h3>${w.title}</h3>
        </div>
        <p>${w.desc}</p>
      </div>
    `
  );
};