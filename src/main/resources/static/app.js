const API_MEDIA = "/api/media";
const API_EXTERNAL = "/api/external/search";
const API_COVER_PROXY = "/api/external/cover";
const API_AUTH_VERIFY = "/api/auth/verify";
const UI_STATE_KEY = "media_tracker_ui_state_v1";
const THEME_KEY = "media_tracker_theme";
const AUTH_KEY = "media_tracker_owner_auth";

let library = [];
let exploreResults = [];
let activeView = "library";
let activeStatus = "";
let activeTypeFilter = "";
let activeSort = "recent";
let libraryQuery = "";
let exploreType = "";
let autocompleteTimer = null;
let searchController = null;
let ownerAuthHeader = localStorage.getItem(AUTH_KEY) || "";

// Views, Theme, Auth & Rail
const railButtons = document.querySelectorAll(".rail-item[data-view]");
const viewLibrary = document.getElementById("viewLibrary");
const viewExplore = document.getElementById("viewExplore");
const manualAddBtn = document.getElementById("manualAddBtn");
const goExploreBtn = document.getElementById("goExploreBtn");
const themeToggleBtn = document.getElementById("themeToggleBtn");
const themeIconSun = document.getElementById("themeIconSun");
const themeIconMoon = document.getElementById("themeIconMoon");
const themeLabel = document.getElementById("themeLabel");
const authBtn = document.getElementById("authBtn");
const iconLocked = document.getElementById("iconLocked");
const iconUnlocked = document.getElementById("iconUnlocked");
const authLabel = document.getElementById("authLabel");
const guestBadge = document.getElementById("guestBadge");

// Login Modal DOM
const loginBackdrop = document.getElementById("loginBackdrop");
const closeLoginBtn = document.getElementById("closeLoginBtn");
const cancelLoginBtn = document.getElementById("cancelLoginBtn");
const loginForm = document.getElementById("loginForm");
const loginUsername = document.getElementById("loginUsername");
const loginPassword = document.getElementById("loginPassword");
const loginError = document.getElementById("loginError");
const submitLoginBtn = document.getElementById("submitLoginBtn");

// Library DOM
const librarySearch = document.getElementById("librarySearch");
const libraryTypeFilter = document.getElementById("libraryTypeFilter");
const librarySort = document.getElementById("librarySort");
const statusTabs = document.getElementById("statusTabs");
const libraryGrid = document.getElementById("libraryGrid");
const libraryEmpty = document.getElementById("libraryEmpty");

// Explore DOM
const exploreForm = document.getElementById("exploreForm");
const exploreInput = document.getElementById("exploreInput");
const exploreSource = document.getElementById("exploreSource");
const exploreSpinner = document.getElementById("exploreSpinner");
const autocompleteList = document.getElementById("autocompleteList");
const exploreTypeChips = document.getElementById("exploreTypeChips");
const exploreStatusLine = document.getElementById("exploreStatusLine");
const exploreGrid = document.getElementById("exploreGrid");

// Drawer DOM
const drawerBackdrop = document.getElementById("drawerBackdrop");
const drawerHeading = document.getElementById("drawerHeading");
const drawerGuestBanner = document.getElementById("drawerGuestBanner");
const drawerLoginTrigger = document.getElementById("drawerLoginTrigger");
const closeDrawerBtn = document.getElementById("closeDrawerBtn");
const cancelBtn = document.getElementById("cancelBtn");
const deleteBtn = document.getElementById("deleteBtn");
const saveBtn = document.getElementById("saveBtn");
const mediaForm = document.getElementById("mediaForm");
const formError = document.getElementById("formError");
const drawerCoverPreview = document.getElementById("drawerCoverPreview");
const drawerCoverFallback = document.getElementById("drawerCoverFallback");
const drawerQuickTitle = document.getElementById("drawerQuickTitle");
const drawerStepper = document.getElementById("drawerStepper");
const stepMinusBtn = document.getElementById("stepMinusBtn");
const stepPlusBtn = document.getElementById("stepPlusBtn");
const stepDisplay = document.getElementById("stepDisplay");
const toastRoot = document.getElementById("toastRoot");

function isOwner() {
    return Boolean(ownerAuthHeader);
}

document.addEventListener("DOMContentLoaded", async () => {
    syncThemeButton();
    syncAuthUi();
    restoreUiState();
    await verifySavedAuth();
    loadLibrary();
});

