/**
 * Separate product pages for insert, update, and delete workflows.
 */
const productPageState = {
    foods: [],
    drafts: [],
    draftLoadFailed: false,
    categories: [],
    indexSearch: "",
    updateSearch: "",
    deleteSearch: "",
    editingCategoryId: "",
    stockFilter: "all",
};

const DEFAULT_PRODUCT_LOW_STOCK_LIMIT = 5;

function productLowStockLimit() {
    return Number(state.settings?.low_stock_threshold ?? DEFAULT_PRODUCT_LOW_STOCK_LIMIT);
}

async function loadProductData() {
    const showDrafts = productPageMode() === "hub" && !!document.getElementById("product-draft-editor") && normalizeRole(state.user?.role_name) === "admin";
    const [categories, foods, settings, drafts] = await Promise.all([
        api("/categories?include_inactive=true", { cache: "no-store" }).catch(() => ({ categories: [] })),
        api("/foods?include_inactive=true", { cache: "no-store" }).catch(() => ({ foods: [] })),
        api("/settings/public", { cache: "no-store" }).catch(() => ({ settings: null })),
        showDrafts ? api("/admin/catalog-drafts", { cache: "no-store" }).catch(() => null) : null,
    ]);
    productPageState.categories = categories.categories || [];
    productPageState.foods = foods.foods || [];
    state.settings = settings.settings || state.settings;
    productPageState.draftLoadFailed = showDrafts && !drafts;
    if (drafts) productPageState.drafts = drafts.groups.flatMap(group => group.items.map(item => ({ ...item, group: group.label })));
}

function productPageMode() {
    return document.querySelector("[data-product-page]")?.dataset.productPage || "";
}

function productCategoryOptions(selectedId = "") {
    if (!productPageState.categories.length) {
        return `<option value="" disabled selected>មិនទាន់មានប្រភេទ</option>`;
    }
    return productPageState.categories.map((category) => {
        const selected = String(category.id) === String(selectedId) ? "selected" : "";
        const inactive = category.status === "Inactive" ? " (Inactive)" : "";
        return `<option value="${escapeHtml(category.id)}" ${selected}>${escapeHtml(category.name)}${inactive}</option>`;
    }).join("");
}

function fillCategorySelect(form, selectedId = "") {
    const select = form?.querySelector("select[name='category_id']");
    if (select) select.innerHTML = productCategoryOptions(selectedId);
}

function buildProductFormData(formNode) {
    const form = new FormData(formNode);
    // FastAPI expects numbers, not empty strings for optional number fields
    if (form.get("original_price") === "") form.set("original_price", "0");
    if (form.get("discount_percent") === "") form.set("discount_percent", "0");
    if (!String(form.get("unit_type") || "").trim()) form.delete("unit_type");
    ["variations_json", "addons_json"].forEach((field) => {
        const value = String(form.get(field) || "").trim();
        if (!value) form.delete(field);
    });
    return form;
}

function filteredProducts(searchValue) {
    const needle = searchValue.toLowerCase();
    return productPageState.foods.filter((food) => {
        const status = String(food.status || "").toLowerCase();
        if (productPageState.stockFilter === "active" && status !== "active") return false;
        if (productPageState.stockFilter === "inactive" && status === "active") return false;
        if (productPageState.stockFilter === "low" && food.stock > productLowStockLimit()) return false;
        if (productPageState.stockFilter === "high" && food.stock < 20) return false;

        const haystack = `${food.name} ${food.category_name || ""} ${food.description || ""} ${food.status || ""}`.toLowerCase();
        return haystack.includes(needle);
    });
}

function productPriceHtml(food) {
    const discount = discountPercent(food);
    return `
        <div class="dashboard-price-stack">
            ${discount ? `<span>${money(originalPrice(food))}</span>` : ""}
            <strong>${money(food.price)}</strong>
            ${discount ? `<em>ចុះ ${discount}%</em>` : ""}
        </div>
    `;
}

function productSummaryHtml(food, showCategory = true) {
    const category = showCategory ? `<br><span>${escapeHtml(food.category_name || "មិនទាន់មានប្រភេទ")}</span>` : "";
    const image = food.image ? `<img src="${escapeHtml(food.image)}" alt="${escapeHtml(food.name)}" class="table-product-img">` : `<div class="table-product-img-placeholder"><i class="fas fa-image"></i></div>`;
    return `
        <div class="table-product-identity">
            ${image}
            <div>
                <strong>${escapeHtml(food.name)}</strong>${category}
            </div>
        </div>
    `;
}

function productIdFromUrl() {
    const params = new URLSearchParams(window.location.search);
    if (params.has("choose")) {
        sessionStorage.removeItem("selectedProductForUpdate");
        return "";
    }
    return params.get("id") || sessionStorage.getItem("selectedProductForUpdate") || "";
}

function productDashboardHref(path) {
    return typeof dashboardPathForCurrentRole === "function" ? dashboardPathForCurrentRole(path) : path;
}

function storeSelectedProduct(foodId) {
    if (foodId) sessionStorage.setItem("selectedProductForUpdate", foodId);
}

function renderFoodStats() {
    const node = document.querySelector("#foodStatsGrid");
    if (!node) return;

    const total = productPageState.foods.length;
    const drafts = productPageState.drafts.length;
    const active = productPageState.foods.filter((f) => String(f.status || "").toLowerCase() === "active").length;
    const inactive = total - active;
    const highStock = productPageState.foods.filter((f) => f.stock >= 20).length;
    const lowStock = productPageState.foods.filter((f) => f.stock <= productLowStockLimit()).length;

    const filter = productPageState.stockFilter;

    node.innerHTML = `
        <article class="product-kpi-card ${filter === 'all' ? 'active' : ''}" data-stock-filter="all">
            <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                <div>
                    <span>ទំនិញសរុប</span>
                    <strong>${total + drafts} មុខ</strong>
                </div>
                <div style="padding:12px; background:#eff6ff; border-radius:12px; color:#3b82f6; font-size:20px;">
                    <i class="fas fa-utensils"></i>
                </div>
            </div>
        </article>
        <article class="product-kpi-card ${filter === 'active' ? 'active' : ''}" data-stock-filter="active">
            <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                <div>
                    <span>Product Active</span>
                    <strong>${active}</strong>
                </div>
                <div style="padding:12px; background:#ecfdf5; border-radius:12px; color:#10b981; font-size:20px;">
                    <i class="fas fa-check-circle"></i>
                </div>
            </div>
        </article>
        <article class="product-kpi-card ${filter === 'inactive' ? 'active' : ''}" data-stock-filter="inactive">
            <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                <div>
                    <span>Product Inactive</span>
                    <strong>${inactive}</strong>
                </div>
                <div style="padding:12px; background:#f8fafc; border-radius:12px; color:#64748b; font-size:20px;">
                    <i class="fas fa-pause-circle"></i>
                </div>
            </div>
        </article>
        <article class="product-kpi-card ${filter === 'high' ? 'active' : ''}" data-stock-filter="high">
            <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                <div>
                    <span>ស្តុកច្រើនជាងគេ (>=20)</span>
                    <strong>${highStock}</strong>
                </div>
                <div style="padding:12px; background:#ecfdf5; border-radius:12px; color:#10b981; font-size:20px;">
                    <i class="fas fa-box-open"></i>
                </div>
            </div>
        </article>
        <article class="product-kpi-card ${filter === 'low' ? 'active' : ''}" data-stock-filter="low">
            <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                <div>
                    <span>ស្តុកជិតអស់ (&lt;=${productLowStockLimit()})</span>
                    <strong>${lowStock}</strong>
                </div>
                <div style="padding:12px; background:#fef2f2; border-radius:12px; color:#ef4444; font-size:20px;">
                    <i class="fas fa-exclamation-triangle"></i>
                </div>
            </div>
        </article>
    `;

    node.querySelectorAll(".product-kpi-card").forEach((card) => {
        card.addEventListener("click", () => {
            productPageState.stockFilter = card.dataset.stockFilter;
            renderFoodStats();
            renderProductIndexTable();
        });
    });
}

function renderProductHub() {
    renderFoodStats();
    renderProductIndexTable();
}

