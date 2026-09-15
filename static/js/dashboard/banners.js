const bannerState = {
    banners: [],
    foods: [],
    editingId: "",
    objectUrl: "",
};

function bannerForm() {
    return document.querySelector("#bannerForm");
}

function bannerById(id) {
    return bannerState.banners.find((banner) => String(banner.id) === String(id));
}

function bannerStatusClass(banner) {
    return banner.is_active ? "active" : "inactive";
}

function bannerStatusLabel(banner) {
    if (banner.is_active) return "Active";
    return banner.status === "Active" ? "Scheduled / Expired" : "Inactive";
}

function bannerDateLabel(banner) {
    const start = banner.start_date || "Now";
    const end = banner.end_date || "No expiry";
    return `${escapeHtml(start)}<br><small>${escapeHtml(end)}</small>`;
}

function bannerTargetLabel(banner) {
    if (banner.link_url) return escapeHtml(banner.link_url);
    if (banner.food_name) return `Food: ${escapeHtml(banner.food_name)}`;
    if (banner.food_id) return `Food: ${escapeHtml(banner.food_id)}`;
    return "No link";
}

function bannerImageHtml(banner) {
    if (!banner.image) return `<span class="banner-thumb"></span>`;
    return `<img class="banner-thumb" src="${escapeHtml(banner.image)}" alt="${escapeHtml(banner.title || "Banner")}">`;
}

function renderBannerFoodOptions() {
    const select = document.querySelector("#bannerFood");
    if (!select) return;
    const current = select.value;
    select.innerHTML = `<option value="">No food link</option>` + bannerState.foods.map((food) => `
        <option value="${escapeHtml(food.id)}">${escapeHtml(food.name || "Food")} - ${money(food.price)}</option>
    `).join("");
    if (current) select.value = current;
}