// Owner Login / Logout
async function verifySavedAuth() {
    if (!ownerAuthHeader) return;
    try {
        const res = await fetch(API_AUTH_VERIFY, {
            headers: { Authorization: ownerAuthHeader }
        });
        if (!res.ok) {
            clearOwnerAuth(false);
        }
    } catch (_) {
        // Keep stored token on temporary network hiccup
    }
}

function setOwnerAuth(header) {
    ownerAuthHeader = header;
    localStorage.setItem(AUTH_KEY, header);
    syncAuthUi();
    renderLibrary();
    if (exploreResults.length) {
        renderExploreGrid(exploreResults);
    }
}

function clearOwnerAuth(notify = true) {
    ownerAuthHeader = "";
    localStorage.removeItem(AUTH_KEY);
    syncAuthUi();
    renderLibrary();
    if (exploreResults.length) {
        renderExploreGrid(exploreResults);
    }
    if (notify) toast("Switched to Guest View");
}

function syncAuthUi() {
    const owner = isOwner();
    manualAddBtn.classList.toggle("hidden", !owner);
    guestBadge.classList.toggle("hidden", owner);
    iconLocked.classList.toggle("hidden", owner);
    iconUnlocked.classList.toggle("hidden", !owner);
    authLabel.textContent = owner ? "Logout (Owner)" : "Owner Login";
    authBtn.classList.toggle("owner-active", owner);
}

authBtn.addEventListener("click", () => {
    if (isOwner()) {
        clearOwnerAuth(true);
    } else {
        openLoginModal();
    }
});

drawerLoginTrigger.addEventListener("click", () => {
    closeDrawer();
    openLoginModal();
});

function openLoginModal() {
    loginError.classList.add("hidden");
    loginPassword.value = "";
    loginBackdrop.classList.remove("hidden");
    loginPassword.focus();
}

function closeLoginModal() {
    loginBackdrop.classList.add("hidden");
}

closeLoginBtn.addEventListener("click", closeLoginModal);
cancelLoginBtn.addEventListener("click", closeLoginModal);
loginBackdrop.addEventListener("click", (e) => {
    if (e.target === loginBackdrop) closeLoginModal();
});

loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    loginError.classList.add("hidden");

    const user = loginUsername.value.trim();
    const pass = loginPassword.value;
    const header = "Basic " + btoa(`${user}:${pass}`);

    submitLoginBtn.disabled = true;
    submitLoginBtn.textContent = "Checking...";

    try {
        const res = await fetch(API_AUTH_VERIFY, {
            headers: { Authorization: header }
        });
        if (!res.ok) {
            throw new Error("Invalid username or password.");
        }
        setOwnerAuth(header);
        closeLoginModal();
        toast("Unlocked Owner Mode");
    } catch (err) {
        loginError.textContent = err.message || "Login failed.";
        loginError.classList.remove("hidden");
    } finally {
        submitLoginBtn.disabled = false;
        submitLoginBtn.textContent = "Unlock";
    }
});

// Theme Toggle (Dark / Light)
themeToggleBtn.addEventListener("click", () => {
    const isLight = document.documentElement.getAttribute("data-theme") === "light";
    if (isLight) {
        document.documentElement.removeAttribute("data-theme");
        localStorage.setItem(THEME_KEY, "dark");
    } else {
        document.documentElement.setAttribute("data-theme", "light");
        localStorage.setItem(THEME_KEY, "light");
    }
    syncThemeButton();
});

function syncThemeButton() {
    const isLight = document.documentElement.getAttribute("data-theme") === "light";
    themeIconSun.classList.toggle("hidden", isLight);
    themeIconMoon.classList.toggle("hidden", !isLight);
    themeLabel.textContent = isLight ? "Dark Mode" : "Light Mode";
}

// Session Cache (preserves tab + Explore results across browser refresh)
function saveUiState() {
    try {
        const state = {
            activeView,
            exploreQuery: exploreInput.value,
            exploreSource: exploreSource.value,
            exploreType,
            exploreResults: exploreResults.slice(0, 30)
        };
        sessionStorage.setItem(UI_STATE_KEY, JSON.stringify(state));
    } catch (_) {
        // Ignore storage quota errors
    }
}

