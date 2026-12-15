const API_MEDIA = "/api/media";
const API_EXTERNAL = "/api/external/search";

let libraryItems = [];
let externalSearchCache = [];
let searchTimer = null;

// DOM Elements
const statTotal = document.getElementById("statTotal");
const statInProgress = document.getElementById("statInProgress");
const statCompleted = document.getElementById("statCompleted");
const statPlanning = document.getElementById("statPlanning");

const externalSearchForm = document.getElementById("externalSearchForm");
const externalQuery = document.getElementById("externalQuery");
const externalType = document.getElementById("externalType");
const externalSearchBtn = document.getElementById("externalSearchBtn");
const externalResults = document.getElementById("externalResults");
const clearExternalBtn = document.getElementById("clearExternalBtn");

const librarySearch = document.getElementById("librarySearch");
const filterType = document.getElementById("filterType");
const filterStatus = document.getElementById("filterStatus");
const mediaGrid = document.getElementById("mediaGrid");
const emptyState = document.getElementById("emptyState");

const openAddModalBtn = document.getElementById("openAddModalBtn");
const mediaModal = document.getElementById("mediaModal");
const modalTitle = document.getElementById("modalTitle");
const closeModalBtn = document.getElementById("closeModalBtn");
const cancelModalBtn = document.getElementById("cancelModalBtn");
const mediaForm = document.getElementById("mediaForm");
const formError = document.getElementById("formError");
const saveBtn = document.getElementById("saveBtn");
const toastContainer = document.getElementById("toastContainer");

// Initial Load
document.addEventListener("DOMContentLoaded", () => {
    loadLibrary();
});

// Event Listeners
externalSearchForm.addEventListener("submit", handleExternalSearch);
clearExternalBtn.addEventListener("click", () => {
    externalSearchCache = [];
    externalResults.innerHTML = "";
    externalResults.classList.add("hidden");
    clearExternalBtn.classList.add("hidden");
});

librarySearch.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(loadLibrary, 250);
});
filterType.addEventListener("change", loadLibrary);
filterStatus.addEventListener("change", loadLibrary);

openAddModalBtn.addEventListener("click", () => openModal());
closeModalBtn.addEventListener("click", closeModal);
cancelModalBtn.addEventListener("click", closeModal);
mediaModal.addEventListener("click", (e) => {
    if (e.target === mediaModal) closeModal();
});
mediaForm.addEventListener("submit", handleSaveMedia);

// Event Delegation for External Results
externalResults.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const item = externalSearchCache[Number(btn.dataset.index)];
    if (!item) return;

    if (btn.dataset.action === "quick-add") {
        quickAddExternal(item, btn);
    } else if (btn.dataset.action === "prefill") {
        openModal({
            title: item.title,
            type: item.type,
            status: "PLANNING",
            currentProgress: 0,
            totalUnits: item.totalUnits,
            rating: null,
            coverImageUrl: item.coverImageUrl,
            notes: ""
        });
    }
});

// Event Delegation for Library Cards
mediaGrid.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const item = libraryItems.find((m) => m.id === id);
    if (!item) return;

    if (btn.dataset.action === "increment") {
        incrementProgress(item);
    } else if (btn.dataset.action === "edit") {
        openModal(item);
    } else if (btn.dataset.action === "delete") {
        deleteMedia(item);
    }
});

// Fetch Saved Library (exercises backend search/type/status endpoints + combines cleanly)
async function loadLibrary() {
    const search = librarySearch.value.trim();
    const type = filterType.value;
    const status = filterStatus.value;

    let url = API_MEDIA;
    if (search) {
        url += `?search=${encodeURIComponent(search)}`;
    } else if (type) {
        url += `?type=${encodeURIComponent(type)}`;
    } else if (status) {
        url += `?status=${encodeURIComponent(status)}`;
    }

    try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(await extractErrorMessage(res));

        let items = await res.json();

        // Update stats when viewing full unfiltered list
        if (!search && !type && !status) {
            updateStats(items);
        }

        // Apply any secondary filter if user combined multiple filters
        if (type) items = items.filter((i) => i.type === type);
        if (status) items = items.filter((i) => i.status === status);

        libraryItems = items;
        renderLibrary(items);
    } catch (err) {
        showToast(err.message || "Failed to load library.", "error");
    }
}

async function refreshStats() {
    try {
        const res = await fetch(API_MEDIA);
        if (res.ok) {
            const all = await res.json();
            updateStats(all);
        }
    } catch (_) {
        // Ignore silent stats error
    }
}