function renderBannerTable() {
    const node = document.querySelector("#bannerTable");
    const badge = document.querySelector("#bannerCountBadge");
    if (badge) badge.textContent = `${bannerState.banners.length} banners`;
    if (!node) return;
    if (!bannerState.banners.length) {
        node.innerHTML = `
            <div class="empty-state p-8 text-center bg-gray-50/50 rounded-2xl border border-dashed border-gray-200">
                <i class="fas fa-images text-gray-400 text-3xl mb-2" aria-hidden="true"></i>
                <strong class="text-sm font-bold text-gray-700 block">No banners yet</strong>
                <span class="text-xs text-gray-500">Create your first homepage promotion banner above.</span>
            </div>
        `;
        return;
    }

    node.innerHTML = `
        <!-- Mobile Card List (Visible on mobile < 768px) -->
        <div class="space-y-3 md:hidden">
            ${bannerState.banners.map((banner) => {
                const isActive = banner.is_active;
                const statusBadgeClass = isActive
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-gray-100 text-gray-600 border-gray-200";
                
                return `
                <div class="bg-white p-3.5 rounded-2xl border border-gray-100 shadow-sm flex flex-col gap-3 hover:shadow-md transition">
                    <div class="flex items-start gap-3 min-w-0">
                        <!-- Top/Left: Banner Thumbnail -->
                        <div class="w-24 h-14 rounded-lg overflow-hidden flex-shrink-0 bg-gray-100 shadow-sm flex items-center justify-center">
                            ${banner.image
                                ? `<img src="${escapeHtml(banner.image)}" alt="${escapeHtml(banner.title || "Banner")}" class="w-24 h-14 rounded-lg object-cover shadow-sm">`
                                : `<div class="w-24 h-14 rounded-lg bg-gray-100 flex items-center justify-center text-gray-400 text-xs"><i class="fas fa-image text-base"></i></div>`
                            }
                        </div>
                        <!-- Middle: Bold Title (truncate to 2 lines), Target Link, Expiry Date -->
                        <div class="min-w-0 flex-1">
                            <strong class="text-sm font-bold text-gray-900 block line-clamp-2 leading-tight mb-1">${escapeHtml(banner.title || "-")}</strong>
                            <div class="text-xs text-gray-500 truncate mb-1">
                                <i class="fas fa-link text-gray-400 mr-1 text-[10px]"></i>${bannerTargetLabel(banner)}
                            </div>
                            <div class="text-[11px] text-gray-400 flex items-center gap-1">
                                <i class="fas fa-calendar-alt text-[10px]"></i>
                                <span>${escapeHtml(banner.start_date || "Now")} &rarr; ${escapeHtml(banner.end_date || "No expiry")}</span>
                            </div>
                        </div>
                    </div>
                    
                    <!-- Right/Bottom: Status Badge and Action Buttons -->
                    <div class="flex items-center justify-between gap-2 pt-2 border-t border-gray-100 flex-shrink-0">
                        <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusBadgeClass}">
                            ${escapeHtml(bannerStatusLabel(banner))}
                        </span>
                        <div class="flex items-center gap-1.5">
                            <button type="button" class="px-3 py-1.5 rounded-xl border border-gray-200 text-gray-700 text-xs font-bold hover:bg-gray-50 active:scale-95 transition flex items-center gap-1" data-edit-banner="${escapeHtml(banner.id)}">
                                <i class="fas fa-pen text-[10px] text-blue-500"></i> Edit
                            </button>
                            <button type="button" class="px-3 py-1.5 rounded-xl border border-rose-200 text-rose-600 text-xs font-bold hover:bg-rose-50 active:scale-95 transition flex items-center gap-1" data-delete-banner="${escapeHtml(banner.id)}">
                                <i class="fas fa-trash text-[10px]"></i> Delete
                            </button>
                        </div>
                    </div>
                </div>
                `;
            }).join("")}
        </div>

        <!-- Desktop Table (hidden on mobile, visible on md >= 768px) -->
        <div class="hidden md:block overflow-x-auto">
            <table class="w-full text-left border-collapse">
                <thead class="bg-gray-50/80 border-b border-gray-100 text-gray-600 text-xs font-bold">
                    <tr>
                        <th class="p-3">Preview</th>
                        <th class="p-3">Title</th>
                        <th class="p-3">Target</th>
                        <th class="p-3">Dates</th>
                        <th class="p-3">Status</th>
                        <th class="p-3">Order</th>
                        <th class="p-3">Action</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-gray-100 text-xs">
                    ${bannerState.banners.map((banner) => `
                        <tr class="hover:bg-gray-50/70 transition">
                            <td class="p-3">${bannerImageHtml(banner)}</td>
                            <td class="p-3">
                                <strong class="text-xs font-bold text-gray-900 block">${escapeHtml(banner.title || "-")}</strong>
                                <small class="text-gray-500">${escapeHtml(banner.subtitle || "")}</small>
                            </td>
                            <td class="p-3 text-gray-600">${bannerTargetLabel(banner)}</td>
                            <td class="p-3 text-gray-600">${bannerDateLabel(banner)}</td>
                            <td class="p-3"><span class="banner-status ${bannerStatusClass(banner)}">${escapeHtml(bannerStatusLabel(banner))}</span></td>
                            <td class="p-3 font-semibold text-gray-700">${Number(banner.sort_order || 0)}</td>
                            <td class="p-3">
                                <div class="banner-row-actions">
                                    <button type="button" class="px-2.5 py-1 rounded-lg border border-gray-200 text-gray-700 text-xs font-bold hover:bg-gray-50 transition" data-edit-banner="${escapeHtml(banner.id)}"><i class="fas fa-pen text-blue-500"></i> Edit</button>
                                    <button type="button" class="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-600 text-xs font-bold hover:bg-rose-50 transition" data-delete-banner="${escapeHtml(banner.id)}"><i class="fas fa-trash"></i> Delete</button>
                                </div>
                            </td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        </div>
    `;
}

function resetBannerPreview() {
    if (bannerState.objectUrl) URL.revokeObjectURL(bannerState.objectUrl);
    bannerState.objectUrl = "";
    const imageNode = document.querySelector("#bannerPreviewImage");
    if (imageNode) imageNode.innerHTML = `<i class="fas fa-image" aria-hidden="true"></i>`;
    document.querySelector("#bannerPreviewTitle").textContent = "Promotion title";
    document.querySelector("#bannerPreviewSubtitle").textContent = "Subtitle will appear here before the banner is shown on the homepage.";
}

function setBannerPreviewImage(src) {
    const imageNode = document.querySelector("#bannerPreviewImage");
    if (!imageNode) return;
    if (!src) {
        imageNode.innerHTML = `<i class="fas fa-image" aria-hidden="true"></i>`;
        return;
    }
    imageNode.innerHTML = `<img src="${escapeHtml(src)}" alt="Banner preview">`;
}

function syncBannerPreview() {
    const form = bannerForm();
    if (!form) return;
    document.querySelector("#bannerPreviewTitle").textContent = form.elements.title.value || "Promotion title";
    document.querySelector("#bannerPreviewSubtitle").textContent = form.elements.subtitle.value || "Subtitle will appear here before the banner is shown on the homepage.";
}

function resetBannerForm() {
    const form = bannerForm();
    if (!form) return;
    bannerState.editingId = "";
    form.reset();
    form.elements.banner_id.value = "";
    form.elements.image_url.value = "";
    form.elements.sort_order.value = "0";
    form.elements.status.value = "Active";
    document.querySelector("#bannerFormTitle").innerHTML = `<i class="fas fa-wand-magic-sparkles" aria-hidden="true"></i> Create Banner`;
    document.querySelector("#bannerSubmitBtn").innerHTML = `<i class="fas fa-save" aria-hidden="true"></i> Save Banner`;
    resetBannerPreview();
}

function editBanner(id) {
    const banner = bannerById(id);
    const form = bannerForm();
    if (!banner || !form) return;
    bannerState.editingId = String(id);
    form.elements.banner_id.value = banner.id || "";
    form.elements.title.value = banner.title || "";
    form.elements.subtitle.value = banner.subtitle || "";
    form.elements.image_url.value = banner.image || "";
    form.elements.link_url.value = banner.link_url || "";
    form.elements.food_id.value = banner.food_id || "";
    form.elements.sort_order.value = Number(banner.sort_order || 0);
    form.elements.start_date.value = banner.start_date || "";
    form.elements.end_date.value = banner.end_date || "";
    form.elements.status.value = banner.status || "Active";
    form.elements.image_file.value = "";
    document.querySelector("#bannerFormTitle").innerHTML = `<i class="fas fa-pen-to-square" aria-hidden="true"></i> Edit Banner`;
    document.querySelector("#bannerSubmitBtn").innerHTML = `<i class="fas fa-save" aria-hidden="true"></i> Update Banner`;
    setBannerPreviewImage(banner.image || "");
    syncBannerPreview();
    window.scrollTo({ top: 0, behavior: "smooth" });
}

async function deleteBanner(id) {
    const banner = bannerById(id);
    if (!banner) return;
    if (!window.confirm(`Delete banner "${banner.title || id}"?`)) return;
    try {
        await api(`/banners/${encodeURIComponent(id)}`, { method: "DELETE" });
        if (bannerState.editingId === String(id)) resetBannerForm();
        await loadBanners();
        toast("Banner deleted");
    } catch (error) {
        toast(error.message);
    }
}

async function submitBanner(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = document.querySelector("#bannerSubmitBtn");
    const formData = new FormData(form);
    const editingId = form.elements.banner_id.value;
    if (!formData.get("title")) {
        toast("Banner title is required");
        return;
    }
    submit.disabled = true;
    try {
        const path = editingId ? `/banners/${encodeURIComponent(editingId)}` : "/banners";
        const method = editingId ? "PUT" : "POST";
        await api(path, { method, body: formData });
        await loadBanners();
        resetBannerForm();
        toast(editingId ? "Banner updated" : "Banner created");
    } catch (error) {
        toast(error.message);
    } finally {
        submit.disabled = false;
    }
}

async function loadBanners() {
    const data = await api("/banners?include_inactive=true");
    bannerState.banners = data.banners || [];
    state.banners = bannerState.banners;
    renderBannerTable();
}

async function loadBannerPageData() {
    const [foods, banners] = await Promise.all([
        api("/foods?include_inactive=true").catch(() => ({ foods: [] })),
        api("/banners?include_inactive=true").catch(() => ({ banners: [] })),
    ]);
    bannerState.foods = foods.foods || [];
    bannerState.banners = banners.banners || [];
    state.foods = bannerState.foods;
    state.banners = bannerState.banners;
    renderBannerFoodOptions();
    renderBannerTable();
}

function bindBannerEvents() {
    const form = bannerForm();
    form?.addEventListener("submit", submitBanner);
    form?.addEventListener("input", syncBannerPreview);
    form?.addEventListener("change", syncBannerPreview);
    document.querySelector("#bannerResetBtn")?.addEventListener("click", resetBannerForm);
    document.querySelector("#bannerImage")?.addEventListener("change", (event) => {
        const file = event.target.files?.[0];
        if (!file) {
            setBannerPreviewImage(form?.elements.image_url.value || "");
            return;
        }
        if (bannerState.objectUrl) URL.revokeObjectURL(bannerState.objectUrl);
        bannerState.objectUrl = URL.createObjectURL(file);
        setBannerPreviewImage(bannerState.objectUrl);
    });
    document.querySelector("#bannerTable")?.addEventListener("click", (event) => {
        const edit = event.target.closest("[data-edit-banner]");
        const remove = event.target.closest("[data-delete-banner]");
        if (edit) editBanner(edit.dataset.editBanner);
        if (remove) deleteBanner(remove.dataset.deleteBanner);
    });
}

document.addEventListener("DOMContentLoaded", async () => {
    if (!checkAccess(["Admin"])) return;
    bindBannerEvents();
    resetBannerPreview();
    try {
        await loadBannerPageData();
    } catch (error) {
        toast(error.message);
    }
});