function restoreUiState() {
    try {
        const raw = sessionStorage.getItem(UI_STATE_KEY);
        if (!raw) return;
        const state = JSON.parse(raw);

        if (state.exploreSource) exploreSource.value = state.exploreSource;
        if (typeof state.exploreType === "string") {
            exploreType = state.exploreType;
            exploreTypeChips.querySelectorAll(".chip-btn").forEach((c) => {
                c.classList.toggle("active", c.dataset.type === exploreType);
            });
        }
        if (state.exploreQuery) exploreInput.value = state.exploreQuery;
        if (Array.isArray(state.exploreResults) && state.exploreResults.length) {
            exploreResults = state.exploreResults;
            exploreStatusLine.textContent = `${exploreResults.length} cached results for "${state.exploreQuery}"`;
            renderExploreGrid(exploreResults);
        }
        if (state.activeView === "explore") {
            switchView("explore", false);
        }
    } catch (_) {
        // Ignore corrupted session data
    }
}

// Navigation
railButtons.forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
});
goExploreBtn.addEventListener("click", () => switchView("explore"));
manualAddBtn.addEventListener("click", () => openDrawer());

function switchView(name, shouldSave = true) {
    activeView = name;
    railButtons.forEach((b) => b.classList.toggle("active", b.dataset.view === name));
    viewLibrary.classList.toggle("hidden", name !== "library");
    viewExplore.classList.toggle("hidden", name !== "explore");
    if (shouldSave) saveUiState();
    if (name === "explore") {
        exploreInput.focus();
    }
}

// Library Controls
statusTabs.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-status]");
    if (!btn) return;
    activeStatus = btn.dataset.status;
    statusTabs.querySelectorAll(".seg").forEach((s) => s.classList.remove("active"));
    btn.classList.add("active");
    renderLibrary();
});

librarySearch.addEventListener("input", () => {
    libraryQuery = librarySearch.value.trim().toLowerCase();
    renderLibrary();
});

libraryTypeFilter.addEventListener("change", () => {
    activeTypeFilter = libraryTypeFilter.value;
    renderLibrary();
});

librarySort.addEventListener("change", () => {
    activeSort = librarySort.value;
    renderLibrary();
});

libraryGrid.addEventListener("click", (e) => {
    const plus = e.target.closest("button[data-action='plus']");
    if (plus) {
        e.stopPropagation();
        if (!isOwner()) return;
        const item = library.find((m) => m.id === Number(plus.dataset.id));
        if (item) incrementProgress(item);
        return;
    }
    const card = e.target.closest(".card[data-id]");
    if (card) {
        const item = library.find((m) => m.id === Number(card.dataset.id));
        if (item) openDrawer(item);
    }
});

// Explore: Live Autocomplete + Multi-Source Search
exploreInput.addEventListener("input", () => {
    clearTimeout(autocompleteTimer);
    const q = exploreInput.value.trim();
    if (q.length < 2) {
        exploreResults = [];
        autocompleteList.classList.add("hidden");
        exploreGrid.innerHTML = "";
        exploreStatusLine.textContent = "Start typing to search across MangaDex, AniList & TVMaze.";
        saveUiState();
        return;
    }
    autocompleteTimer = setTimeout(() => runExploreSearch(q, true), 450);
});

exploreForm.addEventListener("submit", (e) => {
    e.preventDefault();
    clearTimeout(autocompleteTimer);
    autocompleteList.classList.add("hidden");
    const q = exploreInput.value.trim();
    if (q.length >= 2) runExploreSearch(q, false);
});

exploreTypeChips.addEventListener("click", (e) => {
    const chip = e.target.closest("button[data-type]");
    if (!chip) return;
    exploreType = chip.dataset.type;
    exploreTypeChips.querySelectorAll(".chip-btn").forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    saveUiState();
    const q = exploreInput.value.trim();
    if (q.length >= 2) runExploreSearch(q, false);
});

exploreSource.addEventListener("change", () => {
    saveUiState();
    const q = exploreInput.value.trim();
    if (q.length >= 2) runExploreSearch(q, false);
});

document.addEventListener("click", (e) => {
    if (!e.target.closest(".autocomplete-wrap")) {
        autocompleteList.classList.add("hidden");
    }
});

autocompleteList.addEventListener("click", (e) => {
    const addBtn = e.target.closest("button[data-ac-add]");
    if (addBtn) {
        e.stopPropagation();
        const item = exploreResults[Number(addBtn.dataset.acAdd)];
        if (item && isOwner()) quickAdd(item, addBtn);
        return;
    }
    const row = e.target.closest(".ac-row[data-idx]");
    if (row) {
        const item = exploreResults[Number(row.dataset.idx)];
        autocompleteList.classList.add("hidden");
        if (item) openDrawer(fromExternal(item));
    }
});