const draftReferencePhotos = new Map([
    ["DRAFT-PAPAYA-SEEDLING",["https://upload.wikimedia.org/wikipedia/commons/thumb/2/22/Carica_papaya_seedlings.jpg/330px-Carica_papaya_seedlings.jpg","https://commons.wikimedia.org/wiki/File:Carica_papaya_seedlings.jpg","Ksd5","CC0","https://creativecommons.org/publicdomain/zero/1.0/"]],
    ["DRAFT-CASHEW-TREE",["https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ec/Cashew_newly_grafted_seedlings.jpg/250px-Cashew_newly_grafted_seedlings.jpg","https://commons.wikimedia.org/wiki/File:Cashew_newly_grafted_seedlings.jpg","Porto Neto","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-RUBBER-TREE",["https://upload.wikimedia.org/wikipedia/commons/thumb/a/a0/Sprouting_rubber_tree_seed.jpg/250px-Sprouting_rubber_tree_seed.jpg","https://commons.wikimedia.org/wiki/File:Sprouting_rubber_tree_seed.jpg","Azreey","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-TURMERIC",["https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e0/Curcumae1.JPG/330px-Curcumae1.JPG","https://commons.wikimedia.org/wiki/File:Curcumae1.JPG","Maša Sinreih in Valentina Vivod","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0/"]],
    ["DRAFT-MANGO-TREE",["https://upload.wikimedia.org/wikipedia/commons/1/1b/Mango_indica_seedling_D150722.jpg","https://commons.wikimedia.org/wiki/File:Mango_indica_seedling_D150722.jpg","Tangopaso","Public domain","https://creativecommons.org/publicdomain/mark/1.0/"]],
    ["DRAFT-BANANA-SUCKER",["https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1f/Young_Banana_plant.jpg/250px-Young_Banana_plant.jpg","https://commons.wikimedia.org/wiki/File:Young_Banana_plant.jpg","Adesolive","CC0","https://creativecommons.org/publicdomain/zero/1.0/"]],
    ["DRAFT-GUAVA-TREE",["https://upload.wikimedia.org/wikipedia/commons/1/14/Common_guava_seedling%2C_14_months.jpg","https://commons.wikimedia.org/wiki/File:Common_guava_seedling,_14_months.jpg","Davidals","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0/"]],
    ["DRAFT-JACKFRUIT-TREE",["https://upload.wikimedia.org/wikipedia/commons/thumb/0/0d/Image_of_jackfruit_seedling_2.jpg/330px-Image_of_jackfruit_seedling_2.jpg","https://commons.wikimedia.org/wiki/File:Image_of_jackfruit_seedling_2.jpg","Sk.Faruk Ahmed","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-COCONUT-SEEDLING",["https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a5/Coconut_sprouting.jpg/250px-Coconut_sprouting.jpg","https://commons.wikimedia.org/wiki/File:Coconut_sprouting.jpg","Pallavi Dessai","CC0","https://creativecommons.org/publicdomain/zero/1.0/"]],
    ["DRAFT-POMELO-TREE",["https://upload.wikimedia.org/wikipedia/commons/thumb/f/f8/Pomelo_seedling.jpg/250px-Pomelo_seedling.jpg","https://commons.wikimedia.org/wiki/File:Pomelo_seedling.jpg","Davidals","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0/"]],
    ["DRAFT-AVOCADO",["https://upload.wikimedia.org/wikipedia/commons/thumb/2/23/Persea_americana_seedling_%28sprout_and_first_leaves%29.jpg/330px-Persea_americana_seedling_%28sprout_and_first_leaves%29.jpg","https://commons.wikimedia.org/wiki/File:Persea_americana_seedling_(sprout_and_first_leaves).jpg","Eiku","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-LEGHORN",["https://upload.wikimedia.org/wikipedia/commons/thumb/e/e2/Leghorn_Rooster_Crowing.jpg/250px-Leghorn_Rooster_Crowing.jpg","https://commons.wikimedia.org/wiki/File:Leghorn_Rooster_Crowing.jpg","Aditya - ChiChi","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-RHODE-ISLAND-RED",["https://upload.wikimedia.org/wikipedia/commons/thumb/8/8d/Rhode_Island_Red.jpg/330px-Rhode_Island_Red.jpg","https://commons.wikimedia.org/wiki/File:Rhode_Island_Red.jpg","Sherool","Public domain","https://creativecommons.org/publicdomain/mark/1.0/"]],
    ["DRAFT-PLYMOUTH-ROCK",["https://upload.wikimedia.org/wikipedia/commons/thumb/3/30/Plymouth_Rock_chicken.jpg/330px-Plymouth_Rock_chicken.jpg","https://commons.wikimedia.org/wiki/File:Plymouth_Rock_chicken.jpg","Bramans","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-KHAKI-CAMPBELL",["https://upload.wikimedia.org/wikipedia/commons/8/81/Khaki.Campbells.jpg","https://commons.wikimedia.org/wiki/File:Khaki.Campbells.jpg","Oztronix","Public domain","https://creativecommons.org/publicdomain/mark/1.0/"]],
    ["DRAFT-ROUEN-DUCK",["https://thumb.wikimedia.org/wikipedia/commons/thumb/5/52/Rouen_Duck.jpg/250px-Rouen_Duck.jpg","https://commons.wikimedia.org/wiki/File:Rouen_Duck.jpg","Ayyuha Sideeq","CC0","https://creativecommons.org/publicdomain/zero/1.0/"]],
    ["DRAFT-INDIAN-RUNNER",["https://upload.wikimedia.org/wikipedia/commons/thumb/0/0b/Indian_Runner_ducks.jpg/330px-Indian_Runner_ducks.jpg","https://commons.wikimedia.org/wiki/File:Indian_Runner_ducks.jpg","Oleg Yunakov","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-HOLSTEIN",["https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1f/Holstein_COW.jpg/330px-Holstein_COW.jpg","https://commons.wikimedia.org/wiki/File:Holstein_COW.jpg","Vkraja","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-JERSEY-COW",["https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a1/Jersey_cow.jpg/250px-Jersey_cow.jpg","https://commons.wikimedia.org/wiki/File:Jersey_cow.jpg","Pranit Anil Kamble","CC0","https://creativecommons.org/publicdomain/zero/1.0/"]],
    ["DRAFT-PEKIN-DUCK",["https://upload.wikimedia.org/wikipedia/commons/thumb/8/85/Pekin_Ducks.jpg/330px-Pekin_Ducks.jpg","https://commons.wikimedia.org/wiki/File:Pekin_Ducks.jpg","Katie Chodil","CC BY 2.0","https://creativecommons.org/licenses/by/2.0/"]],
    ["DRAFT-MUSCOVY-DUCK",["https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2a/Muscovy_ducks.jpg/330px-Muscovy_ducks.jpg","https://commons.wikimedia.org/wiki/File:Muscovy_ducks.jpg","Unnerving duck","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-SUSSEX",["https://upload.wikimedia.org/wikipedia/commons/thumb/b/bf/Light_Sussex_Chicken.JPG/330px-Light_Sussex_Chicken.JPG","https://commons.wikimedia.org/wiki/File:Light_Sussex_Chicken.JPG","Officially_Mr_X","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-SAANEN-GOAT",["https://upload.wikimedia.org/wikipedia/commons/thumb/5/5d/Saanen_goats.jpg/330px-Saanen_goats.jpg","https://commons.wikimedia.org/wiki/File:Saanen_goats.jpg","Oleg Yunakov","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-BRAHMAN",["https://upload.wikimedia.org/wikipedia/commons/thumb/0/08/Brahman_Thai_cow.jpg/330px-Brahman_Thai_cow.jpg","https://commons.wikimedia.org/wiki/File:Brahman_Thai_cow.jpg","PumpkinSky","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-ANGUS",["https://upload.wikimedia.org/wikipedia/commons/thumb/0/02/Black_angus_cattle.jpg/330px-Black_angus_cattle.jpg","https://commons.wikimedia.org/wiki/File:Black_angus_cattle.jpg","Wikideas1","CC0","https://creativecommons.org/publicdomain/zero/1.0/"]],
    ["DRAFT-TEXEL-SHEEP",["https://upload.wikimedia.org/wikipedia/commons/thumb/1/1f/Texel_sheep_-.jpg/330px-Texel_sheep_-.jpg","https://commons.wikimedia.org/wiki/File:Texel_sheep_-.jpg","Elekes Andor","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-SUPPLY-HAND-TROWEL",["https://thumb.wikimedia.org/wikipedia/commons/thumb/f/ff/Dirt_on_garden_trowel_1.jpg/330px-Dirt_on_garden_trowel_1.jpg","https://commons.wikimedia.org/wiki/File:Dirt_on_garden_trowel_1.jpg","PumpkinSky","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-SUPPLY-LEAF-RAKE",["https://upload.wikimedia.org/wikipedia/commons/thumb/0/0e/Fan-shaped_leaf_rake.jpg/330px-Fan-shaped_leaf_rake.jpg","https://commons.wikimedia.org/wiki/File:Fan-shaped_leaf_rake.jpg","Henry Tseng","CC BY 2.0","https://creativecommons.org/licenses/by/2.0/"]],
    ["DRAFT-SUPPLY-BOW-RAKE",["https://upload.wikimedia.org/wikipedia/commons/thumb/b/b3/SoilRake.jpg/330px-SoilRake.jpg","https://commons.wikimedia.org/wiki/File:SoilRake.jpg","Albert Cahalan","Public domain","https://creativecommons.org/publicdomain/mark/1.0/"]],
    ["DRAFT-SUPPLY-WHEELBARROW",["https://thumb.wikimedia.org/wikipedia/commons/thumb/0/09/Wheelbarrow_1.jpg/330px-Wheelbarrow_1.jpg","https://commons.wikimedia.org/wiki/File:Wheelbarrow_1.jpg","Si Griffiths","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0/"]],
    ["DRAFT-SUPPLY-GARDEN-GLOVES",["https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bb/Gants_jardinage.jpg/330px-Gants_jardinage.jpg","https://commons.wikimedia.org/wiki/File:Gants_jardinage.jpg","Arn","CC BY 4.0","https://creativecommons.org/licenses/by/4.0/"]],
    ["DRAFT-SUPPLY-SEED-DIBBER",["https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/SmallDibber.JPG/330px-SmallDibber.JPG","https://commons.wikimedia.org/wiki/File:SmallDibber.JPG","Simon Speed","Public domain","https://creativecommons.org/publicdomain/mark/1.0/"]],
    ["DRAFT-SUPPLY-SOIL-SIEVE",["https://upload.wikimedia.org/wikipedia/commons/thumb/7/7b/Sieve_lg.jpg/250px-Sieve_lg.jpg","https://commons.wikimedia.org/wiki/File:Sieve_lg.jpg","Pacificpavingstone","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0/"]],
    ["DRAFT-SUPPLY-GARDEN-HOSE",["https://upload.wikimedia.org/wikipedia/commons/thumb/c/cd/Garden_hose.jpg/330px-Garden_hose.jpg","https://commons.wikimedia.org/wiki/File:Garden_hose.jpg","Nandhp","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0/"]],
    ["DRAFT-SUPPLY-HOSE-REEL",["https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Schlauchwagen_schwer_vierrad.jpg/250px-Schlauchwagen_schwer_vierrad.jpg","https://commons.wikimedia.org/wiki/File:Schlauchwagen_schwer_vierrad.jpg","Archivux","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-SUPPLY-HOSE-NOZZLE",["https://upload.wikimedia.org/wikipedia/commons/thumb/d/d0/Garden_hose_nozzle.jpg/330px-Garden_hose_nozzle.jpg","https://commons.wikimedia.org/wiki/File:Garden_hose_nozzle.jpg","Ivan Radic","CC BY 2.0","https://creativecommons.org/licenses/by/2.0/"]],
    ["DRAFT-SUPPLY-RAIN-GAUGE",["https://upload.wikimedia.org/wikipedia/commons/thumb/d/d1/Rain-Gauge-8777.jpg/330px-Rain-Gauge-8777.jpg","https://commons.wikimedia.org/wiki/File:Rain-Gauge-8777.jpg","Loadmaster (David R. Tribble)","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0/"]],
    ["DRAFT-SUPPLY-OSCILLATING-SPRINKLER",["https://upload.wikimedia.org/wikipedia/commons/thumb/a/a6/Oscillating_Sprinkler.jpg/250px-Oscillating_Sprinkler.jpg","https://commons.wikimedia.org/wiki/File:Oscillating_Sprinkler.jpg","steve p2008","CC BY 2.0","https://creativecommons.org/licenses/by/2.0/"]],
    ["DRAFT-SUPPLY-SEEDLING-TRAY",["https://upload.wikimedia.org/wikipedia/commons/thumb/9/9e/Pro_tray_plants.jpg/330px-Pro_tray_plants.jpg","https://commons.wikimedia.org/wiki/File:Pro_tray_plants.jpg","Pradeepmano","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-SUPPLY-HOE",["https://thumb.wikimedia.org/wikipedia/commons/thumb/9/97/Gardening_process_with_tools_in_a_backyard_closeup.jpg/330px-Gardening_process_with_tools_in_a_backyard_closeup.jpg","https://commons.wikimedia.org/wiki/File:Gardening_process_with_tools_in_a_backyard_closeup.jpg","Shixart1985","CC BY 2.0","https://creativecommons.org/licenses/by/2.0/"]],
    ["DRAFT-SUPPLY-RAIN-BARREL",["https://upload.wikimedia.org/wikipedia/commons/thumb/a/aa/20140530-AMS-LSC-9001_-_Peoples_Garden_-_Rain_Barrel_%2815498316125%29.jpg/330px-20140530-AMS-LSC-9001_-_Peoples_Garden_-_Rain_Barrel_%2815498316125%29.jpg","https://commons.wikimedia.org/wiki/File:20140530-AMS-LSC-9001_-_Peoples_Garden_-_Rain_Barrel_%2815498316125%29.jpg","U.S. Department of Agriculture","Public domain","https://creativecommons.org/publicdomain/mark/1.0/"]],
    ["DRAFT-SUPPLY-EGG-TRAY",["https://upload.wikimedia.org/wikipedia/commons/thumb/b/b7/Fresh_eggs_carton_and_paper_egg_tray.jpg/330px-Fresh_eggs_carton_and_paper_egg_tray.jpg","https://commons.wikimedia.org/wiki/File:Fresh_eggs_carton_and_paper_egg_tray.jpg","Peachyeung316","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-SUPPLY-POULTRY-DRINKER",["https://upload.wikimedia.org/wikipedia/commons/thumb/1/10/Chicken_waterer.jpg/250px-Chicken_waterer.jpg","https://commons.wikimedia.org/wiki/File:Chicken_waterer.jpg","Achiri Bitamsimli","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-SUPPLY-CATTLE-WATER-TROUGH",["https://upload.wikimedia.org/wikipedia/commons/thumb/6/61/Cattle_water_trough.jpg/250px-Cattle_water_trough.jpg","https://commons.wikimedia.org/wiki/File:Cattle_water_trough.jpg","Azorbli","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-SUPPLY-SPADE",["https://upload.wikimedia.org/wikipedia/commons/7/7e/Schep.jpg","https://commons.wikimedia.org/wiki/File:Schep.jpg","Rasbak","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0/"]],
    ["DRAFT-SUPPLY-GARDEN-FORK",["https://upload.wikimedia.org/wikipedia/commons/1/17/Jardinage_petits_outils.jpg","https://commons.wikimedia.org/wiki/File:Jardinage_petits_outils.jpg","Myrabella","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-SUPPLY-DRIP-EMITTER",["https://upload.wikimedia.org/wikipedia/commons/5/53/Drip_Emitters.JPG","https://commons.wikimedia.org/wiki/File:Drip_Emitters.JPG","Qmmckenna","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0/"]],
    ["DRAFT-SEED-OKRA",["https://upload.wikimedia.org/wikipedia/commons/8/80/Abelmoschus_esculentus_%28L.%29_Moench%3B_seeds.JPG","https://commons.wikimedia.org/wiki/File:Abelmoschus_esculentus_%28L.%29_Moench%3B_seeds.JPG","Planteur","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0/"]],
    ["DRAFT-SEED-WATER-SPINACH",["https://upload.wikimedia.org/wikipedia/commons/3/3d/Ipomoea_aquatica_%28water_spinach%29%2C_seeds_%28SaatPilot%29.jpg","https://commons.wikimedia.org/wiki/File:Ipomoea_aquatica_%28water_spinach%29%2C_seeds_%28SaatPilot%29.jpg","Steffen Bauer / SaatPilot","CC BY 4.0","https://creativecommons.org/licenses/by/4.0/"]],
    ["DRAFT-SEED-SPINACH",["https://thumb.wikimedia.org/wikipedia/commons/thumb/1/18/Spinazie_rondzaad.jpg/330px-Spinazie_rondzaad.jpg","https://commons.wikimedia.org/wiki/File:Spinazie_rondzaad.jpg","Rasbak","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0/"]],
    ["DRAFT-SEED-LUFFA",["https://upload.wikimedia.org/wikipedia/commons/thumb/4/45/Luffa_acutangula_seeds.jpg/330px-Luffa_acutangula_seeds.jpg","https://commons.wikimedia.org/wiki/File:Luffa_acutangula_seeds.jpg","WingkeeLEE","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0/"]],
    ["DRAFT-SEED-BOTTLE-GOURD",["https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fb/Starr-100623-7797-Lagenaria_siceraria-seeds-Pukalani_Plant_Company_Pulehu-Maui_%2824949067291%29.jpg/330px-Starr-100623-7797-Lagenaria_siceraria-seeds-Pukalani_Plant_Company_Pulehu-Maui_%2824949067291%29.jpg","https://commons.wikimedia.org/wiki/File:Starr-100623-7797-Lagenaria_siceraria-seeds-Pukalani_Plant_Company_Pulehu-Maui_%2824949067291%29.jpg","Forest and Kim Starr","CC BY 3.0 US","https://creativecommons.org/licenses/by/3.0/us/deed.en"]],
    ["DRAFT-SEED-PIGEON-PEA",["https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4c/Cajanus_cajan_92A21808-64E9-4DC6-A246-39C3F605DF9A.jpg/330px-Cajanus_cajan_92A21808-64E9-4DC6-A246-39C3F605DF9A.jpg","https://commons.wikimedia.org/wiki/File:Cajanus_cajan_92A21808-64E9-4DC6-A246-39C3F605DF9A.jpg","Btcpg","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-SEED-SESAME-WHITE",["https://upload.wikimedia.org/wikipedia/commons/thumb/6/69/Sa_white_sesame_seeds.jpg/330px-Sa_white_sesame_seeds.jpg","https://commons.wikimedia.org/wiki/File:Sa_white_sesame_seeds.jpg","Sanjay ach","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0/"]],
    ["DRAFT-SEED-SESAME-BLACK",["https://upload.wikimedia.org/wikipedia/commons/thumb/c/ce/Sesame_seed_black.JPG/330px-Sesame_seed_black.JPG","https://commons.wikimedia.org/wiki/File:Sesame_seed_black.JPG","Miansari66","Public domain","https://creativecommons.org/publicdomain/mark/1.0/"]],
    ["DRAFT-SEED-MILLET",["https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4a/Millet_Grains.jpg/250px-Millet_Grains.jpg","https://commons.wikimedia.org/wiki/File:Millet_Grains.jpg","IBS-Gh","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-SEED-HOLY-BASIL",["https://thumb.wikimedia.org/wikipedia/commons/thumb/9/94/Ocimum_tenuiflorum_%28holy_basil%2C_tulsi%29%2C_seeds_%28SaatPilot%29.jpg/250px-Ocimum_tenuiflorum_%28holy_basil%2C_tulsi%29%2C_seeds_%28SaatPilot%29.jpg","https://commons.wikimedia.org/wiki/File:Ocimum_tenuiflorum_%28holy_basil%2C_tulsi%29%2C_seeds_%28SaatPilot%29.jpg","Steffen Bauer SaatPilot","CC BY 4.0","https://creativecommons.org/licenses/by/4.0/"]],
    ["DRAFT-SEED-CORIANDER",["https://upload.wikimedia.org/wikipedia/commons/thumb/8/86/Coriander_Seeds.jpg/330px-Coriander_Seeds.jpg","https://commons.wikimedia.org/wiki/File:Coriander_Seeds.jpg","Sanjay Acharya","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-SEED-FENNEL",["https://upload.wikimedia.org/wikipedia/commons/thumb/f/f2/Foeniculum_vulgare_seeds.jpg/330px-Foeniculum_vulgare_seeds.jpg","https://commons.wikimedia.org/wiki/File:Foeniculum_vulgare_seeds.jpg","Júlio Reis (Tintazul)","CC BY-SA 2.5","https://creativecommons.org/licenses/by-sa/2.5/"]],
    ["DRAFT-SEED-PARSLEY",["https://thumb.wikimedia.org/wikipedia/commons/thumb/4/42/Petroselinum_crispum_seeds.jpg/250px-Petroselinum_crispum_seeds.jpg","https://commons.wikimedia.org/wiki/File:Petroselinum_crispum_seeds.jpg","Jacopo Werther","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-SEED-MORINGA",["https://upload.wikimedia.org/wikipedia/commons/f/f8/Moringa_oleifera_TP01_seeds.jpg","https://commons.wikimedia.org/wiki/File:Moringa_oleifera_TP01_seeds.jpg","Tobias 67","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-SEED-BITTER-MELON",["https://upload.wikimedia.org/wikipedia/commons/8/81/Bitter_gourd_%28Momordica_charantia%29_seeds.jpg","https://commons.wikimedia.org/wiki/File:Bitter_gourd_%28Momordica_charantia%29_seeds.jpg","Salil Kumar Mukherjee","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-SEED-CELERY",["https://upload.wikimedia.org/wikipedia/commons/d/dc/Apium_graveolens_seeds.jpg","https://commons.wikimedia.org/wiki/File:Apium_graveolens_seeds.jpg","Amada44","CC BY 3.0","https://creativecommons.org/licenses/by/3.0/"]],
    ["DRAFT-SEED-PEA",["https://upload.wikimedia.org/wikipedia/commons/1/10/Peas%2C_dry_Pisum_sativum_JEG3345.jpg","https://commons.wikimedia.org/wiki/File:Peas%2C_dry_Pisum_sativum_JEG3345.jpg","PJeganathan","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-SEED-SORGHUM",["https://upload.wikimedia.org/wikipedia/commons/e/e2/Sorghum_bicolor_subsp._bicolor_seeds.jpg","https://commons.wikimedia.org/wiki/File:Sorghum_bicolor_subsp._bicolor_seeds.jpg","Tracey Slotta / USDA-NRCS PLANTS Database","Public domain","https://creativecommons.org/publicdomain/mark/1.0/"]],
    ["DRAFT-SEED-LEEK",["https://upload.wikimedia.org/wikipedia/commons/d/d8/Allium_porrum_seeds.jpg","https://commons.wikimedia.org/wiki/File:Allium_porrum_seeds.jpg","Gmihail","CC BY-SA 3.0 Serbia","https://creativecommons.org/licenses/by-sa/3.0/rs/deed.en"]],
    ["DRAFT-SEED-SOYBEAN",["https://upload.wikimedia.org/wikipedia/commons/e/ed/Glycine_max_seeds.JPG","https://commons.wikimedia.org/wiki/File:Glycine_max_seeds.JPG","Ninjatacoshell","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0/"]],
    ["DRAFT-SWEET-CORN",["https://thumb.wikimedia.org/wikipedia/commons/thumb/4/42/Starr-090807-4116-Zea_mays-UH_Yellow_sweet_kernels-Olinda-Maui_%2824604322749%29.jpg/330px-Starr-090807-4116-Zea_mays-UH_Yellow_sweet_kernels-Olinda-Maui_%2824604322749%29.jpg","https://commons.wikimedia.org/wiki/File:Starr-090807-4116-Zea_mays-UH_Yellow_sweet_kernels-Olinda-Maui_%2824604322749%29.jpg","Forest and Kim Starr","CC BY 3.0 US","https://creativecommons.org/licenses/by/3.0/us/deed.en"]],
    ["DRAFT-SEED-YARDLONG-BEAN",["https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/Vigna_unguiculata_03.jpg/330px-Vigna_unguiculata_03.jpg","https://commons.wikimedia.org/wiki/File:Vigna_unguiculata_03.jpg","Amada44","Public domain","https://creativecommons.org/publicdomain/mark/1.0/"]],
    ["DRAFT-SEED-WINGED-BEAN",["https://upload.wikimedia.org/wikipedia/commons/b/b3/Winged_bean_seeds.jpg","https://commons.wikimedia.org/wiki/File:Winged_bean_seeds.jpg","PhyEnvironment","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/"]],
    ["DRAFT-TOMATO",["https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e7/Young_S._lycopersicum.jpg/250px-Young_S._lycopersicum.jpg","https://commons.wikimedia.org/wiki/File:Young_S._lycopersicum.jpg","MBart0525","CC0","https://creativecommons.org/publicdomain/zero/1.0/"]],
    ["DRAFT-PINEAPPLE",["https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2d/Young_Pineapple_Plant_Growth.jpg/250px-Young_Pineapple_Plant_Growth.jpg","https://commons.wikimedia.org/wiki/File:Young_Pineapple_Plant_Growth.jpg","Paul The Writer","CC0","https://creativecommons.org/publicdomain/zero/1.0/"]],
    ["DRAFT-STRAWBERRY",["https://thumb.wikimedia.org/wikipedia/commons/thumb/5/58/Fruits_and_Vegetables_%2820210216-ARS-LSC-0355%29.jpg/330px-Fruits_and_Vegetables_%2820210216-ARS-LSC-0355%29.jpg","https://commons.wikimedia.org/wiki/File:Fruits_and_Vegetables_%2820210216-ARS-LSC-0355%29.jpg","Lance Cheung / U.S. Department of Agriculture","Public domain","https://creativecommons.org/publicdomain/mark/1.0/"]],
]);

function draftReferencePhotoHtml(draft) {
    const photo = draftReferencePhotos.get(draft.sku);
    if (!photo) return "";
    const [image, source, author, license, licenseUrl] = photo.map(escapeHtml);
    return `<figure class="draft-reference-photo">
        <a href="${source}" target="_blank" rel="noopener noreferrer"><img loading="lazy" referrerpolicy="no-referrer" src="${image}" alt="រូបតំណាងប្រភេទដំណាំ"></a>
        <figcaption>រូបតំណាងប្រភេទ · មិនមែនរូបស្តុកហាង<br>
        <a href="${source}" target="_blank" rel="noopener noreferrer">${author}</a> · <a href="${licenseUrl}" target="_blank" rel="noopener noreferrer">${license}</a></figcaption>
    </figure>`;
}

function renderProductIndexTable() {
    const node = document.querySelector("#productIndexTable");
    if (!node) return;
    const foods = filteredProducts(productPageState.indexSearch);
    const needle = productPageState.indexSearch.trim().toLowerCase();
    const drafts = productPageState.stockFilter === "all" ? productPageState.drafts.filter(draft =>
        [draft.name, draft.group, draft.subgroup, draft.sku, draft.seller, "ព្រាង"].join(" ").toLowerCase().includes(needle)) : [];
    const total = productPageState.foods.length + productPageState.drafts.length;
    const countNode = document.querySelector("#totalProductCount");
    if (countNode) countNode.textContent = `បង្ហាញ ${foods.length + drafts.length} / សរុប ${total} Products`;
    node.innerHTML = `
        <table>
            <thead><tr><th>មុខម្ហូប</th><th>ប្រភេទ</th><th>តម្លៃ</th><th>ស្តុក</th><th>ស្ថានភាព</th><th>សកម្មភាព</th></tr></thead>
            <tbody>
                ${foods.map((food) => `
                    <tr data-food-id="${escapeHtml(food.id)}">
                        <td>${productSummaryHtml(food, false)}</td>
                        <td>${escapeHtml(food.category_name || "-")}</td>
                        <td>${productPriceHtml(food)}</td>
                        <td>${numberLabel(food.stock)}</td>
                        <td><span class="badge ${statusClass(food.status)}">${escapeHtml(food.status)}</span></td>
                          <td>
                              <div class="row-actions">
                                  <a class="status-btn secondary product-link-btn" href="${productDashboardHref(`/dashboard/foods/update?id=${encodeURIComponent(food.id)}`)}" data-open-update="${escapeHtml(food.id)}" style="display:inline-flex; align-items:center; gap:6px; padding:6px 12px; border-radius:6px; font-weight:500;">
                                      <i class="fas fa-edit"></i> កែប្រែ
                                  </a>
                                  <button class="ghost-btn danger-btn product-link-btn" type="button" data-delete-product="${escapeHtml(food.id)}" style="display:inline-flex; align-items:center; gap:6px; padding:6px 12px; border-radius:6px; font-weight:500;">
                                      <i class="fas fa-trash-alt"></i> លុប
                                  </button>
                              </div>
                          </td>
                    </tr>
                `).join("")}
                ${drafts.map(draft => `
                    <tr data-draft-sku="${escapeHtml(draft.sku)}">
                        <td><strong>${escapeHtml(draft.name)}</strong><br><small>${escapeHtml(draft.seller || "K&C Store")}</small>${draftReferencePhotoHtml(draft)}</td>
                        <td>${escapeHtml(draft.group)}<br><small>${escapeHtml(draft.subgroup)}</small></td>
                        <td>${draft.price_usd == null ? "មិនទាន់កំណត់" : escapeHtml(money(draft.price_usd))}</td>
                        <td>${draft.stock_on_hand == null ? "មិនទាន់កំណត់" : escapeHtml(numberLabel(draft.stock_on_hand))}
</td>
                        <td><span class="badge">ព្រាង · មិនទាន់បើកលក់</span></td>
                        <td><button class="status-btn secondary" type="button" data-edit-draft="${escapeHtml(draft.sku)}">កែប្រែ</button></td>
                    </tr>
                `).join("")}
                ${productPageState.draftLoadFailed ? '<tr><td colspan="6">ទាញមុខព្រាងមិនបាន។ សូមផ្ទុកទំព័រឡើងវិញ។</td></tr>' : ""}
                ${foods.length || drafts.length ? "" : `
                    <tr>
                        <td colspan="6"><div class="empty">រកមិនឃើញមុខម្ហូបទេ។</div></td>
                    </tr>
                `}
            </tbody>
        </table>
    `;
}

function renderUpdateTable() {
    const node = document.querySelector("#productUpdateTable");
    if (!node) return;
    const foods = filteredProducts(productPageState.updateSearch);
    if (!foods.length) {
        node.innerHTML = `<div class="empty">រកមិនឃើញមុខម្ហូបទេ។</div>`;
        return;
    }
    node.innerHTML = `
        <table>
            <thead><tr><th>មុខម្ហូប</th><th>តម្លៃ</th><th>ស្តុក</th><th>ស្ថានភាព</th><th>សកម្មភាព</th></tr></thead>
            <tbody>
                ${foods.map((food) => `
                    <tr data-food-id="${escapeHtml(food.id)}">
                        <td>${productSummaryHtml(food)}</td>
                        <td>${productPriceHtml(food)}</td>
                        <td>${numberLabel(food.stock)}</td>
                        <td><span class="badge ${statusClass(food.status)}">${escapeHtml(food.status)}</span></td>
                        <td><a class="status-btn secondary product-link-btn" href="${productDashboardHref(`/dashboard/foods/update?id=${encodeURIComponent(food.id)}`)}" data-open-update="${escapeHtml(food.id)}">កែ</a></td>
                    </tr>
                `).join("")}
            </tbody>
        </table>
    `;
}

function renderDeleteTable() {
    const node = document.querySelector("#productDeleteTable");
    if (!node) return;
    const foods = filteredProducts(productPageState.deleteSearch);
    if (!foods.length) {
        node.innerHTML = `<div class="empty">រកមិនឃើញមុខម្ហូបទេ។</div>`;
        return;
    }
    node.innerHTML = `
        <table>
            <thead><tr><th>មុខម្ហូប</th><th>តម្លៃ</th><th>ស្តុក</th><th>ស្ថានភាព</th><th>សកម្មភាព</th></tr></thead>
            <tbody>
                ${foods.map((food) => `
                    <tr>
                        <td>${productSummaryHtml(food)}</td>
                        <td>${productPriceHtml(food)}</td>
                        <td>${numberLabel(food.stock)}</td>
                        <td><span class="badge ${statusClass(food.status)}">${escapeHtml(food.status)}</span></td>
                        <td><button class="ghost-btn danger-btn" type="button" data-delete-product="${escapeHtml(food.id)}">លុប</button></td>
                    </tr>
                `).join("")}
            </tbody>
        </table>
    `;
}

function categoryStatusLabel(status) {
    return status === "Active" ? "កំពុងប្រើ" : "បានបិទ";
}

function renderProductCategoryTable() {
    const node = document.querySelector("#productCategoryTable");
    if (!node) return;
    if (!productPageState.categories.length) {
        node.innerHTML = `<div class="empty">មិនទាន់មានប្រភេទម្ហូបទេ។</div>`;
        return;
    }
    node.innerHTML = `
        <table>
            <thead><tr><th>ប្រភេទម្ហូប</th><th>ស្ថានភាព</th><th>សកម្មភាព</th></tr></thead>
            <tbody>
                ${productPageState.categories.map((category) => `
                    <tr>
                        <td><strong>${escapeHtml(category.name)}</strong><br><span>${escapeHtml(category.description || "")}</span></td>
                        <td><span class="badge ${statusClass(category.status)}">${categoryStatusLabel(category.status)}</span></td>
                        <td>
                            <div class="row-actions">
                                <button class="status-btn secondary" type="button" data-edit-category="${escapeHtml(category.id)}">កែ</button>
                                <button class="ghost-btn" type="button" data-toggle-category="${escapeHtml(category.id)}">
                                    ${category.status === "Active" ? "បិទ" : "បើក"}
                                </button>
                            </div>
                        </td>
                    </tr>
                `).join("")}
            </tbody>
        </table>
    `;
}

function categoryForm() {
    return document.querySelector("#productCategoryForm");
}

function setProductCategoryFormMode(category = null) {
    const form = categoryForm();
    if (!form) return;
    productPageState.editingCategoryId = category ? category.id : "";
    form.elements.category_id.value = category ? category.id : "";
    document.querySelector("#productCategoryFormTitle").textContent = category ? "កែប្រភេទម្ហូប" : "បន្ថែមប្រភេទម្ហូប";
    document.querySelector("#productCategorySubmit").textContent = category ? "កែប្រែ" : "រក្សាទុក";
    document.querySelector("#productCategoryCancel").hidden = !category;
}

function resetProductCategoryForm() {
    const form = categoryForm();
    if (!form) return;
    form.reset();
    setProductCategoryFormMode(null);
}

async function saveProductCategory(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const categoryId = form.elements.category_id.value;
    const payload = {
        name: form.elements.name.value,
        description: form.elements.description.value,
    };
    try {
        await api(categoryId ? `/categories/${categoryId}` : "/categories", {
            method: categoryId ? "PUT" : "POST",
            body: JSON.stringify(payload),
        });
        await loadProductData();
        resetProductCategoryForm();
        renderProductCategoryTable();
        toast(categoryId ? "បានកែប្រភេទម្ហូប" : "បានបន្ថែមប្រភេទម្ហូប");
    } catch (error) {
        toast(error.message);
    }
}

function editProductCategory(categoryId) {
    const category = productPageState.categories.find((item) => String(item.id) === String(categoryId));
    const form = categoryForm();
    if (!category || !form) return;
    setProductCategoryFormMode(category);
    form.elements.name.value = category.name || "";
    form.elements.description.value = category.description || "";
    form.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function toggleProductCategory(categoryId) {
    const category = productPageState.categories.find((item) => String(item.id) === String(categoryId));
    if (!category) return;
    try {
        await api(`/categories/${category.id}`, {
            method: "PUT",
            body: JSON.stringify({ status: category.status === "Active" ? "Inactive" : "Active" }),
        });
        await loadProductData();
        renderProductCategoryTable();
        toast("បានកែស្ថានភាពប្រភេទម្ហូប");
    } catch (error) {
        toast(error.message);
    }
}

function resetInsertForm() {
    const form = document.querySelector("#productInsertForm");
    if (!form) return;
    form.reset();
    fillCategorySelect(form);
    applyInsertDefaults(form);
}

function applyInsertDefaults(form) {
    if (!form) return;
    form.elements.delivery_time.value = "5-20 min";
    form.elements.status.value = "Active";
    showImagePreview(form, "");
    updateInsertSummary(form);
}

async function insertProduct(event) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
        const formData = buildProductFormData(form);
        await api("/foods", {
            method: "POST",
            body: formData,
            // Let the browser set the Content-Type for multipart/form-data
            headers: {
                "Content-Type": null,
            },
        });
        await loadProductData();
        resetInsertForm();
        toast("បានបន្ថែមមុខម្ហូប");
    } catch (error) {
        toast(error.message);
    }
}

function showImagePreview(form, imageUrl) {
    const preview = form?.querySelector("#imagePreview") || document.querySelector("#imagePreview");
    if (!preview) return;
    const field = preview.closest(".product-image-field");
    const area = preview.closest(".image-upload-area");
    if (imageUrl) {
        preview.src = imageUrl;
        preview.style.display = "block";
        field?.classList.add("has-preview");
        area?.classList.add("has-preview");
    } else {
        preview.removeAttribute("src");
        preview.style.display = "none";
        field?.classList.remove("has-preview");
        area?.classList.remove("has-preview");
    }
}

function updateInsertSummary(form = document.querySelector("#productInsertForm")) {
    if (!form) return;
    const category = form.elements.category_id?.selectedOptions?.[0]?.textContent || "-";
    const status = form.elements.status?.value || "Active";
    const stock = Number(form.elements.stock?.value || 0);
    const discount = Number(form.elements.discount_percent?.value || 0);
    const delivery = form.elements.delivery_time?.value || "5-20 min";

    const setText = (selector, value) => {
        const node = document.querySelector(selector);
        if (node) node.textContent = value;
    };

    setText("#insertSummaryCategory", category);
    setText("#insertSummaryStatus", status);
    setText("#insertSummaryStock", `${numberLabel(stock)} ${stock === 1 ? "item" : "items"}`);
    setText("#insertSummaryDiscount", `${numberLabel(discount)}%`);
    setText("#insertSummaryDelivery", delivery);
}

function populatePremiumSummary(food) {
    const summaryList = document.querySelector("#productSummaryList");
    if (!summaryList) return;

    const summaryData = [
        { label: "Category", value: food.category_name || "-" },
        { label: "Status", value: `<span class="badge ${statusClass(food.status)}">${food.status}</span>` },
        { label: "Stock", value: numberLabel(food.stock) },
        { label: "Price", value: `<strong>${money(food.price)}</strong>` },
        { label: "Discount", value: `${discountPercent(food)}%` },
        { label: "Rating", value: `${ratingLabel(food.rating)} (${reviewCountLabel(food.review_count)})` },
        { label: "Created", value: formatOrderDate(food.created_at) },
        { label: "Updated", value: formatOrderDate(food.updated_at || food.created_at) },
    ];

    summaryList.innerHTML = summaryData.map(item => `
        <li><span>${item.label}</span><span>${item.value}</span></li>
    `).join('');
}

function updateUpdateSummary(form = document.querySelector("#productUpdateForm")) {
    const summaryList = document.querySelector("#productSummaryList");
    if (!summaryList || !form) return;

    const category = form.elements.category_id?.selectedOptions?.[0]?.textContent || "-";
    const status = form.elements.status?.value || "Active";
    const stock = Number(form.elements.stock?.value || 0);
    const price = Number(form.elements.price?.value || 0);
    const discount = Number(form.elements.discount_percent?.value || 0);
    const delivery = form.elements.delivery_time?.value || "-";
    const productId = form.elements.food_id?.value || "-";

    const summaryData = [
        { label: "Category", value: category },
        { label: "Status", value: `<span class="badge ${statusClass(status)}">${escapeHtml(status)}</span>` },
        { label: "Stock", value: `${numberLabel(stock)} ${stock === 1 ? "item" : "items"}` },
        { label: "Price", value: `<strong>${money(price)}</strong>` },
        { label: "Discount", value: `${numberLabel(discount)}%` },
        { label: "Delivery Time", value: delivery },
        { label: "Product ID", value: `<small>${escapeHtml(productId)}</small>` },
    ];

    summaryList.innerHTML = summaryData.map((item) => `
        <li><span>${item.label}</span><span>${item.value}</span></li>
    `).join("");
}

function populatePremiumMeta(food) {
    const updatedDate = document.querySelector("#meta-updated-date");
    const productId = document.querySelector("#meta-product-id");
    if (updatedDate) updatedDate.textContent = formatOrderDate(food.updated_at || food.created_at);
    if (productId) productId.textContent = food.id;
    const statusBadge = document.querySelector("#meta-status-badge .badge");
    if (statusBadge) {
        statusBadge.textContent = food.status;
        statusBadge.className = `badge ${statusClass(food.status)}`;
    }
}

function showUpdateForm(foodId) {
    const food = productPageState.foods.find((item) => String(item.id) === String(foodId));
    const form = document.querySelector("#productUpdateForm");
    if (!food || !form) return;
    storeSelectedProduct(food.id);
    fillCategorySelect(form, food.category_id || "");
    form.elements.food_id.value = food.id;
    form.elements.category_id.value = food.category_id || "";
    form.elements.name.value = food.name || "";
    form.elements.price.value = Number(food.price || 0);
    form.elements.original_price.value = food.original_price ?? "";
    form.elements.discount_percent.value = Number(food.discount_percent || 0);
    form.elements.stock.value = Number(food.stock || 0);
    if (form.elements.unit_type) form.elements.unit_type.value = food.unit_type || "";
    form.elements.delivery_time.value = food.delivery_time || "5-20 min";
    form.elements.status.value = food.status || "Active";
    form.elements.image_url.value = food.image || "";
    showImagePreview(form, food.image);
    form.elements.description.value = food.description || "";
    form.elements.detail.value = food.detail || "";
    if (form.elements.variations_json) {
        form.elements.variations_json.value = JSON.stringify(food.variations || [], null, 2);
    }
    if (form.elements.addons_json) {
        form.elements.addons_json.value = JSON.stringify(food.addons || [], null, 2);
    }

    populatePremiumMeta(food);
    updateUpdateSummary(form);
    const editorHeader = document.querySelector("#productUpdateFormContainer .premium-header .header-content");
    if (editorHeader) {
        const title = editorHeader.querySelector("h1");
        const subtitle = editorHeader.querySelector("p");
        const breadcrumb = editorHeader.querySelector("#updateBreadcrumbLabel");
        if (title) title.textContent = `Update ${food.name}`;
        if (subtitle) subtitle.textContent = `Edit price, stock, image, and availability for "${food.name}".`;
        if (breadcrumb) breadcrumb.textContent = food.name || "Update Product";
    }

    document.querySelector("#productUpdateSelectPanel").hidden = true;
    document.querySelector("#productUpdateFormContainer").hidden = false;
    if (window.lucide) lucide.createIcons();
    document.querySelector("#productUpdateFormContainer").scrollIntoView({ behavior: "smooth", block: "start" });
}

async function updateProduct(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const foodId = form.elements.food_id.value;
    if (!foodId) {
        toast("សូមជ្រើសរើសមុខម្ហូបជាមុន");
        return;
    }
    try {
        const formData = buildProductFormData(form);
        const result = await api(`/foods/${encodeURIComponent(foodId)}`, {
            method: "PUT",
            body: formData,
            headers: {
                "Content-Type": null,
            },
        });
        await loadProductData();
        if (result.food) {
            const index = productPageState.foods.findIndex((item) => String(item.id) === String(foodId));
            if (index >= 0) productPageState.foods[index] = result.food;
        }
        renderUpdateTable();
        showUpdateForm(foodId);
        toast("បានកែមុខម្ហូប");
    } catch (error) {
        toast(error.message);
    }
}

async function deleteProduct(foodId, triggerButton = null) {
    const food = productPageState.foods.find((item) => String(item.id) === String(foodId));
    if (!foodId) {
        toast("រកមិនឃើញ ID មុខម្ហូប");
        return;
    }
    const foodName = food?.name || "this product";
    if (!window.confirm(`តើអ្នកចង់លុប "${foodName}" មែនទេ?\n\nOK = លុប\nCancel = មិនលុប`)) return;
    if (triggerButton) {
        triggerButton.disabled = true;
        triggerButton.textContent = "កំពុងលុប...";
    }
    try {
        await api(`/foods/${encodeURIComponent(foodId)}`, { method: "DELETE" });
        await loadProductData();
        if (productPageMode() === "delete") {
            renderDeleteTable();
        } else {
            renderProductIndexTable();
        }
        toast("បានលុបមុខម្ហូប");
    } catch (error) {
        if (/not found/i.test(error.message || "")) {
            await loadProductData();
            if (productPageMode() === "delete") {
                renderDeleteTable();
            } else {
                renderProductIndexTable();
            }
            toast("មុខម្ហូបត្រូវបានលុបរួច ឬរកមិនឃើញ");
            return;
        }
        if (triggerButton) {
            triggerButton.disabled = false;
            triggerButton.textContent = "លុប";
        }
        toast(error.message);
    }
}

function handleProductDeleteClick(event) {
    const button = event.target.closest("button[data-delete-product]");
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    const foodId = button.dataset.deleteProduct || button.closest("tr[data-food-id]")?.dataset.foodId || "";
    deleteProduct(foodId, button);
}

function bindProductDeleteButtons() {
    if (document.documentElement.dataset.productDeleteBound === "true") return;
    document.documentElement.dataset.productDeleteBound = "true";
    document.addEventListener("click", handleProductDeleteClick, true);
}

function wireInsertPage() {
    const form = document.querySelector("#productInsertForm");
    fillCategorySelect(form);
    resetInsertForm();
    form.addEventListener("submit", insertProduct);
    form.addEventListener("input", () => updateInsertSummary(form));
    form.addEventListener("change", () => updateInsertSummary(form));
    form.addEventListener("reset", () => {
        window.setTimeout(() => applyInsertDefaults(form), 0);
    });

    const imageInput = document.querySelector('input[name="image_file"][form="productInsertForm"]') || form.querySelector('input[name="image_file"]');
    imageInput?.addEventListener("change", (event) => {
        const file = event.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                showImagePreview(form, e.target.result);
            };
            reader.readAsDataURL(file);
        } else {
            showImagePreview(form, "");
        }
    });
    document.querySelector("[data-trigger-insert-image]")?.addEventListener("click", () => imageInput?.click());
    document.querySelector("[data-clear-insert-image]")?.addEventListener("click", () => {
        if (imageInput) imageInput.value = "";
        showImagePreview(form, "");
    });
    updateInsertSummary(form);
}

function wireDraftEditor(table) {
    const dialog = document.getElementById("product-draft-editor");
    if (!dialog) return;
    const form = dialog.querySelector("form");
    const save = form.querySelector("[type=submit]");
    const feedback = form.querySelector("[role=status]");
    const publish = form.querySelector("[data-draft-publish]");
    let editing;
    table.addEventListener("click", event => {
        const button = event.target.closest("button[data-edit-draft]");
        if (!button) return;
        const row = productPageState.drafts.find(item => item.sku === button.dataset.editDraft);
        if (!row) return;
        editing = row;
        form.elements.name.value = row.name;
        form.elements.price.value = row.price_usd ?? "";
        form.elements.stock.value = row.stock_on_hand ?? "";
        const cats = productPageState.categories.filter(category => category.status !== "Inactive");
        form.elements.publish_category.innerHTML = '<option value="">ជ្រើសប្រភេទ</option>' + cats.map(category =>
            `<option value="${escapeHtml(category.id)}">${escapeHtml(category.name)}</option>`).join("");
        form.elements.publish_category.value = cats.some(category => category.id === row.category_id) ? row.category_id : "";
        form.elements.publish_unit.value = "";
        form.querySelector("[data-draft-current]").textContent = "ស្តុកពិតបច្ចុប្បន្ន៖ "
            + (row.stock_on_hand ?? "មិនទាន់កំណត់");
        feedback.textContent = "";
        dialog.showModal();
    });
    form.querySelector("[data-draft-cancel]").addEventListener("click", () => {
        if (!save.disabled) dialog.close();
    });
    dialog.addEventListener("cancel", event => { if (save.disabled) event.preventDefault(); });
    publish.addEventListener("click", async () => {
        if (save.disabled || publish.disabled || !editing || !form.reportValidity()) return;
        const row = editing;
        const price = form.elements.price.valueAsNumber;
        const stock = form.elements.stock.valueAsNumber;
        const name = form.elements.name.value.trim();
        const category = form.elements.publish_category.value;
        const unit = form.elements.publish_unit.value;
        if (!name || !(price > 0) || !Number.isInteger(stock) || stock < 1 || !category || !unit) {
            feedback.textContent = "មុនបើកលក់ សូមបញ្ចូលតម្លៃ ស្តុកពិត ប្រភេទ និងឯកតាលក់។";
            return;
        }
        const unitLabel = form.elements.publish_unit.selectedOptions[0].textContent;
        const previousStock = row.stock_on_hand ?? "មិនទាន់កំណត់";
        if (!window.confirm(`បើកលក់ «${name}» តម្លៃ ${money(price)}/${unitLabel}? ស្តុកពិតក្នុងព្រាង៖ ${previousStock}។ ស្តុកពេលបើកលក់៖ ${stock} ${unitLabel}។ អតិថិជននឹងអាចកម្មង់បាន។`)) return;
        save.disabled = publish.disabled = true;
        feedback.textContent = "កំពុងបើកលក់…";
        try {
            const data = await api("/admin/catalog-drafts/" + encodeURIComponent(row.sku) + "/publish", {
                method: "POST", body: JSON.stringify({name, price_usd: price, stock_on_hand: stock,
                    category_id: category, unit_type: unit, confirm_publish: true}),
            });
            dialog.close();
            productPageState.drafts = productPageState.drafts.filter(item => item.sku !== row.sku);
            productPageState.foods.unshift({...data.food, category_name: productPageState.categories.find(x => x.id === category)?.name});
            renderProductHub();
            toast("បានបើកលក់ក្នុងហាង");
        } catch (error) {
            feedback.textContent = "បើកលក់មិនបាន។ សូមផ្ទៀងផ្ទាត់ប្រភេទ និងថាមុខនេះមិនទាន់មានក្នុងហាង។";
        } finally { save.disabled = publish.disabled = false; }
    });
    form.addEventListener("submit", async event => {
        event.preventDefault();
        if (!editing || save.disabled) return;
        const row = editing;
        const num = input => input.value === "" ? null : input.valueAsNumber;
        save.disabled = true;
        feedback.textContent = "កំពុងរក្សាទុក…";
        try {
            const data = await api("/admin/catalog-drafts/" + encodeURIComponent(row.sku), {
                method: "PUT",
                body: JSON.stringify({
                    name: form.elements.name.value.trim(),
                    price_usd: num(form.elements.price),
                    stock_on_hand: num(form.elements.stock),
                }),
            });
            Object.assign(row, data.item);
            dialog.close();
            renderProductIndexTable();
            toast("បានរក្សាទុកទំនិញព្រាង");
        } catch {
            feedback.textContent = "រក្សាទុកមិនបាន។ សូមពិនិត្យព័ត៌មាន ហើយសាកម្តងទៀត។";
        } finally { save.disabled = false; }
    });
}

function wireProductHub() {
    renderProductHub();
    const table = document.querySelector("#productIndexTable");
    wireDraftEditor(table);
    document.querySelector("#productIndexSearch").addEventListener("input", (event) => {
        productPageState.indexSearch = event.target.value;
        renderProductIndexTable();
    });
    document.querySelector("#productIndexTable").addEventListener("click", (event) => {
        const link = event.target.closest("a[data-open-update]");
        if (link) storeSelectedProduct(link.dataset.openUpdate);
    });
}

function wireCategoryPage() {
    renderProductCategoryTable();
    resetProductCategoryForm();
    categoryForm()?.addEventListener("submit", saveProductCategory);
    document.querySelector("#productCategoryCancel")?.addEventListener("click", resetProductCategoryForm);
    document.querySelector("#productCategoryTable")?.addEventListener("click", (event) => {
        const edit = event.target.closest("button[data-edit-category]");
        const toggle = event.target.closest("button[data-toggle-category]");
        if (edit) editProductCategory(edit.dataset.editCategory);
        if (toggle) toggleProductCategory(toggle.dataset.toggleCategory);
    });
}

function wireUpdatePage() {
    const form = document.querySelector("#productUpdateForm");
    fillCategorySelect(form);
    renderUpdateTable();
    document.querySelector("#productUpdateSearch").addEventListener("input", (event) => {
        productPageState.updateSearch = event.target.value;
        renderUpdateTable();
    });
    form.addEventListener("submit", updateProduct);
    form.addEventListener("input", () => updateUpdateSummary(form));
    form.addEventListener("change", () => updateUpdateSummary(form));
    document.querySelector("#productUpdateTable").addEventListener("click", (event) => {
        const link = event.target.closest("a[data-open-update]");
        if (link) storeSelectedProduct(link.dataset.openUpdate);
    });
    const imageInput = document.querySelector('input[name="image_file"][form="productUpdateForm"]') || form.querySelector('input[name="image_file"]');
    imageInput?.addEventListener("change", (event) => {
        const file = event.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                showImagePreview(form, e.target.result);
            };
            reader.readAsDataURL(file);
        } else {
            showImagePreview(form, form.elements.image_url.value || "");
        }
    });
    document.querySelector("[data-trigger-update-image]")?.addEventListener("click", () => imageInput?.click());
    document.querySelector("[data-clear-update-image]")?.addEventListener("click", () => {
        if (imageInput) imageInput.value = "";
        form.elements.image_url.value = "";
        showImagePreview(form, "");
    });
    const selectedId = productIdFromUrl();
    if (selectedId && !productPageState.foods.find(f => f.id === selectedId)) {
        sessionStorage.removeItem("selectedProductForUpdate");
        toast("រកមិនឃើញមុខម្ហូបដែលបានជ្រើស");
    }
}

function wireDeletePage() {
    const selectedId = productIdFromUrl();
    if (selectedId) {
        const selectedFood = productPageState.foods.find((food) => food.id === selectedId);
        if (selectedFood) {
            productPageState.deleteSearch = selectedFood.name;
            document.querySelector("#productDeleteSearch").value = selectedFood.name;
        }
    }
    renderDeleteTable();
    document.querySelector("#productDeleteSearch").addEventListener("input", (event) => {
        productPageState.deleteSearch = event.target.value;
        renderDeleteTable();
    });
    document.querySelector("#productDeleteTable").addEventListener("click", (event) => {
        const button = event.target.closest("button[data-delete-product]");
        if (button) event.preventDefault();
    });
}

function renderCurrentProductPage() {
    const mode = productPageMode();
    if (mode === "hub") renderProductHub();
    if (mode === "categories") renderProductCategoryTable();
    if (mode === "update") {
        renderUpdateTable();
        const formFoodId = document.querySelector("#productUpdateForm")?.elements.food_id?.value || productIdFromUrl();
        if (formFoodId) showUpdateForm(formFoodId);
    }
    if (mode === "delete") renderDeleteTable();
    if (mode === "insert") {
        const form = document.querySelector("#productInsertForm");
        fillCategorySelect(form);
        updateInsertSummary(form);
    }
}

async function refreshProductPageFromServer() {
    try {
        await loadProductData();
        renderCurrentProductPage();
    } catch (error) {
        toast(error.message);
    }
}

async function initProductPages() {
    if (!checkAccess()) return;
    try {
        bindProductDeleteButtons();
        await loadProductData();
        const mode = productPageMode();
        if (mode === "hub") wireProductHub();
        if (mode === "insert") wireInsertPage();
        if (mode === "categories") wireCategoryPage();
        if (mode === "update") {
            wireUpdatePage();
            if (productIdFromUrl()) showUpdateForm(productIdFromUrl());
        }
        if (mode === "delete") wireDeletePage();
    } catch (error) {
        toast(error.message);
    }
}

window.addEventListener("pageshow", (event) => {
    if (event.persisted) refreshProductPageFromServer();
});

initProductPages();


