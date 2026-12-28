(function () {
  const API_BASE = "http://127.0.0.1:8000/api";
  const TOKEN_KEY = "kb_access_token";
  const USER_KEY = "kb_user";
  const REMEMBER_KEY = "kb_remember_device";

  const PSGC_BASE = "https://psgc.cloud/api";

  const FALLBACK_LOCATIONS = {
    "Region IV-A (CALABARZON)": {
      Laguna: {
        "San Pablo City": {
          zip: "4000",
          barangays: [
            "Brgy. San Diego",
            "Brgy. Del Remedio",
            "Brgy. San Lucas 1",
            "Brgy. San Lucas 2",
            "Brgy. Sta. Elena",
            "Brgy. Concepcion",
            "Brgy. San Roque",
            "Brgy. San Rafael",
          ],
        },
        "Cabuyao City": {
          zip: "4025",
          barangays: [
            "Brgy. Banaybanay",
            "Brgy. Banlic",
            "Brgy. Bigaa",
            "Brgy. Marinig",
            "Brgy. Pulo",
          ],
        },
        "Calamba City": {
          zip: "4027",
          barangays: [
            "Brgy. Halang",
            "Brgy. Parian",
            "Brgy. Real",
            "Brgy. Turbina",
          ],
        },
      },
      Batangas: {
        "Tanauan City": {
          zip: "4232",
          barangays: [
            "Brgy. Poblacion Barangay 1",
            "Brgy. Poblacion Barangay 2",
            "Brgy. Darasa",
            "Brgy. Pagaspas",
          ],
        },
        "Lipa City": {
          zip: "4217",
          barangays: [
            "Brgy. Balintawak",
            "Brgy. Marawoy",
            "Brgy. Sabang",
          ],
        },
      },
      Rizal: {
        Cainta: {
          zip: "1900",
          barangays: [
            "Brgy. San Isidro",
            "Brgy. San Juan",
            "Brgy. Santo Domingo",
            "Brgy. Santa Rosa",
          ],
        },
      },
    },
    "NCR (National Capital Region)": {
      "Metro Manila": {
        "Quezon City": {
          zip: "1100",
          barangays: [
            "Brgy. Bagumbayan",
            "Brgy. Commonwealth",
            "Brgy. Diliman",
            "Brgy. Project 4",
          ],
        },
        Manila: {
          zip: "1000",
          barangays: [
            "Brgy. 659",
            "Brgy. Ermita",
            "Brgy. Malate",
            "Brgy. Sampaloc",
          ],
        },
      },
    },
  };

  const LEGAL_DOCS = {
    privacy: {
      title: "RA 10173 — Data Privacy Act Notice",
      url: "https://privacy.gov.ph/data-privacy-act/",
      html: "<p>KaBarangay collects your name, contact details, and barangay address to process resident accounts, document requests, blotter/mediation records, and community advisories in accordance with Republic Act No. 10173 (Data Privacy Act of 2012).</p><p>You may update optional profile fields and complete ID verification after signing in.</p>",
    },
    terms: {
      title: "KaBarangay Terms & Conditions",
      url: "https://www.officialgazette.gov.ph/2012/08/15/republic-act-no-10173/",
      html: "<p>By creating an account, you agree to submit accurate resident information and use barangay services lawfully. Document payments follow your barangay's official over-the-counter cash workflow unless otherwise announced.</p><p>Administrative actions and account changes are audit-logged for resident safety.</p>",
    },
  };

  const psgcCache = {
    regions: null,
    provincesByRegion: new Map(),
    citiesByScope: new Map(),
    barangaysByCity: new Map(),
  };

  const $ = (id) => document.getElementById(id);

  function normalizeSuffix(raw) {
    const val = String(raw || "").trim();
    if (!val) return null;
    const map = {
      jr: "Jr.",
      "jr.": "Jr.",
      sr: "Sr.",
      "sr.": "Sr.",
      ii: "II",
      iii: "III",
      iv: "IV",
      v: "V",
    };
    return map[val.toLowerCase()] || val.slice(0, 16);
  }

  function formatUserFullName(user) {
    if (!user) return "";
    return [
      user.first_name,
      user.middle_name,
      user.last_name,
      normalizeSuffix(user.suffix),
    ]
      .map((part) => String(part || "").trim())
      .filter(Boolean)
      .join(" ");
  }

  function normalizePhMobile(raw) {
    const digits = String(raw || "").replace(/\D/g, "");
    if (/^639\d{9}$/.test(digits)) return `0${digits.slice(2)}`;
    if (/^09\d{9}$/.test(digits)) return digits;
    if (/^9\d{9}$/.test(digits)) return `0${digits}`;
    return digits;
  }

  function showMessage(el, text) {
    if (!el) return;
    el.textContent = text;
    el.hidden = !text;
  }

  function feedback(type, message) {
    showMessage($("su-error"), type === "error" ? message : "");
    showMessage($("su-success"), type === "success" ? message : "");
  }

  function extractApiError(data, fallback) {
    if (!data) return fallback;
    if (typeof data.detail === "string") return data.detail;
    if (Array.isArray(data.detail) && data.detail.length) {
      return data.detail
        .map((err) => {
          const loc = Array.isArray(err?.loc) ? err.loc[err.loc.length - 1] : "";
          const msg = err?.msg || err?.message || "Invalid input.";
          return loc ? `${loc}: ${msg}` : msg;
        })
        .join(" ");
    }
    return data.message || fallback;
  }

  async function postJson(path, payload) {
    let res;
    try {
      res = await fetch(`${API_BASE}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch (_) {
      throw new Error(
        "Unable to reach the KaBarangay server. Ensure FastAPI is running on http://127.0.0.1:8000."
      );
    }

    let data = null;
    try {
      data = await res.json();
    } catch (_) {}

    if (!res.ok) {
      const err = new Error(extractApiError(data, `Request failed (${res.status}).`));
      err.status = res.status;
      err.data = data;
      throw err;
    }

    return data;
  }

  function getStorage(persistent) {
    return persistent ? localStorage : sessionStorage;
  }

  function getActiveSessionStorage() {
    try {
      if (localStorage.getItem(TOKEN_KEY)) return localStorage;
      if (sessionStorage.getItem(TOKEN_KEY)) return sessionStorage;
    } catch (_) {}
    return null;
  }

  function hasRememberedDevice() {
    try {
      return localStorage.getItem(REMEMBER_KEY) === "1";
    } catch (_) {
      return false;
    }
  }

  function getAccessToken() {
    try {
      return (
        localStorage.getItem(TOKEN_KEY) ||
        sessionStorage.getItem(TOKEN_KEY) ||
        ""
      );
    } catch (_) {
      return "";
    }
  }

  function getCachedUser() {
    try {
      const raw =
        localStorage.getItem(USER_KEY) ||
        sessionStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function setCachedUser(user) {
    if (!user) return;
    const target = getActiveSessionStorage() || (hasRememberedDevice() ? localStorage : sessionStorage);
    try {
      target.setItem(USER_KEY, JSON.stringify(user));
    } catch (_) {}
    window.kbCurrentUser = user;
  }

  function saveSession(loginData, rememberDevice = false) {
    const persistent = Boolean(rememberDevice);
    const target = getStorage(persistent);
    const other = getStorage(!persistent);
    try {
      other.removeItem(TOKEN_KEY);
      other.removeItem(USER_KEY);

      if (persistent) {
        localStorage.setItem(REMEMBER_KEY, "1");
      } else {
        localStorage.removeItem(REMEMBER_KEY);
      }

      if (loginData?.access_token) {
        target.setItem(TOKEN_KEY, loginData.access_token);
      }
      if (loginData?.user) {
        target.setItem(USER_KEY, JSON.stringify(loginData.user));
        window.kbCurrentUser = loginData.user;
      }
    } catch (_) {}
  }

  function clearSession() {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      localStorage.removeItem(REMEMBER_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(USER_KEY);
    } catch (_) {}
    window.kbCurrentUser = null;
  }

  async function fetchCurrentUserProfile() {
    const token = getAccessToken();
    if (!token) return null;

    let res;
    try {
      res = await fetch(`${API_BASE}/users/me`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
    } catch (_) {
      return getCachedUser();
    }

    if (res.status === 401 || res.status === 403) {
      clearSession();
      return null;
    }

    if (!res.ok) {
      return getCachedUser();
    }

    const user = await res.json();
    setCachedUser(user);
    return user;
  }

  window.kbAuth = {
    apiBase: API_BASE,
    getToken: getAccessToken,
    getUser: getCachedUser,
    setUser: setCachedUser,
    isRemembered: hasRememberedDevice,
    formatFullName: formatUserFullName,
    clearSession,
    restoreSession: fetchCurrentUserProfile,
    refreshUser: fetchCurrentUserProfile,
    logout(redirectHash = "auth/login") {
      clearSession();
      document.body.classList.add("auth-active-mode");
      location.hash = redirectHash;
    },
  };

  function slugify(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }

  function setEyeState(btn, input, isVisible) {
    if (!btn || !input) return;
    input.type = isVisible ? "text" : "password";
    btn.textContent = isVisible ? "Hide" : "Show";
    btn.setAttribute("aria-pressed", String(isVisible));
    btn.setAttribute("aria-label", isVisible ? "Hide password" : "Show password");
  }

  function isOfficialsMode() {
    const hash = location.hash || "";
    const query = hash.includes("?") ? hash.split("?")[1] : "";
    const params = new URLSearchParams(query);
    return (params.get("type") || "").toLowerCase() === "officials";
  }

  function applySignupRoleMode() {
    const officialMode = isOfficialsMode();
    const roleWrap = $("su-role-wrap");
    const roleSelect = $("su-role");
    const grid = $("signup-mobile-role-grid");
    const heading = $("signup-heading");
    const caption = $("signup-caption");
    const submitBtn = $("signup-submit-btn");

    if (heading) {
      heading.textContent = officialMode ? "Official Registration" : "Create Account";
    }
    if (caption) {
      caption.textContent = officialMode
        ? "2-step official sign up. Your account will be reviewed before approval."
        : "2-step resident sign up. ID verification and profile details later.";
    }
    if (submitBtn) {
      submitBtn.textContent = officialMode ? "Submit for Review" : "Create Account";
    }
    if (roleWrap) {
      roleWrap.hidden = !officialMode;
    }
    if (roleSelect) {
      roleSelect.required = officialMode;
      roleSelect.disabled = !officialMode;
    }
    if (grid) {
      grid.classList.toggle("two", officialMode);
    }
  }

  async function psgcFetch(path, cacheKey) {
    const storageKey = `kb_psgc_${cacheKey}`;
    try {
      const cached = sessionStorage.getItem(storageKey);
      if (cached) return JSON.parse(cached);
    } catch (_) {}

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(`${PSGC_BASE}${path}`, { signal: controller.signal });
      if (!res.ok) throw new Error(`PSGC ${res.status}`);
      const data = await res.json();
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(data));
      } catch (_) {}
      return data;
    } finally {
      clearTimeout(timeout);
    }
  }

  function normalizeList(raw) {
    const arr = Array.isArray(raw) ? raw : raw?.data || raw?.items || [];
    return arr
      .map((item) => ({
        code: String(
          item.code ??
            item.psgc_code ??
            item.psgcCode ??
            item.id ??
            item.name ??
            ""
        ).trim(),
        name: String(
          item.name ??
            item.regionName ??
            item.provinceName ??
            item.cityName ??
            item.municipalityName ??
            item.barangayName ??
            ""
        ).trim(),
        zip: item.zip_code ? String(item.zip_code) : "",
      }))
      .filter((x) => x.code && x.name)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  let signupLastFocus = null;
  let signupRedirectTimer = null;
  let loginRedirectTimer = null;
  let globalListenersBound = false;

  function setSignupStep(n) {
    const step1 = $("signup-step1");
    const step2 = $("signup-step2");
    const nextBtn = $("signup-next");
    const finalActions = $("signup-final-actions");
    const ind1 = $("signup-step1-indicator");
    const ind2 = $("signup-step2-indicator");

    if (step1) step1.hidden = n !== 1;
    if (step2) step2.hidden = n !== 2;
    if (nextBtn) nextBtn.hidden = n !== 1;
    if (finalActions) finalActions.hidden = n !== 2;
    ind1?.classList.toggle("active", n === 1);
    ind2?.classList.toggle("active", n === 2);
    feedback("", "");
  }

  function closeSignupOverlay(focusReturn) {
    const overlay = $("signup-overlay");
    if (signupRedirectTimer) {
      clearTimeout(signupRedirectTimer);
      signupRedirectTimer = null;
    }
    if (overlay) overlay.hidden = true;
    if (focusReturn) signupLastFocus?.focus();
  }

  function openLegalModal(docKey) {
    const doc = LEGAL_DOCS[docKey] || LEGAL_DOCS.privacy;
    const modal = $("legal-modal");
    const title = $("legal-title");
    const body = $("legal-body");
    const ext = $("legal-external-link");
    if (!modal) return;
    if (title) title.textContent = doc.title;
    if (body) body.innerHTML = doc.html;
    if (ext) ext.href = doc.url;
    modal.hidden = false;
  }

  function closeLegalModal() {
    const modal = $("legal-modal");
    if (modal) modal.hidden = true;
  }

  function teardownAuthView() {
    if (loginRedirectTimer) {
      clearTimeout(loginRedirectTimer);
      loginRedirectTimer = null;
    }
    closeLegalModal();
    closeSignupOverlay(false);
    document.body.classList.remove("auth-active-mode");
  }

  function goToLandingFallback() {
    teardownAuthView();
    if (typeof window.navigateTo === "function") {
      window.navigateTo("landing");
      return;
    }
    if (location.hash && location.hash !== "#") {
      history.replaceState(null, "", location.pathname + location.search);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
  }

  function goToLoginRoute(prefillEmail) {
    closeLegalModal();
    closeSignupOverlay(false);
    const suffixSelect = $("su-suffix");
    if (suffixSelect) suffixSelect.value = "";
    document.body.classList.add("auth-active-mode");
    if (location.hash !== "#auth/login") {
      location.hash = "auth/login";
    }
    const emailEl = $("auth-email");
    if (emailEl && prefillEmail) {
      emailEl.value = prefillEmail;
    }
    emailEl?.focus();
  }

  window.openSignupModal = function () {
    const overlay = $("signup-overlay");
    if (!overlay) return;
    document.body.classList.add("auth-active-mode");
    signupLastFocus = document.activeElement;
    overlay.hidden = false;
    setSignupStep(1);
    applySignupRoleMode();
    if (!location.hash.startsWith("#auth/signup")) {
      location.hash = "auth/signup";
    }
    $("signup-return")?.focus();
  };

  function validateFields(names) {
    const form = $("signup-form");
    if (!form) return false;
    const f = form.elements;
    for (const n of names) {
      const el = f.namedItem(n);
      if (!el || el.disabled) continue;
      if (!el.value.trim() || !el.checkValidity()) {
        feedback("error", `Please enter a valid ${n}.`);
        el.focus();
        return false;
      }
    }
    return true;
  }

  function initSignup() {
    const form = $("signup-form");
    if (!form || form.dataset.ready === "1") return;
    form.dataset.ready = "1";

    applySignupRoleMode();

    $("signup-return")?.addEventListener("click", () => goToLoginRoute());
    $("signup-signin")?.addEventListener("click", () => goToLoginRoute());
    $("signup-backdrop")?.addEventListener("click", () => goToLoginRoute());

    $("legal-close-btn")?.addEventListener("click", closeLegalModal);
    $("legal-backdrop")?.addEventListener("click", closeLegalModal);

    document.querySelectorAll("[data-legal-doc]").forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        openLegalModal(link.dataset.legalDoc);
      });
    });

    const emailEl = form.elements.namedItem("email");
    const confirmEmailEl = form.elements.namedItem("confirmEmail");
    const emailHint = $("su-email-hint");

    const pwEl = form.elements.namedItem("password");
    const confirmPwEl = form.elements.namedItem("confirmPassword");
    const pwHint = $("su-password-hint");

    function syncEmailMismatch() {
      const a = (emailEl?.value || "").trim().toLowerCase();
      const b = (confirmEmailEl?.value || "").trim().toLowerCase();
      const mismatch = Boolean(b) && a !== b;
      confirmEmailEl?.classList.toggle("is-mismatch", mismatch);
      if (emailHint) {
        emailHint.textContent = mismatch ? "Emails do not match." : "";
        emailHint.hidden = !mismatch;
      }
      return !mismatch;
    }

    function syncPasswordMismatch() {
      const a = pwEl?.value || "";
      const b = confirmPwEl?.value || "";
      const mismatch = Boolean(b) && a !== b;
      confirmPwEl?.closest(".signup-password")?.classList.toggle("is-mismatch", mismatch);
      if (pwHint) {
        pwHint.textContent = mismatch ? "Passwords do not match." : "";
        pwHint.hidden = !mismatch;
      }
      return !mismatch;
    }

    emailEl?.addEventListener("input", syncEmailMismatch);
    confirmEmailEl?.addEventListener("input", syncEmailMismatch);
    confirmEmailEl?.addEventListener("blur", syncEmailMismatch);

    pwEl?.addEventListener("input", syncPasswordMismatch);
    confirmPwEl?.addEventListener("input", syncPasswordMismatch);
    confirmPwEl?.addEventListener("blur", syncPasswordMismatch);

    $("signup-next")?.addEventListener("click", () => {
      const fieldsToCheck = [
        "firstName",
        "lastName",
        "mobile",
        "email",
        "confirmEmail",
        "password",
        "confirmPassword",
      ];
      if (isOfficialsMode()) fieldsToCheck.push("role");

      if (!validateFields(fieldsToCheck)) return;

      const f = form.elements;
      const mobileDigits = normalizePhMobile(f.namedItem("mobile").value);
      if (!/^09\d{9}$/.test(mobileDigits)) {
        return feedback(
          "error",
          "Enter a 10-digit Philippine mobile number beginning with 9."
        );
      }
      if (!syncEmailMismatch()) {
        confirmEmailEl?.focus();
        return feedback("error", "Email addresses do not match.");
      }
      if (pwEl.value.length < 8) {
        return feedback("error", "Password must be at least 8 characters.");
      }
      if (!syncPasswordMismatch()) {
        confirmPwEl?.focus();
        return feedback("error", "Passwords do not match.");
      }
      setSignupStep(2);
    });

    $("su-back-btn")?.addEventListener("click", () => setSignupStep(1));

    const search = $("su-barangay-search");
    const idInput = $("su-barangay-id");
    const popover = $("su-addr-popover");
    const filterInput = $("su-addr-filter");
    const list = $("su-barangay-list");
    const combo = document.querySelector(".su-combo");
    const tabs = Array.from(document.querySelectorAll(".su-addr-tab"));

    const state = {
      level: "region",
      isNCR: false,
      regionCode: "",
      regionName: "",
      provinceCode: "",
      provinceName: "",
      cityCode: "",
      cityName: "",
      barangayCode: "",
      barangayName: "",
      zip: "",
      source: "psgc",
      renderToken: 0,
    };

    function updateTabs() {
      tabs.forEach((tab) => {
        const lvl = tab.dataset.level;
        tab.classList.toggle("active", lvl === state.level);
        if (lvl === "region") tab.disabled = false;
        if (lvl === "province") tab.disabled = !state.regionCode || state.isNCR;
        if (lvl === "city") {
          tab.disabled = !state.regionCode || (!state.isNCR && !state.provinceCode);
        }
        if (lvl === "barangay") tab.disabled = !state.cityCode;
      });
    }

    function getFallbackOptions(level) {
      if (level === "region") {
        return Object.keys(FALLBACK_LOCATIONS).map((name) => ({
          code: `fb-reg-${slugify(name)}`,
          name,
          zip: "",
        }));
      }
      const regObj = FALLBACK_LOCATIONS[state.regionName] || {};
      if (level === "province") {
        return Object.keys(regObj).map((name) => ({
          code: `fb-prov-${slugify(name)}`,
          name,
          zip: "",
        }));
      }
      const provObj = regObj[state.provinceName] || {};
      if (level === "city") {
        return Object.entries(provObj).map(([name, info]) => ({
          code: `fb-city-${slugify(name)}`,
          name,
          zip: info.zip || "",
        }));
      }
      if (level === "barangay") {
        const cityObj = provObj[state.cityName];
        return (cityObj?.barangays || []).map((name) => ({
          code: `fb-bgy-${slugify(name)}`,
          name,
          zip: cityObj?.zip || "",
        }));
      }
      return [];
    }

    async function loadOptions(level) {
      if (level === "region") {
        if (!psgcCache.regions) {
          const raw = await psgcFetch("/regions", "regions");
          psgcCache.regions = normalizeList(raw);
        }
        return psgcCache.regions;
      }

      if (level === "province") {
        if (state.isNCR) return [];
        if (!psgcCache.provincesByRegion.has(state.regionCode)) {
          const raw = await psgcFetch(
            `/regions/${state.regionCode}/provinces`,
            `prov_${state.regionCode}`
          );
          psgcCache.provincesByRegion.set(state.regionCode, normalizeList(raw));
        }
        return psgcCache.provincesByRegion.get(state.regionCode);
      }

      if (level === "city") {
        const key = state.isNCR
          ? `ncr_${state.regionCode}`
          : `prov_${state.provinceCode}`;
        if (!psgcCache.citiesByScope.has(key)) {
          const [citiesRes, munsRes] = await Promise.allSettled([
            psgcFetch(
              state.isNCR
                ? `/regions/${state.regionCode}/cities`
                : `/provinces/${state.provinceCode}/cities`,
              `c_${key}`
            ),
            psgcFetch(
              state.isNCR
                ? `/regions/${state.regionCode}/municipalities`
                : `/provinces/${state.provinceCode}/municipalities`,
              `m_${key}`
            ),
          ]);

          const combined = [
            ...(citiesRes.status === "fulfilled" ? normalizeList(citiesRes.value) : []),
            ...(munsRes.status === "fulfilled" ? normalizeList(munsRes.value) : []),
          ];
          const deduped = Array.from(
            new Map(combined.map((x) => [x.code, x])).values()
          ).sort((a, b) => a.name.localeCompare(b.name));

          if (deduped.length) {
            psgcCache.citiesByScope.set(key, deduped);
          } else {
            const endpoint = state.isNCR
              ? `/regions/${state.regionCode}/cities-municipalities`
              : `/provinces/${state.provinceCode}/cities-municipalities`;
            const fallbackRaw = await psgcFetch(endpoint, `cm_${key}`);
            psgcCache.citiesByScope.set(key, normalizeList(fallbackRaw));
          }
        }
        return psgcCache.citiesByScope.get(key);
      }

      if (level === "barangay") {
        if (!psgcCache.barangaysByCity.has(state.cityCode)) {
          const raw = await psgcFetch(
            `/cities-municipalities/${state.cityCode}/barangays`,
            `bgy_${state.cityCode}`
          );
          psgcCache.barangaysByCity.set(state.cityCode, normalizeList(raw));
        }
        return psgcCache.barangaysByCity.get(state.cityCode);
      }

      return [];
    }

    async function renderLevelList() {
      if (!list) return;
      const token = ++state.renderToken;
      list.replaceChildren();
      const loadingLi = document.createElement("li");
      loadingLi.className = "su-addr-empty";
      loadingLi.textContent = `Loading ${state.level}s...`;
      list.append(loadingLi);

      const query = (filterInput?.value || "").trim().toLowerCase();
      let items = [];

      try {
        items = await loadOptions(state.level);
        state.source = "psgc";
      } catch (_) {
        items = getFallbackOptions(state.level);
        state.source = "fallback";
      }

      if (token !== state.renderToken) return;

      const filtered = items.filter((x) => x.name.toLowerCase().includes(query));
      list.replaceChildren();

      if (!filtered.length) {
        const emptyLi = document.createElement("li");
        emptyLi.className = "su-addr-empty";
        emptyLi.textContent =
          state.source === "fallback"
            ? "Offline sample list: no matches found"
            : "No matches found";
        list.append(emptyLi);
        return;
      }

      filtered.forEach((item) => {
        const li = document.createElement("li");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.setAttribute("role", "option");
        btn.textContent = item.name;
        const activeCode =
          state.level === "region"
            ? state.regionCode
            : state.level === "province"
            ? state.provinceCode
            : state.level === "city"
            ? state.cityCode
            : state.barangayCode;
        if (activeCode && activeCode === item.code) {
          btn.classList.add("is-selected");
        }
        btn.addEventListener("mousedown", (e) => e.preventDefault());
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          handleSelect(item);
        });
        li.append(btn);
        list.append(li);
      });
    }

    function setLevel(level, shouldFocusFilter = false) {
      state.level = level;
      updateTabs();
      if (filterInput) {
        filterInput.value = "";
        const label = level.charAt(0).toUpperCase() + level.slice(1);
        filterInput.placeholder = `Search ${label}...`;
      }
      renderLevelList();
      if (shouldFocusFilter) {
        requestAnimationFrame(() => filterInput?.focus({ preventScroll: true }));
      }
    }

    function openPopover() {
      if (!popover) return;
      popover.hidden = false;
      combo?.setAttribute("aria-expanded", "true");
      if (!state.regionCode) setLevel("region", true);
      else if (!state.isNCR && !state.provinceCode) setLevel("province", true);
      else if (!state.cityCode) setLevel("city", true);
      else setLevel("barangay", true);
    }

    function closePopover() {
      if (popover) popover.hidden = true;
      combo?.setAttribute("aria-expanded", "false");
    }

    function handleSelect(item) {
      if (state.level === "region") {
        state.regionCode = item.code;
        state.regionName = item.name;
        state.isNCR = /ncr|national capital/i.test(item.name);
        state.provinceCode = "";
        state.provinceName = state.isNCR ? "Metro Manila" : "";
        state.cityCode = "";
        state.cityName = "";
        state.barangayCode = "";
        state.barangayName = "";
        state.zip = "";
        if (idInput) idInput.value = "";
        setLevel(state.isNCR ? "city" : "province", true);
      } else if (state.level === "province") {
        state.provinceCode = item.code;
        state.provinceName = item.name;
        state.cityCode = "";
        state.cityName = "";
        state.barangayCode = "";
        state.barangayName = "";
        state.zip = "";
        if (idInput) idInput.value = "";
        setLevel("city", true);
      } else if (state.level === "city") {
        state.cityCode = item.code;
        state.cityName = item.name;
        state.zip = item.zip || "";
        state.barangayCode = "";
        state.barangayName = "";
        if (idInput) idInput.value = "";
        setLevel("barangay", true);
      } else if (state.level === "barangay") {
        state.barangayCode = item.code;
        state.barangayName = item.name;
        const formatted = `${state.barangayName}, ${state.cityName}, ${state.provinceName}, ${state.regionName}`;
        if (search) search.value = formatted;
        if (idInput) idInput.value = item.code;
        const zipInput = form.elements.namedItem("zip");
        if (zipInput && state.zip && !zipInput.value.trim()) {
          zipInput.value = state.zip;
        }
        closePopover();
      }
    }

    tabs.forEach((tab) => {
      tab.addEventListener("mousedown", (e) => e.preventDefault());
      tab.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!tab.disabled) setLevel(tab.dataset.level, true);
      });
    });

    popover?.addEventListener("click", (e) => e.stopPropagation());

    search?.addEventListener("click", (e) => {
      e.stopPropagation();
      if (popover?.hidden) openPopover();
      else closePopover();
    });

    filterInput?.addEventListener("input", renderLevelList);

    $("su-barangay-clear")?.addEventListener("click", (e) => {
      e.stopPropagation();
      state.isNCR = false;
      state.regionCode = "";
      state.regionName = "";
      state.provinceCode = "";
      state.provinceName = "";
      state.cityCode = "";
      state.cityName = "";
      state.barangayCode = "";
      state.barangayName = "";
      state.zip = "";
      if (idInput) idInput.value = "";
      if (search) search.value = "";
      updateTabs();
      closePopover();
      search?.focus();
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!validateFields(["street", "zip"])) return;

      const selectedId = idInput?.value.trim() || "";
      if (!selectedId) {
        feedback("error", "Please select your Region, Province, City, and Barangay.");
        openPopover();
        return;
      }

      const zipVal = form.elements.namedItem("zip").value.trim();
      if (!/^\d{4}$/.test(zipVal)) {
        feedback("error", "Enter a valid 4-digit ZIP code.");
        return;
      }

      if (!$("su-privacy")?.checked) {
        feedback("error", "Please review and accept the RA 10173 Data Privacy notice.");
        return;
      }

      const f = form.elements;
      const mobileNormalized = normalizePhMobile(f.namedItem("mobile").value);
      const normalizedEmail = f.namedItem("email").value.trim().toLowerCase();
      const officialMode = isOfficialsMode();
      const requestedRole = officialMode
        ? (f.namedItem("role")?.value || "staff").trim().toLowerCase()
        : null;

      const payload = {
        first_name: f.namedItem("firstName").value.trim(),
        middle_name: (f.namedItem("middleName")?.value || "").trim() || null,
        last_name: f.namedItem("lastName").value.trim(),
        suffix: normalizeSuffix(f.namedItem("suffix")?.value),
        mobile: mobileNormalized,
        email: normalizedEmail,
        password: f.namedItem("password").value,
        house_no: (f.namedItem("house")?.value || "").trim() || null,
        street_purok: f.namedItem("street").value.trim(),
        zip_code: zipVal,
        privacy_accepted: true,
        psgc_code: state.barangayCode || selectedId,
        barangay_name: state.barangayName || search?.value.split(",")[0]?.trim() || "Barangay",
        city_name: state.cityName || "City / Municipality",
        province_name: state.provinceName || "Province",
        region_name: state.regionName || "Region",
        is_official_request: officialMode,
        requested_role: requestedRole,
      };

      const submitBtn = $("signup-submit-btn");
      const originalBtnText = submitBtn?.textContent || "";
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = officialMode ? "Submitting..." : "Creating account...";
      }
      feedback("", "");

      try {
        const result = await postJson("/auth/signup", payload);
        const isPending = result?.status === "pending";
        feedback(
          "success",
          isPending
            ? `${result.message} Returning to Sign In...`
            : "Account created successfully. Returning to Sign In..."
        );

        signupRedirectTimer = setTimeout(() => {
          goToLoginRoute(normalizedEmail);
        }, isPending ? 2400 : 1000);
      } catch (err) {
        feedback("error", err.message || "Registration failed. Please try again.");
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = originalBtnText;
        }
      }
    });

    document.querySelectorAll("[data-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const input = form.elements.namedItem(btn.dataset.toggle);
        if (!input) return;
        const show = input.type !== "text";
        setEyeState(btn, input, show);
      });
    });

    if (!globalListenersBound) {
      globalListenersBound = true;

      document.addEventListener("click", (e) => {
        const activePicker = $("su-addr-picker");
        const activePopover = $("su-addr-popover");
        if (activePicker && activePopover && !activePopover.hidden && !activePicker.contains(e.target)) {
          activePopover.hidden = true;
          document.querySelector(".su-combo")?.setAttribute("aria-expanded", "false");
        }
      });

      document.addEventListener("keydown", (e) => {
        const legalModal = $("legal-modal");
        const overlay = $("signup-overlay");
        const activePopover = $("su-addr-popover");
        if (e.key === "Escape") {
          if (legalModal && !legalModal.hidden) {
            closeLegalModal();
          } else if (activePopover && !activePopover.hidden) {
            activePopover.hidden = true;
            document.querySelector(".su-combo")?.setAttribute("aria-expanded", "false");
          } else if (overlay && !overlay.hidden) {
            goToLoginRoute();
          }
        }
      });

      window.addEventListener("hashchange", () => {
        const hash = location.hash || "";
        if (hash.startsWith("#auth/signup")) {
          applySignupRoleMode();
          window.openSignupModal();
        } else if (hash === "#auth/login" || hash.startsWith("#auth/login")) {
          closeSignupOverlay(false);
        }
      });
    }
  }

  window.initAuthPage = function (subView) {
    document.body.classList.add("auth-active-mode");
    initSignup();

    const form = $("auth-signin-form");
    const backHomeBtn = $("auth-back-home-btn");
    const emailInput = $("auth-email");
    const passwordInput = $("auth-password");
    const rememberInput = $("auth-remember");
    const togglePwBtn = $("auth-toggle-pw");
    const forgotBtn = $("auth-forgot-btn");
    const googleBtn = $("auth-google-btn");
    const appleBtn = $("auth-apple-btn");
    const guestBtn = $("auth-guest-btn");
    const registerBtn = $("auth-register-btn");
    const errorBox = $("auth-error");
    const successBox = $("auth-success");

    if (rememberInput) {
      rememberInput.checked = hasRememberedDevice();
    }

    if (form && form.dataset.ready !== "1") {
      form.dataset.ready = "1";

      backHomeBtn?.addEventListener("click", () => {
        teardownAuthView();
        if (typeof window.navigateTo === "function") {
          window.navigateTo("guest");
        } else {
          goToLandingFallback();
        }
      });

      togglePwBtn?.addEventListener("click", () => {
        const show = passwordInput.type !== "text";
        setEyeState(togglePwBtn, passwordInput, show);
      });

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        showMessage(errorBox, "");
        showMessage(successBox, "");

        const email = emailInput.value.trim().toLowerCase();
        const password = passwordInput.value;
        const rememberDevice = Boolean(rememberInput?.checked);

        if (!email || !password) {
          return showMessage(errorBox, "Please enter both your email address and password.");
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return showMessage(errorBox, "Please enter a valid email address.");
        }

        const submitBtn = form.querySelector('button[type="submit"]');
        const originalText = submitBtn?.textContent || "";
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Signing in...";
        }

        try {
          const data = await postJson("/auth/login", { email, password });
          saveSession(data, rememberDevice);
          const hydratedUser = (await fetchCurrentUserProfile()) || data?.user || null;
          const payload = { ...data, user: hydratedUser };
          const role = hydratedUser?.role || "resident";
          const displayName = formatUserFullName(hydratedUser) || hydratedUser?.email || email;
          showMessage(successBox, `Signed in as ${displayName} (${role}).`);

          loginRedirectTimer = setTimeout(() => {
            if (typeof window.onAuthSuccess === "function") {
              teardownAuthView();
              window.onAuthSuccess(payload);
            } else if (role === "resident") {
              teardownAuthView();
              window.navigateTo?.("residents");
            } else {
              goToLandingFallback();
            }
          }, 500);
        } catch (err) {
          showMessage(errorBox, err.message || "Sign in failed. Please check your credentials.");
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = originalText;
          }
        }
      });

      forgotBtn?.addEventListener("click", () => {
        showMessage(errorBox, "");
        showMessage(
          successBox,
          "Password reset (OTP / email link) will be wired in the next step."
        );
      });

      googleBtn?.addEventListener("click", () => {
        showMessage(errorBox, "");
        showMessage(
          successBox,
          "Continue with Google OAuth will be wired to FastAPI /auth/google next."
        );
      });

      appleBtn?.addEventListener("click", () => {
        showMessage(errorBox, "");
        showMessage(
          successBox,
          "Continue with Apple Sign In will be wired to FastAPI /auth/apple next."
        );
      });

      guestBtn?.addEventListener("click", () => {
        teardownAuthView();
        if (typeof window.navigateTo === "function") {
          window.navigateTo("guest");
        }
      });

      registerBtn?.addEventListener("click", () => {
        showMessage(errorBox, "");
        showMessage(successBox, "");
        window.openSignupModal();
      });
    }

    if (subView === "signup" || location.hash.startsWith("#auth/signup")) {
      applySignupRoleMode();
      window.openSignupModal();
    } else {
      closeSignupOverlay(false);
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSignup);
  } else {
    initSignup();
  }
})();