exploreGrid.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (btn) {
        e.stopPropagation();
        const item = exploreResults[Number(btn.dataset.idx)];
        if (!item) return;
        if (btn.dataset.action === "add" && isOwner()) quickAdd(item, btn);
        if (btn.dataset.action === "edit" || btn.dataset.action === "view") openDrawer(fromExternal(item));
        return;
    }
    const card = e.target.closest(".card[data-idx]");
    if (card) {
        const item = exploreResults[Number(card.dataset.idx)];
        if (item) openDrawer(fromExternal(item));
    }
});

// Drawer Events
closeDrawerBtn.addEventListener("click", closeDrawer);
cancelBtn.addEventListener("click", closeDrawer);
drawerBackdrop.addEventListener("click", (e) => {
    if (e.target === drawerBackdrop) closeDrawer();
});
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
        closeDrawer();
        closeLoginModal();
        autocompleteList.classList.add("hidden");
    }
});

stepMinusBtn.addEventListener("click", () => adjustDrawerProgress(-1));
stepPlusBtn.addEventListener("click", () => adjustDrawerProgress(1));
document.getElementById("itemProgress").addEventListener("input", syncDrawerPreview);
document.getElementById("itemTitle").addEventListener("input", syncDrawerPreview);
document.getElementById("itemCoverUrl").addEventListener("input", syncDrawerPreview);
mediaForm.addEventListener("submit", handleSave);
deleteBtn.addEventListener("click", handleDelete);

// API: Load Library
async function loadLibrary() {
    try {
        const res = await fetch(API_MEDIA);
        if (!res.ok) throw new Error(await extractError(res));
        library = await res.json();
        updateCounts();
        renderLibrary();
    } catch (err) {
        toast(err.message || "Failed to load library.", true);
    }
}

function updateCounts() {
    const active = library.filter((i) => i.status === "IN_PROGRESS").length;
    const plan = library.filter((i) => i.status === "PLANNING").length;
    const done = library.filter((i) => i.status === "COMPLETED").length;
    const drop = library.filter((i) => i.status === "DROPPED").length;

    document.getElementById("statTotal").textContent = library.length;
    document.getElementById("statActive").textContent = active;
    document.getElementById("statDone").textContent = done;

    document.getElementById("cntAll").textContent = library.length;
    document.getElementById("cntActive").textContent = active;
    document.getElementById("cntPlan").textContent = plan;
    document.getElementById("cntDone").textContent = done;
    document.getElementById("cntDrop").textContent = drop;
}

function renderLibrary() {
    let items = [...library];
    if (activeStatus) items = items.filter((i) => i.status === activeStatus);
    if (activeTypeFilter) items = items.filter((i) => i.type === activeTypeFilter);
    if (libraryQuery) items = items.filter((i) => i.title.toLowerCase().includes(libraryQuery));

    items.sort((a, b) => {
        if (activeSort === "title") return a.title.localeCompare(b.title);
        if (activeSort === "rating") return (b.rating || 0) - (a.rating || 0);
        if (activeSort === "progress") return (b.currentProgress || 0) - (a.currentProgress || 0);
        return b.id - a.id;
    });

    if (!items.length) {
        libraryGrid.innerHTML = "";
        libraryEmpty.classList.remove("hidden");
        return;
    }

    const owner = isOwner();
    libraryEmpty.classList.add("hidden");
    libraryGrid.innerHTML = items.map((item) => {
        const unit = (item.type === "ANIME" || item.type === "WEB_SERIES") ? "Ep" : "Ch";
        const progressTag = item.totalUnits
            ? `${unit} ${item.currentProgress}/${item.totalUnits}`
            : `${unit} ${item.currentProgress}`;
        const pct = item.totalUnits
            ? Math.min(100, Math.round((item.currentProgress / item.totalUnits) * 100))
            : (item.status === "COMPLETED" ? 100 : 0);

        const imgSrc = coverSrc(item.coverImageUrl);
        const cover = imgSrc
            ? `<img src="${esc(imgSrc)}" alt="${esc(item.title)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(makeEmptyCover(this.alt))">`
            : `<div class="cover-empty">${esc(item.title)}</div>`;

        const score = item.rating ? `<span class="corner-score">${item.rating}/10</span>` : "";
        const plusBtn = owner ? `<button class="hover-plus" data-action="plus" data-id="${item.id}">+1</button>` : "";

        return `
            <article class="card" data-id="${item.id}">
                <div class="cover-frame">
                    ${cover}
                    <span class="corner-tag">${esc(progressTag)}</span>
                    ${score}
                    ${plusBtn}
                    <div class="progress-line"><div class="progress-fill" style="width:${pct}%"></div></div>
                </div>
                <div class="card-title" title="${esc(item.title)}">${esc(item.title)}</div>
                <div class="card-sub">
                    <span><span class="dot dot-${esc(item.status)}"></span>${formatEnum(item.status)}</span>
                    <span class="format-pill">${formatEnum(item.type)}</span>
                </div>
            </article>
        `;
    }).join("");
}