function updateStats(allItems) {
    statTotal.textContent = allItems.length;
    statInProgress.textContent = allItems.filter((i) => i.status === "IN_PROGRESS").length;
    statCompleted.textContent = allItems.filter((i) => i.status === "COMPLETED").length;
    statPlanning.textContent = allItems.filter((i) => i.status === "PLANNING").length;
}

// Kitsu Search
async function handleExternalSearch(e) {
    e.preventDefault();
    const query = externalQuery.value.trim();
    const type = externalType.value;
    if (!query) return;

    externalSearchBtn.disabled = true;
    externalSearchBtn.textContent = "Searching...";

    try {
        const res = await fetch(
            `${API_EXTERNAL}?query=${encodeURIComponent(query)}&type=${encodeURIComponent(type)}`
        );
        if (!res.ok) throw new Error(await extractErrorMessage(res));

        externalSearchCache = await res.json();
        renderExternalResults(externalSearchCache);
    } catch (err) {
        showToast(err.message || "External search failed.", "error");
    } finally {
        externalSearchBtn.disabled = false;
        externalSearchBtn.textContent = "Search";
    }
}

function renderExternalResults(items) {
    externalResults.classList.remove("hidden");
    clearExternalBtn.classList.remove("hidden");

    if (!items.length) {
        externalResults.innerHTML = `<p style="color: var(--muted); font-size: 0.9rem;">No results found on Kitsu for that query.</p>`;
        return;
    }

    externalResults.innerHTML = items
        .map((item, idx) => {
            const units = item.totalUnits ? `${item.totalUnits} ${item.type === "ANIME" ? "eps" : "chs"}` : "Ongoing / Unknown";
            const imgHtml = item.coverImageUrl
                ? `<img class="external-thumb" src="${escapeHtml(item.coverImageUrl)}" alt="">`
                : `<div class="external-thumb"></div>`;

            return `
                <div class="external-card">
                    ${imgHtml}
                    <div class="external-info">
                        <div class="external-title" title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</div>
                        <div class="external-meta">${formatLabel(item.type)} &bull; ${escapeHtml(units)}</div>
                        <div class="external-actions">
                            <button class="btn btn-primary btn-sm" data-action="quick-add" data-index="${idx}">+ Quick Add</button>
                            <button class="btn btn-secondary btn-sm" data-action="prefill" data-index="${idx}">Customize</button>
                        </div>
                    </div>
                </div>
            `;
        })
        .join("");
}

