(function () {
  const API_BASE = "http://127.0.0.1:8000/api";
  const API_ORIGIN = "http://127.0.0.1:8000";
  const PSGC_API = "https://psgc.gitlab.io/api";

  let pendingAvatarFile = null;
  let currentPreviewUrl = null;
  let isSaving = false;

  const comboState = {
    regions: [],
    provinces: [],
    cities: [],
    barangays: [],
    selectedRegion: null,
    selectedProvince: null,
    selectedCity: null,
    selectedBarangay: null,
  };

  function getBearerHeaders() {
    const token = window.kbAuth?.getToken ? window.kbAuth.getToken() : "";
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  function resolveAssetUrl(url) {
    const raw = String(url || "").trim();
    if (!raw) return "";
    if (/^(https?:\/\/|blob:|data:)/i.test(raw)) return raw;
    if (raw.startsWith("/")) return `${API_ORIGIN}${raw}`;
    return `${API_ORIGIN}/${raw}`;
  }

  function buildFullName(parts) {
    const first = (parts.first_name || "").trim();
    const middle = (parts.middle_name || "").trim();
    const last = (parts.last_name || "").trim();
    const suffix = (parts.suffix || "").trim();
    return [first, middle, last, suffix].filter(Boolean).join(" ");
  }

  function splitNameFallback(user) {
    if (user.first_name || user.last_name) {
      return {
        first_name: user.first_name || "",
        middle_name: user.middle_name || "",
        last_name: user.last_name || "",
        suffix: user.suffix || "",
      };
    }
    const tokens = String(user.full_name || "").trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) {
      return { first_name: "", middle_name: "", last_name: "", suffix: "" };
    }
    if (tokens.length === 1) {
      return { first_name: tokens[0], middle_name: "", last_name: "", suffix: "" };
    }
    return {
      first_name: tokens[0],
      middle_name: tokens.length > 2 ? tokens.slice(1, -1).join(" ") : "",
      last_name: tokens[tokens.length - 1],
      suffix: "",
    };
  }

  function getInitials(firstName, lastName, fallbackFullName) {
    const f = (firstName || "").trim();
    const l = (lastName || "").trim();
    if (f && l) return (f[0] + l[0]).toUpperCase();
    const parts = String(fallbackFullName || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "??";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function computeLengthOfLiving(dateStr) {
    if (!dateStr) return "";
    const start = new Date(`${dateStr}T00:00:00`);
    const now = new Date();
    if (Number.isNaN(start.getTime()) || start > now) return "";

    let years = now.getFullYear() - start.getFullYear();
    let months = now.getMonth() - start.getMonth();
    if (now.getDate() < start.getDate()) {
      months -= 1;
    }
    if (months < 0) {
      years -= 1;
      months += 12;
    }

    if (years <= 0 && months <= 0) return "Less than 1 month";
    const yearLabel = years === 1 ? "1 year" : `${years} years`;
    const monthLabel = months === 1 ? "1 month" : `${months} months`;
    if (years <= 0) return monthLabel;
    if (months <= 0) return yearLabel;
    return `${yearLabel}, ${monthLabel}`;
  }

  function buildReverseAddress() {
    const house = (document.getElementById("rProfHouseNo")?.value || "").trim();
    const street = (document.getElementById("rProfStreetPurok")?.value || "").trim();
    const barangay = (document.getElementById("rProfBarangaySearch")?.value || "").trim();
    const city = (document.getElementById("rProfCitySearch")?.value || "").trim();
    const province = (document.getElementById("rProfProvinceSearch")?.value || "").trim();
    const region = (document.getElementById("rProfRegionSearch")?.value || "").trim();

    return [house, street, barangay, city, province, region].filter(Boolean).join(", ");
  }

  function syncAddressAndResidency() {
    const sinceInput = document.getElementById("rProfResidencySince");
    const lengthInput = document.getElementById("rProfLengthOfLiving");
    const previewInput = document.getElementById("rProfAddressPreview");

    if (lengthInput && sinceInput) {
      lengthInput.value = computeLengthOfLiving(sinceInput.value);
    }
    if (previewInput) {
      previewInput.value = buildReverseAddress();
    }
  }

  function showStatus(message, isError = false) {
    const el = document.getElementById("rProfileStatusMsg");
    if (!el) return;
    el.textContent = message;
    el.style.background = isError ? "#fef2f2" : "#f0fdf4";
    el.style.color = isError ? "#991b1b" : "#166534";
    el.style.borderColor = isError ? "#fecaca" : "#bbf7d0";
    el.hidden = false;
  }

  function extractErrorMessage(data, fallback) {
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

  function hideAllComboLists() {
    document.querySelectorAll(".rprof-combo-list").forEach((list) => {
      list.hidden = true;
    });
  }

  function sortByName(items) {
    return [...items].sort((a, b) => a.name.localeCompare(b.name));
  }

  async function fetchJson(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error("Network error");
    return res.json();
  }

  async function loadRegions() {
    if (comboState.regions.length) return comboState.regions;
    try {
      const data = await fetchJson(`${PSGC_API}/regions/`);
      comboState.regions = sortByName(data);
    } catch (_) {
      comboState.regions = [];
    }
    return comboState.regions;
  }

  async function loadProvinces(regionCode) {
    if (!regionCode) return [];
    try {
      const data = await fetchJson(`${PSGC_API}/regions/${regionCode}/provinces/`);
      comboState.provinces = sortByName(data);
    } catch (_) {
      comboState.provinces = [];
    }
    return comboState.provinces;
  }

  async function loadCities(provinceCode) {
    if (!provinceCode) return [];
    try {
      const data = await fetchJson(`${PSGC_API}/provinces/${provinceCode}/cities-municipalities/`);
      comboState.cities = sortByName(data);
    } catch (_) {
      comboState.cities = [];
    }
    return comboState.cities;
  }

  async function loadBarangays(cityCode) {
    if (!cityCode) return [];
    try {
      const data = await fetchJson(`${PSGC_API}/cities-municipalities/${cityCode}/barangays/`);
      comboState.barangays = sortByName(data);
    } catch (_) {
      comboState.barangays = [];
    }
    return comboState.barangays;
  }

  function renderComboList(listId, items, query, onSelect) {
    const list = document.getElementById(listId);
    if (!list) return;

    const q = (query || "").trim().toLowerCase();
    const filtered = items.filter((item) => item.name.toLowerCase().includes(q)).slice(0, 60);

    if (!filtered.length) {
      list.innerHTML = `<li class="rprof-combo-empty">No matches found</li>`;
      list.hidden = false;
      return;
    }

    list.innerHTML = filtered
      .map(
        (item) =>
          `<li class="rprof-combo-item" data-code="${item.code}" data-name="${item.name}">${item.name}</li>`
      )
      .join("");

    list.querySelectorAll(".rprof-combo-item").forEach((el) => {
      el.addEventListener("mousedown", (e) => {
        e.preventDefault();
        onSelect({ code: el.dataset.code, name: el.dataset.name });
        list.hidden = true;
      });
    });

    list.hidden = false;
  }

  function resetLevel(level) {
    const provInput = document.getElementById("rProfProvinceSearch");
    const cityInput = document.getElementById("rProfCitySearch");
    const brgyInput = document.getElementById("rProfBarangaySearch");

    if (level === "province") {
      comboState.selectedProvince = null;
      comboState.provinces = [];
      provInput.value = "";
      provInput.disabled = true;
      provInput.placeholder = "Select region first...";
      resetLevel("city");
    } else if (level === "city") {
      comboState.selectedCity = null;
      comboState.cities = [];
      cityInput.value = "";
      cityInput.disabled = true;
      cityInput.placeholder = "Select province first...";
      resetLevel("barangay");
    } else if (level === "barangay") {
      comboState.selectedBarangay = null;
      comboState.barangays = [];
      brgyInput.value = "";
      brgyInput.disabled = true;
      brgyInput.placeholder = "Select city first...";
    }
    syncAddressAndResidency();
  }

  function wireCascadingComboboxes() {
    const regInput = document.getElementById("rProfRegionSearch");
    const provInput = document.getElementById("rProfProvinceSearch");
    const cityInput = document.getElementById("rProfCitySearch");
    const brgyInput = document.getElementById("rProfBarangaySearch");

    if (!regInput || !provInput || !cityInput || !brgyInput) return;

    const selectRegion = async (item) => {
      comboState.selectedRegion = item;
      regInput.value = item.name;
      resetLevel("province");
      provInput.placeholder = "Loading provinces...";
      const list = await loadProvinces(item.code);
      provInput.disabled = false;
      provInput.placeholder = list.length ? "Search province..." : "Type province...";
      syncAddressAndResidency();
    };

    const selectProvince = async (item) => {
      comboState.selectedProvince = item;
      provInput.value = item.name;
      resetLevel("city");
      cityInput.placeholder = "Loading cities...";
      const list = await loadCities(item.code);
      cityInput.disabled = false;
      cityInput.placeholder = list.length ? "Search city / municipality..." : "Type city...";
      syncAddressAndResidency();
    };

    const selectCity = async (item) => {
      comboState.selectedCity = item;
      cityInput.value = item.name;
      resetLevel("barangay");
      brgyInput.placeholder = "Loading barangays...";
      const list = await loadBarangays(item.code);
      brgyInput.disabled = false;
      brgyInput.placeholder = list.length ? "Search barangay..." : "Type barangay...";
      syncAddressAndResidency();
    };

    const selectBarangay = (item) => {
      comboState.selectedBarangay = item;
      brgyInput.value = item.name;
      syncAddressAndResidency();
    };

    regInput.addEventListener("focus", async () => {
      hideAllComboLists();
      await loadRegions();
      renderComboList("rProfRegionList", comboState.regions, regInput.value, selectRegion);
    });
    regInput.addEventListener("input", async () => {
      comboState.selectedRegion = null;
      await loadRegions();
      renderComboList("rProfRegionList", comboState.regions, regInput.value, selectRegion);
      syncAddressAndResidency();
    });

    provInput.addEventListener("focus", () => {
      if (provInput.disabled) return;
      hideAllComboLists();
      renderComboList("rProfProvinceList", comboState.provinces, provInput.value, selectProvince);
    });
    provInput.addEventListener("input", () => {
      if (provInput.disabled) return;
      comboState.selectedProvince = null;
      renderComboList("rProfProvinceList", comboState.provinces, provInput.value, selectProvince);
      syncAddressAndResidency();
    });

    cityInput.addEventListener("focus", () => {
      if (cityInput.disabled) return;
      hideAllComboLists();
      renderComboList("rProfCityList", comboState.cities, cityInput.value, selectCity);
    });
    cityInput.addEventListener("input", () => {
      if (cityInput.disabled) return;
      comboState.selectedCity = null;
      renderComboList("rProfCityList", comboState.cities, cityInput.value, selectCity);
      syncAddressAndResidency();
    });

    brgyInput.addEventListener("focus", () => {
      if (brgyInput.disabled) return;
      hideAllComboLists();
      renderComboList("rProfBarangayList", comboState.barangays, brgyInput.value, selectBarangay);
    });
    brgyInput.addEventListener("input", () => {
      if (brgyInput.disabled) return;
      comboState.selectedBarangay = null;
      renderComboList("rProfBarangayList", comboState.barangays, brgyInput.value, selectBarangay);
      syncAddressAndResidency();
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".rprof-combo-field")) {
        hideAllComboLists();
      }
    });
  }

  function hydrateRProfileForm(user = {}) {
    const names = splitNameFallback(user);
    document.getElementById("rProfFirstName").value = names.first_name;
    document.getElementById("rProfMiddleName").value = names.middle_name;
    document.getElementById("rProfLastName").value = names.last_name;
    document.getElementById("rProfSuffix").value = names.suffix;

    document.getElementById("rProfBirthDate").value = user.birth_date || "";
    document.getElementById("rProfBirthPlace").value = user.birth_place || "";
    document.getElementById("rProfSex").value = user.sex || "";
    document.getElementById("rProfCivilStatus").value = user.civil_status || "";
    document.getElementById("rProfCitizenship").value = user.citizenship || "Filipino";

    document.getElementById("rProfContact").value = user.contact_number || user.mobile_number || user.phone || "";
    document.getElementById("rProfEmail").value = user.email || "";

    document.getElementById("rProfHouseNo").value = user.house_unit_no || user.house_bldg || "";
    document.getElementById("rProfStreetPurok").value = user.street_purok || "";

    const regInput = document.getElementById("rProfRegionSearch");
    const provInput = document.getElementById("rProfProvinceSearch");
    const cityInput = document.getElementById("rProfCitySearch");
    const brgyInput = document.getElementById("rProfBarangaySearch");

    regInput.value = user.region_name || "";
    provInput.value = user.province_name || "";
    cityInput.value = user.city_name || "";
    brgyInput.value = user.barangay_name || "";

    comboState.selectedRegion = user.region_name ? { code: user.region_code || "", name: user.region_name } : null;
    comboState.selectedProvince = user.province_name ? { code: user.province_code || "", name: user.province_name } : null;
    comboState.selectedCity = user.city_name ? { code: user.city_code || "", name: user.city_name } : null;
    comboState.selectedBarangay = user.barangay_name ? { code: user.psgc_code || user.barangay_code || "", name: user.barangay_name } : null;

    provInput.disabled = !regInput.value;
    cityInput.disabled = !provInput.value;
    brgyInput.disabled = !cityInput.value;

    document.getElementById("rProfResidencySince").value = user.residency_since || "";
    document.getElementById("rProfEmergName").value = user.emergency_contact_name || "";
    document.getElementById("rProfEmergPhone").value = user.emergency_contact_phone || "";

    const noteEl = document.getElementById("rProfAccountInfoNote");
    if (noteEl) noteEl.hidden = true;

    hideAllComboLists();
    syncAddressAndResidency();

    const img = document.getElementById("rProfileAvatarImg");
    const fallback = document.getElementById("rProfileAvatarFallback");
    const fullName = buildFullName(names) || user.full_name || "";

    if (user.avatar_url) {
      img.src = resolveAssetUrl(user.avatar_url);
      img.hidden = false;
      fallback.hidden = true;
    } else {
      img.hidden = true;
      fallback.textContent = getInitials(names.first_name, names.last_name, fullName);
      fallback.hidden = false;
    }
  }

  async function uploadAvatarFile(file) {
    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch(`${API_BASE}/me/avatar`, {
      method: "POST",
      headers: getBearerHeaders(),
      body: formData,
    });

    let data = null;
    try {
      data = await res.json();
    } catch (_) {}

    if (!res.ok) {
      throw new Error(extractErrorMessage(data, `Avatar upload failed (${res.status}).`));
    }
    return data?.avatar_url || null;
  }

  async function patchProfile(payload) {
    const res = await fetch(`${API_BASE}/me/profile`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...getBearerHeaders(),
      },
      body: JSON.stringify(payload),
    });

    let data = null;
    try {
      data = await res.json();
    } catch (_) {}

    if (!res.ok) {
      throw new Error(extractErrorMessage(data, `Profile update failed (${res.status}).`));
    }
    return data;
  }

  window.openRProfileModal = function (userData = window.kbCurrentUser || {}) {
    const backdrop = document.getElementById("rProfileBackdrop");
    if (!backdrop) return;
    pendingAvatarFile = null;
    if (currentPreviewUrl) {
      URL.revokeObjectURL(currentPreviewUrl);
      currentPreviewUrl = null;
    }
    const avatarInput = document.getElementById("rProfileAvatarInput");
    if (avatarInput) avatarInput.value = "";
    document.getElementById("rProfileStatusMsg").hidden = true;
    hydrateRProfileForm(userData);
    backdrop.hidden = false;
  };

  window.closeRProfileModal = function () {
    const backdrop = document.getElementById("rProfileBackdrop");
    if (!backdrop) return;
    hideAllComboLists();
    backdrop.hidden = true;
    if (currentPreviewUrl) {
      URL.revokeObjectURL(currentPreviewUrl);
      currentPreviewUrl = null;
    }
  };

  window.initRProfileModal = function () {
    const backdrop = document.getElementById("rProfileBackdrop");
    const closeBtn = document.getElementById("rProfileCloseBtn");
    const cancelBtn = document.getElementById("rProfileCancelBtn");
    const avatarInput = document.getElementById("rProfileAvatarInput");
    const form = document.getElementById("rProfileForm");

    if (!backdrop || !form || form.dataset.ready === "1") return;
    form.dataset.ready = "1";

    closeBtn?.addEventListener("click", window.closeRProfileModal);
    cancelBtn?.addEventListener("click", window.closeRProfileModal);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) window.closeRProfileModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !backdrop.hidden) window.closeRProfileModal();
    });

    form.querySelectorAll(".rprof-info-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const noteEl = document.getElementById("rProfAccountInfoNote");
        if (noteEl) noteEl.hidden = !noteEl.hidden;
      });
    });

    ["rProfHouseNo", "rProfStreetPurok", "rProfResidencySince"].forEach((id) => {
      document.getElementById(id)?.addEventListener("input", syncAddressAndResidency);
      document.getElementById(id)?.addEventListener("change", syncAddressAndResidency);
    });

    wireCascadingComboboxes();

    avatarInput?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > 2 * 1024 * 1024) {
        showStatus("Max image size is 2MB.", true);
        avatarInput.value = "";
        return;
      }
      pendingAvatarFile = file;
      if (currentPreviewUrl) URL.revokeObjectURL(currentPreviewUrl);
      currentPreviewUrl = URL.createObjectURL(file);

      const img = document.getElementById("rProfileAvatarImg");
      const fallback = document.getElementById("rProfileAvatarFallback");
      img.src = currentPreviewUrl;
      img.hidden = false;
      fallback.hidden = true;
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (isSaving) return;

      const token = window.kbAuth?.getToken ? window.kbAuth.getToken() : "";
      if (!token) {
        showStatus("Session expired. Please sign in again.", true);
        return;
      }

      syncAddressAndResidency();

      const saveBtn = document.getElementById("rProfileSaveBtn");
      const originalText = saveBtn?.textContent || "Save Changes";
      isSaving = true;
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = "Saving...";
      }

      try {
        if (pendingAvatarFile) {
          await uploadAvatarFile(pendingAvatarFile);
          pendingAvatarFile = null;
        }

        const formData = new FormData(form);
        const raw = Object.fromEntries(formData.entries());
        const psgcCode =
          comboState.selectedBarangay?.code ||
          window.kbCurrentUser?.psgc_code ||
          window.kbCurrentUser?.barangay_code ||
          null;

        const payload = {
          first_name: (raw.first_name || "").trim(),
          middle_name: (raw.middle_name || "").trim() || null,
          last_name: (raw.last_name || "").trim(),
          suffix: (raw.suffix || "").trim() || null,
          birth_date: raw.birth_date || null,
          birth_place: (raw.birth_place || "").trim() || null,
          sex: (raw.sex || "").trim() || null,
          civil_status: (raw.civil_status || "").trim() || null,
          citizenship: (raw.citizenship || "").trim() || null,
          house_unit_no: (raw.house_unit_no || "").trim() || null,
          street_purok: (raw.street_purok || "").trim(),
          region_name: (raw.region_name || "").trim() || null,
          province_name: (raw.province_name || "").trim() || null,
          city_name: (raw.city_name || "").trim() || null,
          barangay_name: (raw.barangay_name || "").trim() || null,
          psgc_code: psgcCode,
          residency_since: raw.residency_since || null,
          emergency_contact_name: (raw.emergency_contact_name || "").trim() || null,
          emergency_contact_phone: (raw.emergency_contact_phone || "").trim() || null,
        };

        const updatedUser = await patchProfile(payload);
        window.kbCurrentUser = updatedUser;
        if (window.kbAuth?.setUser) {
          window.kbAuth.setUser(updatedUser);
        }

        if (currentPreviewUrl) {
          URL.revokeObjectURL(currentPreviewUrl);
          currentPreviewUrl = null;
        }

        hydrateRProfileForm(updatedUser);
        window.dispatchEvent(new CustomEvent("kb:profile-updated", { detail: updatedUser }));
        showStatus("Profile saved to database.");
      } catch (err) {
        showStatus(err.message || "Failed to save profile.", true);
      } finally {
        isSaving = false;
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.textContent = originalText;
        }
      }
    });
  };
})();