// API: Multi-Source Explore Search
async function runExploreSearch(query, showAutocomplete) {
    if (searchController) searchController.abort();
    searchController = new AbortController();

    const source = exploreSource.value;
    const sourceLabel = source === "all" ? "MangaDex, AniList & TVMaze" : exploreSource.options[exploreSource.selectedIndex].text;

    exploreSpinner.classList.remove("hidden");
    exploreStatusLine.textContent = `Searching ${sourceLabel} for "${query}"...`;

    let url = `${API_EXTERNAL}?query=${encodeURIComponent(query)}`;
    if (exploreType) url += `&type=${encodeURIComponent(exploreType)}`;
    if (source && source !== "all") url += `&source=${encodeURIComponent(source)}`;

    try {
        const res = await fetch(url, { signal: searchController.signal });
        if (!res.ok) throw new Error(await extractError(res));

        exploreResults = await res.json();
        exploreStatusLine.textContent = exploreResults.length
            ? `${exploreResults.length} results for "${query}"`
            : `No results found for "${query}". Try a shorter keyword or switch source.`;

        saveUiState();
        renderExploreGrid(exploreResults);
        if (showAutocomplete && exploreResults.length) {
            renderAutocomplete(exploreResults.slice(0, 6));
        } else {
            autocompleteList.classList.add("hidden");
        }
    } catch (err) {
        if (err.name === "AbortError") return;
        exploreStatusLine.textContent = err.message || "Search failed.";
        toast(err.message || "Search failed.", true);
    } finally {
        exploreSpinner.classList.add("hidden");
    }
}

function renderAutocomplete(items) {
    const owner = isOwner();
    autocompleteList.innerHTML = items.map((item, idx) => {
        const units = item.totalUnits ? `${item.totalUnits} ${item.type === "ANIME" ? "eps" : "ch"}` : "Ongoing";
        const imgSrc = coverSrc(item.coverImageUrl);
        const thumb = imgSrc
            ? `<img class="ac-thumb" src="${esc(imgSrc)}" alt="" referrerpolicy="no-referrer">`
            : `<div class="ac-thumb"></div>`;
        const actionBtn = owner
            ? `<button class="btn btn-ghost" style="height:28px;padding:0 10px;font-size:12px;" data-ac-add="${idx}">+ Add</button>`
            : "";

        return `
            <div class="ac-row" data-idx="${idx}">
                ${thumb}
                <div class="ac-info">
                    <div class="ac-title">${esc(item.title)}</div>
                    <div class="ac-meta">
                        <span class="format-pill">${formatEnum(item.type)}</span>
                        <span>${esc(units)}</span>
                    </div>
                </div>
                ${actionBtn}
            </div>
        `;
    }).join("");
    autocompleteList.classList.remove("hidden");
}

function renderExploreGrid(items) {
    if (!items.length) {
        exploreGrid.innerHTML = "";
        return;
    }

    const owner = isOwner();
    exploreGrid.innerHTML = items.map((item, idx) => {
        const units = item.totalUnits
            ? `${item.totalUnits} ${item.type === "ANIME" ? "eps" : "ch"}`
            : "Ongoing";
        const imgSrc = coverSrc(item.coverImageUrl);
        const cover = imgSrc
            ? `<img src="${esc(imgSrc)}" alt="${esc(item.title)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(makeEmptyCover(this.alt))">`
            : `<div class="cover-empty">${esc(item.title)}</div>`;

        const actions = owner
            ? `<button class="btn btn-primary" data-action="add" data-idx="${idx}">+ Add</button>
               <button class="btn btn-ghost" data-action="edit" data-idx="${idx}">Edit</button>`
            : `<button class="btn btn-ghost" data-action="view" data-idx="${idx}">Details</button>`;

        return `
            <article class="card" data-idx="${idx}">
                <div class="cover-frame">
                    ${cover}
                    <span class="corner-tag">${formatEnum(item.type)}</span>
                </div>
                <div class="card-title" title="${esc(item.title)}">${esc(item.title)}</div>
                <div class="card-sub"><span>${esc(units)}</span></div>
                <div class="explore-card-actions">
                    ${actions}
                </div>
            </article>
        `;
    }).join("");
}

