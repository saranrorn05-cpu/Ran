/* View-only catalog cards live in the same grid, but never in state.foods or the cart. */
(() => {
    "use strict";
    const grid = document.getElementById("foodGrid");
    if (!grid || typeof renderFoods !== "function") return;
    const original = renderFoods;
    let previews = [];
    const count = document.createElement("p");
    count.className = "text-sm text-slate-600 px-3 md:px-0 mb-3";
    count.setAttribute("aria-live", "polite");
    grid.before(count);

    function previewCard(row) {
        const photo = row.photo;
        const image = photo ? `<figure class="m-0">
            <img src="${escapeHtml(photo[0])}" alt="${escapeHtml(row.name)}" loading="lazy" referrerpolicy="no-referrer" class="w-full aspect-square object-cover">
            <figcaption class="px-2 pt-1 text-[10px] text-slate-600">រូបយោង · មិនមែនរូបស្តុកហាង · <a href="${escapeHtml(photo[1])}" target="_blank" rel="noopener noreferrer">${escapeHtml(photo[2])}</a> · <a href="${escapeHtml(photo[4])}" target="_blank" rel="noopener noreferrer">${escapeHtml(photo[3])}</a></figcaption></figure>` : "";
        return `<article class="product-card bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100" data-catalog-only>
            ${image}<div class="p-3"><h3 class="text-sm font-bold">${escapeHtml(row.name)}</h3>
            <p class="text-xs text-slate-600">${escapeHtml(row.subgroup)}</p>
            <p class="text-xs text-amber-800">មិនទាន់បើកលក់</p></div></article>`;
    }

    renderFoods = function renderStoreCatalog() {
        if (!previews.length || state.catalogError || state.selectedCategory === "guides") {
            count.textContent = "";
            return original();
        }
        const needle = state.search.toLowerCase().trim();
        const current = state.foods.filter(food => {
            const loc = String(food.location || "ភ្នំពេញ");
            const location = !state.selectedLocation || state.selectedLocation === "all" ||
                loc.toLowerCase().includes(state.selectedLocation.toLowerCase());
            return matchesUnifiedCategory(food,state.selectedCategory) && location &&
                (state.selectedSpeed === "all" || deliverySpeedKey(food) === state.selectedSpeed) &&
                offerMatches(food) &&
                `${food.name} ${window.KCStoreLanguage?.productName(food.name,"en") || ""} ${window.KCStoreLanguage?.productName(food.name,"km") || ""} ${food.description || ""} ${food.category_name || ""} ${loc}`.toLowerCase().includes(needle);
        });

        const filter = state.selectedCategory || "all";
        const showPreviews = (!state.selectedLocation || state.selectedLocation === "all") &&
            state.selectedSpeed === "all" && (!state.selectedOffer || state.selectedOffer === "all");
        const remaining = showPreviews ? previews.filter(row =>
            (filter === row.group || matchesUnifiedCategory({category_id: row.category}, filter)) &&
            `${row.name} ${window.KCStoreLanguage?.productName(row.name,"en") || ""} ${window.KCStoreLanguage?.productName(row.name,"km") || ""} ${row.subgroup}`.toLowerCase().includes(needle)) : [];
        const cards = current.map(row=>[row,false]).concat(remaining.map(row=>[row,true]));
        const orderable = current.filter(row => Number(row.stock) > 0).length;
        const soldOut = current.length - orderable;
        count.textContent = cards.length
            ? `ទំនិញ ${cards.length} មុខ · អាចកម្មង់ ${orderable} · អស់ស្តុក ${soldOut} · មិនទាន់បើកលក់ ${remaining.length}`
            : "";
        if (!cards.length) return original();
        const page = paginateItems(cards, "foodPage", "#foodPagination");
        grid.innerHTML = page.map(([row,preview])=>preview ? previewCard(row) : foodCardTemplate(row)).join("");
    };

    fetch("/api/public/catalog-grid", {credentials:"same-origin"})
        .then(res=>res.ok ? res.json() : null)
        .then(result=>{ if (Array.isArray(result?.products)) { previews = result.products; renderFoods(); } })
        .catch(()=>{}); // Existing sellable products remain available if the read-only feed fails.
})();