async function quickAddExternal(item, button) {
    button.disabled = true;
    button.textContent = "Adding...";

    const payload = {
        title: item.title,
        type: item.type,
        status: "PLANNING",
        currentProgress: 0,
        totalUnits: item.totalUnits,
        rating: null,
        coverImageUrl: item.coverImageUrl || "",
        notes: ""
    };

    try {
        const res = await fetch(API_MEDIA, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error(await extractErrorMessage(res));

        showToast(`Added "${item.title}" to library!`, "success");
        await loadLibrary();
        await refreshStats();
        button.textContent = "Added";
    } catch (err) {
        showToast(err.message || "Could not add item.", "error");
        button.disabled = false;
        button.textContent = "+ Quick Add";
    }
}

// Render Library Grid
function renderLibrary(items) {
    if (!items.length) {
        mediaGrid.innerHTML = "";
        emptyState.classList.remove("hidden");
        return;
    }

    emptyState.classList.add("hidden");
    mediaGrid.innerHTML = items
        .map((item) => {
            const unitLabel = item.type === "ANIME" || item.type === "WEB_SERIES" ? "Ep" : "Ch";
            const totalText = item.totalUnits ? `/ ${item.totalUnits}` : "";
            const percent = item.totalUnits
                ? Math.min(100, Math.round((item.currentProgress / item.totalUnits) * 100))
                : item.status === "COMPLETED" ? 100 : 0;

            const coverHtml = item.coverImageUrl
                ? `<img src="${escapeHtml(item.coverImageUrl)}" alt="${escapeHtml(item.title)}" onerror="this.replaceWith(createFallbackCover(this.alt))">`
                : `<div class="cover-placeholder">${escapeHtml(item.title)}</div>`;

            const ratingHtml = item.rating
                ? `<span class="badge badge-rating">&#9733; ${item.rating}/10</span>`
                : "";

            const notesHtml = item.notes
                ? `<p class="card-notes" title="${escapeHtml(item.notes)}">${escapeHtml(item.notes)}</p>`
                : "";

            return `
                <article class="media-card">
                    <div class="cover-wrap">
                        ${coverHtml}
                        <div class="badge-row">
                            <span class="badge">${formatLabel(item.type)}</span>
                            ${ratingHtml}
                        </div>
                    </div>
                    <div class="card-body">
                        <h3 class="card-title" title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</h3>
                        <span class="status-pill status-${escapeHtml(item.status)}">${formatLabel(item.status)}</span>
                        <div class="progress-block">
                            <div class="progress-head">
                                <span>${unitLabel} ${item.currentProgress} ${totalText}</span>
                                <button class="btn btn-secondary btn-sm" data-action="increment" data-id="${item.id}">+1</button>
                            </div>
                            <div class="progress-bar">
                                <div class="progress-fill" style="width: ${percent}%"></div>
                            </div>
                        </div>
                        ${notesHtml}
                        <div class="card-actions">
                            <button class="btn btn-secondary btn-sm" data-action="edit" data-id="${item.id}">Edit</button>
                            <button class="btn btn-danger btn-sm" data-action="delete" data-id="${item.id}">Delete</button>
                        </div>
                    </div>
                </article>
            `;
        })
        .join("");
}

// +1 Quick Progress Update
async function incrementProgress(item) {
    const nextProgress = item.currentProgress + 1;
    let nextStatus = item.status;

    if (item.totalUnits && nextProgress >= item.totalUnits) {
        nextStatus = "COMPLETED";
    } else if (item.status === "PLANNING") {
        nextStatus = "IN_PROGRESS";
    }

    const payload = {
        title: item.title,
        type: item.type,
        status: nextStatus,
        currentProgress: item.totalUnits ? Math.min(nextProgress, item.totalUnits) : nextProgress,
        totalUnits: item.totalUnits,
        rating: item.rating,
        coverImageUrl: item.coverImageUrl || "",
        notes: item.notes || ""
    };

    try {
        const res = await fetch(`${API_MEDIA}/${item.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error(await extractErrorMessage(res));

        await loadLibrary();
        await refreshStats();
        showToast(`Updated "${item.title}" to ${payload.currentProgress}`, "success");
    } catch (err) {
        showToast(err.message || "Could not update progress.", "error");
    }
}

// Modal Open / Close / Save
function openModal(item = null) {
    formError.classList.add("hidden");
    formError.textContent = "";

    const isEdit = item && item.id != null;
    modalTitle.textContent = isEdit ? "Edit Media" : "Add Media";
    document.getElementById("itemId").value = isEdit ? item.id : "";
    document.getElementById("itemTitle").value = item?.title || "";
    document.getElementById("itemType").value = item?.type || "ANIME";
    document.getElementById("itemStatus").value = item?.status || "PLANNING";
    document.getElementById("itemProgress").value = item?.currentProgress ?? 0;
    document.getElementById("itemTotalUnits").value = item?.totalUnits ?? "";
    document.getElementById("itemRating").value = item?.rating ?? "";
    document.getElementById("itemCoverUrl").value = item?.coverImageUrl || "";
    document.getElementById("itemNotes").value = item?.notes || "";

    mediaModal.classList.remove("hidden");
}

function closeModal() {
    mediaModal.classList.add("hidden");
}

async function handleSaveMedia(e) {
    e.preventDefault();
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

    const method = id ? "PUT" : "POST";
    const url = id ? `${API_MEDIA}/${id}` : API_MEDIA;

    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";

    try {
        const res = await fetch(url, {
            method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error(await extractErrorMessage(res));

        closeModal();
        await loadLibrary();
        await refreshStats();
        showToast(id ? "Changes saved!" : "Added to library!", "success");
    } catch (err) {
        formError.textContent = err.message || "Failed to save item.";
        formError.classList.remove("hidden");
    } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = "Save";
    }
}

async function deleteMedia(item) {
    if (!confirm(`Delete "${item.title}" from your library?`)) return;

    try {
        const res = await fetch(`${API_MEDIA}/${item.id}`, { method: "DELETE" });
        if (!res.ok) throw new Error(await extractErrorMessage(res));

        await loadLibrary();
        await refreshStats();
        showToast(`Deleted "${item.title}".`, "success");
    } catch (err) {
        showToast(err.message || "Failed to delete item.", "error");
    }
}

// Helpers
async function extractErrorMessage(res) {
    try {
        const data = await res.json();
        if (data.fields) {
            return Object.entries(data.fields)
                .map(([field, msg]) => `${field}: ${msg}`)
                .join(" | ");
        }
        return data.message || data.error || `Request failed (${res.status})`;
    } catch {
        return `Request failed (${res.status})`;
    }
}

function formatLabel(enumValue) {
    return String(enumValue || "").replace(/_/g, " ");
}

function escapeHtml(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function createFallbackCover(title) {
    const div = document.createElement("div");
    div.className = "cover-placeholder";
    div.textContent = title || "No Cover";
    return div;
}

function showToast(message, type = "info") {
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), 3500);
}