function fromExternal(item) {
    return {
        title: item.title,
        type: item.type,
        status: "IN_PROGRESS",
        currentProgress: 0,
        totalUnits: item.totalUnits,
        rating: null,
        coverImageUrl: item.coverImageUrl || "",
        notes: ""
    };
}

async function quickAdd(item, button) {
    if (!isOwner()) return;
    button.disabled = true;
    button.textContent = "...";

    try {
        const res = await fetch(API_MEDIA, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: ownerAuthHeader
            },
            body: JSON.stringify(fromExternal(item))
        });
        if (res.status === 401) {
            clearOwnerAuth(false);
            throw new Error("Session expired. Log in as Owner again.");
        }
        if (!res.ok) throw new Error(await extractError(res));

        await loadLibrary();
        button.textContent = "Added";
        toast(`Added "${item.title}"`);
    } catch (err) {
        toast(err.message || "Could not add.", true);
        button.disabled = false;
        button.textContent = "+ Add";
    }
}

async function incrementProgress(item) {
    if (!isOwner()) return;
    const next = item.currentProgress + 1;
    let status = item.status;
    if (item.totalUnits && next >= item.totalUnits) status = "COMPLETED";
    else if (status === "PLANNING") status = "IN_PROGRESS";

    const payload = {
        title: item.title,
        type: item.type,
        status,
        currentProgress: item.totalUnits ? Math.min(next, item.totalUnits) : next,
        totalUnits: item.totalUnits,
        rating: item.rating,
        coverImageUrl: item.coverImageUrl || "",
        notes: item.notes || ""
    };

    try {
        const res = await fetch(`${API_MEDIA}/${item.id}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                Authorization: ownerAuthHeader
            },
            body: JSON.stringify(payload)
        });
        if (res.status === 401) {
            clearOwnerAuth(false);
            throw new Error("Session expired. Log in as Owner again.");
        }
        if (!res.ok) throw new Error(await extractError(res));
        await loadLibrary();
        toast(`${item.title} -> ${payload.currentProgress}`);
    } catch (err) {
        toast(err.message || "Update failed.", true);
    }
}

// Drawer Logic (Owner Edit vs Guest Read-Only)
function openDrawer(item = null) {
    formError.classList.add("hidden");
    const owner = isOwner();
    const isEdit = item && item.id != null;

    drawerHeading.textContent = !owner ? "Title Details" : (isEdit ? "Edit Entry" : "Add to Library");
    drawerGuestBanner.classList.toggle("hidden", owner);
    drawerStepper.classList.toggle("hidden", !owner);
    saveBtn.classList.toggle("hidden", !owner);
    deleteBtn.classList.toggle("hidden", !owner || !isEdit);
    cancelBtn.textContent = owner ? "Cancel" : "Close";

    document.getElementById("itemId").value = isEdit ? item.id : "";
    document.getElementById("itemTitle").value = item?.title || "";
    document.getElementById("itemType").value = item?.type || "MANHUA";
    document.getElementById("itemStatus").value = item?.status || "IN_PROGRESS";
    document.getElementById("itemProgress").value = item?.currentProgress ?? 0;
    document.getElementById("itemTotalUnits").value = item?.totalUnits ?? "";
    document.getElementById("itemRating").value = item?.rating ?? "";
    document.getElementById("itemCoverUrl").value = item?.coverImageUrl || "";
    document.getElementById("itemNotes").value = item?.notes || "";

    mediaForm.querySelectorAll("input, select, textarea").forEach((el) => {
        if (el.type !== "hidden") {
            el.disabled = !owner;
        }
    });

    syncDrawerPreview();
    drawerBackdrop.classList.remove("hidden");
}

function closeDrawer() {
    drawerBackdrop.classList.add("hidden");
}

function adjustDrawerProgress(delta) {
    if (!isOwner()) return;
    const input = document.getElementById("itemProgress");
    const next = Math.max(0, (Number(input.value) || 0) + delta);
    input.value = next;
    syncDrawerPreview();
}

function syncDrawerPreview() {
    const title = document.getElementById("itemTitle").value.trim() || "New Entry";
    const cover = document.getElementById("itemCoverUrl").value.trim();
    const prog = document.getElementById("itemProgress").value || "0";

    drawerQuickTitle.textContent = title;
    stepDisplay.textContent = prog;

    const imgSrc = coverSrc(cover);
    if (imgSrc) {
        drawerCoverPreview.src = imgSrc;
        drawerCoverPreview.classList.remove("hidden");
        drawerCoverFallback.classList.add("hidden");
    } else {
        drawerCoverPreview.classList.add("hidden");
        drawerCoverFallback.classList.remove("hidden");
    }
}

async function handleSave(e) {
    e.preventDefault();
    if (!isOwner()) return;
    formError.classList.add("hidden");

    const id = document.getElementById("itemId").value;
    const totalRaw = document.getElementById("itemTotalUnits").value.trim();
    const ratingRaw = document.getElementById("itemRating").value.trim();

    const payload = {
        title: document.getElementById("itemTitle").value.trim(),
        type: document.getElementById("itemType").value,
        status: document.getElementById("itemStatus").value,
        currentProgress: Number(document.getElementById("itemProgress").value) || 0,
        totalUnits: totalRaw ? Number(totalRaw) : null,
        rating: ratingRaw ? Number(ratingRaw) : null,
        coverImageUrl: document.getElementById("itemCoverUrl").value.trim(),
        notes: document.getElementById("itemNotes").value.trim()
    };

    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";

    try {
        const res = await fetch(id ? `${API_MEDIA}/${id}` : API_MEDIA, {
            method: id ? "PUT" : "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: ownerAuthHeader
            },
            body: JSON.stringify(payload)
        });
        if (res.status === 401) {
            clearOwnerAuth(false);
            throw new Error("Unauthorized. Please log in as Owner.");
        }
        if (!res.ok) throw new Error(await extractError(res));

        closeDrawer();
        await loadLibrary();
        toast(id ? "Saved changes" : "Added to library");
    } catch (err) {
        formError.textContent = err.message || "Failed to save.";
        formError.classList.remove("hidden");
    } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = "Save";
    }
}

async function handleDelete() {
    if (!isOwner()) return;
    const id = document.getElementById("itemId").value;
    const title = document.getElementById("itemTitle").value;
    if (!id || !confirm(`Remove "${title}" from your library?`)) return;

    try {
        const res = await fetch(`${API_MEDIA}/${id}`, {
            method: "DELETE",
            headers: { Authorization: ownerAuthHeader }
        });
        if (res.status === 401) {
            clearOwnerAuth(false);
            throw new Error("Unauthorized. Please log in as Owner.");
        }
        if (!res.ok) throw new Error(await extractError(res));
        closeDrawer();
        await loadLibrary();
        toast(`Removed "${title}"`);
    } catch (err) {
        toast(err.message || "Delete failed.", true);
    }
}

// Helpers
function coverSrc(url) {
    if (!url) return "";
    if (url.startsWith("https://uploads.mangadex.org/")) {
        return `${API_COVER_PROXY}?url=${encodeURIComponent(url)}`;
    }
    return url;
}

async function extractError(res) {
    try {
        const data = await res.json();
        if (data.fields) {
            return Object.entries(data.fields).map(([k, v]) => `${k}: ${v}`).join(" | ");
        }
        return data.message || data.error || `Error ${res.status}`;
    } catch {
        return `Error ${res.status}`;
    }
}

function formatEnum(val) {
    if (val === "IN_PROGRESS") return "Active";
    if (val === "PLANNING") return "Planned";
    return String(val || "").toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function esc(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function makeEmptyCover(title) {
    const d = document.createElement("div");
    d.className = "cover-empty";
    d.textContent = title || "No Cover";
    return d;
}

function toast(msg, isError = false) {
    const el = document.createElement("div");
    el.className = isError ? "toast error" : "toast";
    el.textContent = msg;
    toastRoot.appendChild(el);
    setTimeout(() => el.remove(), 2800);
}
