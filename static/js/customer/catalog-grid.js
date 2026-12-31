/* Customer catalog shows only active, sellable listings. Draft source records are retained. */
(() => {
    "use strict";
    const grid = document.getElementById("foodGrid");
    if (!grid || typeof renderFoods !== "function") return;
    const original = renderFoods;
    const count = document.createElement("p");
    count.className = "text-sm text-slate-600 px-3 md:px-0 mb-3";
    count.setAttribute("aria-live", "polite");
    grid.before(count);
    renderFoods = function renderStoreCatalog() {
        if (!state.catalogLoaded || state.catalogError || state.selectedCategory === "guides") {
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
        const orderable = current.filter(row => Number(row.stock) > 0).length;
        count.textContent = current.length
            ? `ទំនិញ ${current.length} មុខ · អាចកម្មង់ ${orderable} · អស់ស្តុក ${current.length-orderable}`
            : "";
        return original();
    };
    renderFoods();
})();
