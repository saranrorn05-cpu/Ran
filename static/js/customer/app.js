const API = "/api";
const AUTO_PAYMENT_CHECK_DELAY_MS = 30000;

function prepareBakongCheckButton(box, buttonId, checkAgain) {
    if (!box) return null;
    let button = document.querySelector(`#${buttonId}`);
    if (!button) {
        button = document.createElement("button");
        button.id = buttonId;
        button.type = "button";
        button.className = "bakong-check-btn";
        box.appendChild(button);
    }
    window.clearInterval(button._cooldownTimer);
    button.hidden = true;
    button.disabled = false;
    button.textContent = "ខ្ញុំបានបង់រួច — ពិនិត្យម្ដងទៀត";
    button.onclick = checkAgain;
    return button;
}

function showBakongCheckButton(buttonId, retryAfter = 30) {
    const button = document.querySelector(`#${buttonId}`);
    if (!button) return;
    window.clearInterval(button._cooldownTimer);
    button.hidden = false;
    let remaining = Math.max(0, Number(retryAfter) || 0);
    const render = () => {
        button.disabled = remaining > 0;
        button.textContent = remaining > 0
            ? `អាចពិនិត្យម្ដងទៀតក្នុង ${remaining} វិនាទី`
            : "ខ្ញុំបានបង់រួច — ពិនិត្យម្ដងទៀត";
    };
    render();
    if (!remaining) return;
    button._cooldownTimer = window.setInterval(() => {
        remaining -= 1;
        render();
        if (remaining <= 0) window.clearInterval(button._cooldownTimer);
    }, 1000);
}
const DELIVERY_FEE = 0.01;
const FREE_DELIVERY_ITEM_COUNT = 3;
const MONTHLY_FREE_DELIVERY_PRICE = 5;
const MONTHLY_FREE_DELIVERY_MIN_ORDER = 10;
const WALLET_POINTS_PER_ORDER = 5;
const WALLET_POINTS_PER_DOLLAR = 100;

const state = {
    categories: [],
    foods: [],
    catalogError: false,
    catalogLoaded: false,
    orders: [],
    cart: JSON.parse(localStorage.getItem("of_cart") || "[]"),
    favorites: JSON.parse(localStorage.getItem("of_favorites") || "[]").map(String).filter(Boolean),
    user: JSON.parse(localStorage.getItem("of_user") || "null"),
    selectedCategory: "all",
    selectedLocation: "all",
    selectedSpeed: "all",
    selectedOffer: "all",
    foodPage: 1,
    favoritePage: 1,
    search: "",
    activeView: "menu",
    bakongTimer: null,
    bakongOrderId: null,
    bakongQr: "",
    checkoutBusy: false,
    checkoutStep: "cart",
    appliedCoupon: null,
    couponCheckTimer: null,
    wallet: null,
    settings: null,
    cartModal: {
        bakongTimer: null,
        bakongOrderId: null,
        bakongQr: "",
    },
    quickPay: {
        items: [],
        clearCart: false,
        successMessage: "",
        bakongTimer: null,
        bakongOrderId: null,
    },
    banners: [],
    bannerIndex: 0,
    notifications: [],
    notificationTimer: null,
};

let productSearchSuggestions = null;

// A profile saved before Bearer authentication was introduced is not a valid
// session. Clear it early so checkout cannot fail later with a hidden 401.
if (state.user && !localStorage.getItem("of_access_token")) {
    state.user = null;
    localStorage.removeItem("of_user");
    sessionStorage.setItem("of_auth_notice", "Please log in again to continue securely.");
}

let customerVoiceAudioContext = null;
let customerVoiceAudioUnlocked = false;
let homeBannerTimer = null;
let homepageLoaderFailsafe = null;
let homepageLoaderMinimumTimer = null;
let homepageLoaderStartedAt = 0;

const HOMEPAGE_LOADER_MINIMUM_MS = 2000;

function setupHomepageInitialLoader() {
    const loader = document.querySelector("#homepageInitialLoader");
    if (!loader) return;

    homepageLoaderStartedAt = performance.now();

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const animation = loader.querySelector("dotlottie-wc");
        animation?.removeAttribute("autoplay");
        animation?.removeAttribute("loop");
    }

    window.clearTimeout(homepageLoaderFailsafe);
    window.clearTimeout(homepageLoaderMinimumTimer);
    homepageLoaderMinimumTimer = null;
    homepageLoaderFailsafe = window.setTimeout(() => hideHomepageInitialLoader(true), 12000);
}

function hideHomepageInitialLoader(force = false) {
    const loader = document.querySelector("#homepageInitialLoader");
    if (!loader) return;

    if (!force && homepageLoaderStartedAt) {
        const remaining = HOMEPAGE_LOADER_MINIMUM_MS - (performance.now() - homepageLoaderStartedAt);
        if (remaining > 0) {
            if (!homepageLoaderMinimumTimer) {
                homepageLoaderMinimumTimer = window.setTimeout(() => {
                    homepageLoaderMinimumTimer = null;
                    hideHomepageInitialLoader();
                }, remaining);
            }
            return;
        }
    }

    window.clearTimeout(homepageLoaderFailsafe);
    window.clearTimeout(homepageLoaderMinimumTimer);
    homepageLoaderFailsafe = null;
    homepageLoaderMinimumTimer = null;
    document.body?.setAttribute("aria-busy", "false");
    if (loader.classList.contains("is-leaving")) return;

    loader.classList.add("is-leaving");
    window.setTimeout(() => loader.remove(), 350);
}

const views = {
    menu: document.querySelector("#menuView"),
    favorites: document.querySelector("#favoritesView"),
    contact: document.querySelector("#contactView"),
};

function unlockCustomerVoiceAudio() {
    customerVoiceAudioUnlocked = true;
    try {
        const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
        if (AudioContextCtor && !customerVoiceAudioContext) customerVoiceAudioContext = new AudioContextCtor();
        if (customerVoiceAudioContext?.state === "suspended") customerVoiceAudioContext.resume().catch(() => {});
        window.speechSynthesis?.getVoices?.();
    } catch (error) {
        console.warn("Customer audio unlock failed:", error);
    }
}

["pointerdown", "keydown", "touchstart"].forEach((eventName) => {
    window.addEventListener(eventName, unlockCustomerVoiceAudio, { once: true, passive: true });
});

function preloadCustomerNotificationAudio() {
    [
        "/static/audio/customer-delivery-arrived-km.ogg?v=ratan-male-2",
        "/static/audio/notification.ogg",
    ].forEach((src) => {
        const audio = new Audio(src);
        audio.preload = "auto";
        audio.load();
    });
}

document.addEventListener("DOMContentLoaded", preloadCustomerNotificationAudio);

function money(value) {
    return `$${Number(value || 0).toFixed(2)}`;
}

function roundMoney(value) {
    return Math.round(Number(value || 0) * 100) / 100;
}

function escapeHtml(value) {
    return String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function qrImageUrl(value) {
    return `${API}/payments/qr?data=${encodeURIComponent(value)}`;
}

function openPaymentSuccess(order) {
    if (order?.id) {
        localStorage.setItem("of_last_success_order_id", order.id);
        window.location.href = `/payment-success.html?order_id=${encodeURIComponent(order.id)}`;
        return;
    }
    window.location.href = "/payment-success.html";
}

function toast(message) {
    const node = document.querySelector("#toast");
    node.textContent = message;
    node.classList.add("show");
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => node.classList.remove("show"), 2600);
}

async function api(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    const token = localStorage.getItem("of_access_token");
    if (token && !headers.Authorization) headers.Authorization = `Bearer ${token}`;
    Object.keys(headers).forEach((key) => {
        if (headers[key] === undefined) delete headers[key];
    });

    if (options.body instanceof FormData) {
        delete headers["Content-Type"];
    } else {
        headers["Content-Type"] = "application/json";
    }

    const url = `${API}${path}`;
    const response = await fetch(url, {
        ...options,
        headers,
    });
    const text = await response.text();
    let data;
    try {
        data = text ? JSON.parse(text) : {};
    } catch (error) {
        const type = response.headers.get("content-type") || "unknown";
        throw new Error(`API returned non-JSON for ${path} (${response.status} ${type}) from ${url}.`);
    }
    if (response.status === 401 && !path.startsWith("/auth/")) {
        localStorage.removeItem("of_user");
        localStorage.removeItem("of_access_token");
        state.user = null;
        accountLabel();
        const isPublicHomepage = window.location.pathname === "/" || window.location.pathname === "/index.html";
        if (!isPublicHomepage) {
            sessionStorage.setItem("of_auth_notice", "Your session expired. Please log in again.");
            const next = `${window.location.pathname}${window.location.search}${window.location.hash}`;
            window.location.href = `/login?next=${encodeURIComponent(next)}`;
        }
        throw new Error("Your session expired. Please log in again.");
    }
    if (!response.ok || data.success === false) {
        const detail = data.detail;
        const error = new Error(data.error || (typeof detail === "string" ? detail : detail?.message) || "Request failed");
        error.status = response.status;
        error.detail = detail;
        throw error;
    }
    return data;
}

function currentUserId() {
    return state.user?.id || state.user?._id || "";
}

function cleanCartAddons(addons = []) {
    return (Array.isArray(addons) ? addons : [])
        .filter((addon) => addon && addon.name)
        .map((addon) => ({
            name: String(addon.name || "").trim(),
            price: Number(addon.price || 0),
        }));
}

function cartItemKey(item) {
    return JSON.stringify({
        food_id: String(item.food_id || ""),
        variation: String(item.variation || ""),
        options: item.options || {},
        addons: cleanCartAddons(item.addons),
    });
}

function normalizeCartItem(item) {
    return {
        ...item,
        food_id: String(item.food_id || "").trim(),
        food_name: item.food_name || item.name || "Food",
        base_price: Number(item.base_price ?? item.price ?? 0),
        price: Number(item.price || 0),
        option_total: Number(item.option_total || 0),
        variation: String(item.variation || ""),
        options: item.options || {},
        addons: cleanCartAddons(item.addons),
        qty: Math.max(Number(item.qty || 1), 1),
    };
}

function orderPayloadItems(items = state.cart) {
    return items
        .map(normalizeCartItem)
        .map((item) => ({
            food_id: item.food_id,
            qty: item.qty,
            variation: item.variation,
            options: item.options,
            addons: item.addons,
        }))
        .filter((item) => item.food_id);
}

function cartPayloadItems() {
    return orderPayloadItems(state.cart);
}

function variationSummary(options = {}) {
    return Object.entries(options || {})
        .filter(([, value]) => String(value || "").trim())
        .map(([key, value]) => `${key}: ${value}`)
        .join(", ");
}

function itemOptionsText(item) {
    const normalized = normalizeCartItem(item);
    const optionText = variationSummary(normalized.options);
    const addonText = normalized.addons.map((addon) => `${addon.name} +${money(addon.price)}`).join(", ");
    return [optionText, addonText].filter(Boolean).join(" • ");
}

function mergeCartItems(serverCart = [], localCart = []) {
    const rows = new Map();
    [...serverCart, ...localCart].forEach((item) => {
        const normalized = normalizeCartItem(item);
        if (!normalized.food_id) return;
        const key = cartItemKey(normalized);
        const existing = rows.get(key);
        rows.set(key, {
            ...existing,
            ...normalized,
            qty: existing ? Math.max(Number(existing.qty || 1), normalized.qty) : normalized.qty,
        });
    });
    return Array.from(rows.values());
}

function normalizeFavoriteIds(ids = []) {
    return [...new Set(ids.map((id) => String(id || "").trim()).filter(Boolean))];
}

async function syncCartToServer() {
    const userId = currentUserId();
    if (!userId) return;
    await api(`/customer-state/${encodeURIComponent(userId)}/cart`, {
        method: "PUT",
        body: JSON.stringify({ items: cartPayloadItems() }),
    });
}

async function syncFavoritesToServer() {
    const userId = currentUserId();
    if (!userId) return;
    await api(`/customer-state/${encodeURIComponent(userId)}/favorites`, {
        method: "PUT",
        body: JSON.stringify({ food_ids: normalizeFavoriteIds(state.favorites) }),
    });
}

function queueCustomerStateSync(type) {
    const userId = currentUserId();
    if (!userId) return;
    const key = type === "favorites" ? "favoriteSyncTimer" : "cartSyncTimer";
    window.clearTimeout(state[key]);
    state[key] = window.setTimeout(async () => {
        try {
            if (type === "favorites") await syncFavoritesToServer();
            else await syncCartToServer();
        } catch (error) {
            console.warn(`Could not sync ${type}`, error);
        }
    }, 350);
}

async function loadCustomerStorage() {
    const userId = currentUserId();
    if (!userId) return;
    try {
        const data = await api(`/customer-state/${encodeURIComponent(userId)}`);
        const mergedCart = mergeCartItems(data.cart || [], state.cart);
        const mergedFavorites = normalizeFavoriteIds([...(data.favorites || []), ...state.favorites]);
        state.cart = mergedCart;
        state.favorites = mergedFavorites;
        saveCart({ sync: false });
        saveFavorites({ sync: false });
        await Promise.all([syncCartToServer(), syncFavoritesToServer()]);
    } catch (error) {
        console.warn("Could not load saved cart/favorites", error);
    }
}

async function loadWallet() {
    const userId = currentUserId();
    if (!userId) {
        state.wallet = null;
        renderWalletSummary();
        return null;
    }
    try {
        const data = await api(`/users/${encodeURIComponent(userId)}/wallet`);
        state.wallet = data.wallet || null;
        renderWalletSummary();
        return state.wallet;
    } catch (error) {
        console.warn("Could not load wallet", error);
        state.wallet = null;
        renderWalletSummary();
        return null;
    }
}

async function loadPublicSettings() {
    try {
        const data = await api("/settings/public", { cache: "no-store" });
        state.settings = data.settings || null;
    } catch (error) {
        console.warn("Could not load public settings", error);
        state.settings = null;
    }
}

function settingNumber(key, fallback) {
    const value = Number(state.settings?.[key]);
    return Number.isFinite(value) ? value : fallback;
}

function configuredDeliveryFee() {
    return roundMoney(Math.max(settingNumber("delivery_fee", DELIVERY_FEE), 0));
}

function configuredFreeDeliveryItemCount() {
    return Math.max(Math.floor(settingNumber("free_delivery_item_count", FREE_DELIVERY_ITEM_COUNT)), 0);
}

function configuredPointsPerDollar() {
    return Math.max(Math.floor(settingNumber("points_per_dollar", WALLET_POINTS_PER_DOLLAR)), 1);
}

function monthlyFreeDeliveryPrice() {
    const walletValue = Number(state.wallet?.free_delivery_pass_price);
    return roundMoney(Math.max(Number.isFinite(walletValue) ? walletValue : settingNumber("monthly_free_delivery_price", MONTHLY_FREE_DELIVERY_PRICE), 0));
}

function monthlyFreeDeliveryMinOrder() {
    const walletValue = Number(state.wallet?.free_delivery_pass_min_order);
    return roundMoney(Math.max(Number.isFinite(walletValue) ? walletValue : settingNumber("monthly_free_delivery_min_order", MONTHLY_FREE_DELIVERY_MIN_ORDER), 0));
}

function renderWalletSummary() {
    const cashBalance = walletCashBalance();
    const points = walletPoints();
    const spendableBalance = walletSpendableBalance();
    const walletBalanceNodes = document.querySelectorAll("[data-wallet-balance], #walletBalance");
    const walletPointNodes = document.querySelectorAll("[data-wallet-points], #loyaltyPoints");
    walletBalanceNodes.forEach((node) => {
        node.textContent = money(spendableBalance);
        node.title = `Cash ${money(cashBalance)} + points ${money(walletPointsValue())}`;
    });
    walletPointNodes.forEach((node) => {
        node.textContent = `${points} pts`;
    });
    const walletChoiceText = document.querySelector("#walletChoiceText");
    if (walletChoiceText) {
        walletChoiceText.textContent = state.wallet
            ? `Balance ${money(spendableBalance)} / ${points} points`
            : "Login ដើម្បីប្រើ Wallet";
    }
    const walletPayRadio = document.querySelector("#checkoutForm input[name='payment_timing'][value='wallet']");
    if (walletPayRadio) walletPayRadio.disabled = !state.wallet;

    syncCheckoutPaymentLabels();
    const codDisabled = isDeliveryCheckout() && Boolean(state.wallet?.cod_disabled);
    const codRadio = document.querySelector("#checkoutForm input[name='payment_timing'][value='delivery']");
    const onlineRadio = document.querySelector("#checkoutForm input[name='payment_timing'][value='now']");
    const codStatus = document.querySelector("#deliveryFailurePolicyStatus");
    if (codRadio) {
        codRadio.disabled = codDisabled;
        codRadio.closest(".payment-option")?.classList.toggle("is-disabled", codDisabled);
        if (codDisabled && codRadio.checked && onlineRadio) {
            onlineRadio.checked = true;
            const methodInput = document.querySelector("#checkoutPaymentMethod");
            if (methodInput) methodInput.value = "Bakong";
            hideBakongPayment();
        }
    }
    if (codStatus) {
        codStatus.hidden = !isDeliveryCheckout() || !state.wallet?.delivery_warning;
        codStatus.textContent = isDeliveryCheckout() ? state.wallet?.delivery_warning || "" : "";
        codStatus.className = `coupon-status ${codDisabled ? "error" : ""}`.trim();
    }
}

function walletCashBalance(wallet = state.wallet) {
    return Math.max(Number(wallet?.balance || 0), 0);
}

function walletPoints(wallet = state.wallet) {
    return Math.max(Math.floor(Number(wallet?.loyalty_points || 0)), 0);
}

function walletPointsValue(wallet = state.wallet) {
    return roundMoney(walletPoints(wallet) / configuredPointsPerDollar());
}

function walletSpendableBalance(wallet = state.wallet) {
    return roundMoney(walletCashBalance(wallet) + walletPointsValue(wallet));
}

function saveCart(options = {}) {
    localStorage.setItem("of_cart", JSON.stringify(state.cart));
    const count = state.cart.reduce((sum, item) => sum + item.qty, 0);
    const cartCount = document.querySelector("#cartCount");
    const mobileCartCount = document.querySelector("#mobileCartCount");
    const mobileCartTotal = document.querySelector("#mobileCartTotal");
    const mobileCartBar = document.querySelector("#mobileCartBar");

    document.querySelectorAll("#cartCount, #mobileCartCount, #k24HeaderCartCount, .k24-cart-badge").forEach(el => {
        el.textContent = count;
    });
    if (mobileCartTotal) mobileCartTotal.textContent = money(checkoutGrandTotal());
    if (mobileCartBar) mobileCartBar.hidden = count === 0;
    document.body.classList.toggle("has-mobile-cart", count > 0);
    renderCheckoutSummary();
    const cartModal = document.querySelector("#cartModal");
    if (!cartModal?.hasAttribute("hidden")) {
        renderCartModal();
    }
    if (options.sync !== false) queueCustomerStateSync("cart");
}

function saveFavorites(options = {}) {
    localStorage.setItem("of_favorites", JSON.stringify(state.favorites));
    const favoriteCount = document.querySelector("#favoriteCount");
    if (favoriteCount) favoriteCount.textContent = state.favorites.length;
    if (options.sync !== false) queueCustomerStateSync("favorites");
}

function cartTotal() {
    return state.cart.reduce((sum, item) => sum + Number(item.qty || 0) * Number(item.price || 0), 0);
}

function cartItemCount() {
    return state.cart.reduce((sum, item) => sum + item.qty, 0);
}

function selectedOrderType() {
    return document.querySelector("#checkoutForm select[name='order_type']")?.value || "Delivery";
}

function isDeliveryCheckout() {
    return selectedOrderType().trim().toLowerCase() === "delivery";
}

function freeDeliveryPassActive() {
    if (state.wallet?.free_delivery_pass_active === true) return true;
    const expiresAt = state.wallet?.free_delivery_pass_active_until;
    if (!expiresAt) return false;
    const expiry = new Date(String(expiresAt).replace(" ", "T"));
    return Number.isFinite(expiry.getTime()) && expiry.getTime() > Date.now();
}

function freeDeliveryPassApplies() {
    return isDeliveryCheckout()
        && freeDeliveryPassActive()
        && cartTotal() >= monthlyFreeDeliveryMinOrder();
}

function checkoutTipAmount() {
    return 0;
}

function checkoutDeliveryFee() {
    if (!isDeliveryCheckout() || cartItemCount() <= 0 || freeDeliveryPassApplies()) return 0;
    const freeItemCount = configuredFreeDeliveryItemCount();
    if (freeItemCount && cartItemCount() >= freeItemCount) return 0;
    return configuredDeliveryFee();
}

function deliveryFeeSummaryHtml(delivery, itemCount, isDelivery = true) {
    if (!itemCount) return "$0.00";
    if (!isDelivery) return "$0.00";
    if (delivery > 0) return money(delivery);
    return `
        <span class="delivery-discount">
            <span class="delivery-fee-before">${money(configuredDeliveryFee())}</span>
            <span class="delivery-fee-free">$0.00 FREE</span>
        </span>
    `;
}

function couponDiscountAmount(coupon = state.appliedCoupon, subtotal = cartTotal()) {
    if (!coupon) return 0;
    const minOrder = Number(coupon.min_order || 0);
    if (subtotal < minOrder) return 0;
    let discount = 0;
    if (coupon.discount_type === "Percent") {
        discount = subtotal * Number(coupon.discount_value || 0) / 100;
        if (coupon.max_discount) discount = Math.min(discount, Number(coupon.max_discount));
    } else {
        discount = Number(coupon.discount_value || 0);
    }
    return Math.min(Math.max(discount, 0), subtotal);
}

function checkoutCouponCode() {
    const code = String(state.appliedCoupon?.code || "").trim();
    const hidden = document.querySelector("#checkoutCouponCode");
    if (hidden) hidden.value = code;
    return code;
}

function isWalletCheckoutSelected() {
    return document.querySelector("#checkoutForm input[name='payment_timing']:checked")?.value === "wallet";
}

function checkoutTotalBeforeWallet() {
    return roundMoney(Math.max(cartTotal() - couponDiscountAmount() + checkoutDeliveryFee() + checkoutTipAmount(), 0));
}

function checkoutWalletPointsToUse(totalBeforeWallet = checkoutTotalBeforeWallet()) {
    if (!isWalletCheckoutSelected() || !state.wallet) return 0;
    const maxPointsForTotal = Math.max(Math.round(totalBeforeWallet * configuredPointsPerDollar()), 0);
    return Math.min(walletPoints(), maxPointsForTotal);
}

function checkoutWalletPointsDiscount(totalBeforeWallet = checkoutTotalBeforeWallet()) {
    const pointsDiscount = checkoutWalletPointsToUse(totalBeforeWallet) / configuredPointsPerDollar();
    return roundMoney(Math.min(pointsDiscount, totalBeforeWallet));
}

function checkoutWalletCashToUse(totalBeforeWallet = checkoutTotalBeforeWallet()) {
    if (!isWalletCheckoutSelected() || !state.wallet) return 0;
    const remaining = Math.max(totalBeforeWallet - checkoutWalletPointsDiscount(totalBeforeWallet), 0);
    return roundMoney(Math.min(walletCashBalance(), remaining));
}

function checkoutWalletCredit(totalBeforeWallet = checkoutTotalBeforeWallet()) {
    if (!isWalletCheckoutSelected() || !state.wallet) return 0;
    return roundMoney(checkoutWalletPointsDiscount(totalBeforeWallet) + checkoutWalletCashToUse(totalBeforeWallet));
}

function clearCheckoutCoupon(showMessage = true) {
    state.appliedCoupon = null;
    const input = document.querySelector("#checkoutCouponInput");
    const hidden = document.querySelector("#checkoutCouponCode");
    const status = document.querySelector("#couponStatus");
    const clearButton = document.querySelector("#clearCheckoutCouponBtn");
    if (input) input.value = "";
    if (hidden) hidden.value = "";
    if (status) {
        status.textContent = showMessage ? "Coupon ត្រូវបានសម្អាត។" : "";
        status.className = "coupon-status";
    }
    if (clearButton) clearButton.hidden = true;
    renderCheckoutSummary();
}

async function applyCheckoutCoupon() {
    window.clearTimeout(state.couponCheckTimer);
    const input = document.querySelector("#checkoutCouponInput");
    const status = document.querySelector("#couponStatus");
    const clearButton = document.querySelector("#clearCheckoutCouponBtn");
    const code = String(input?.value || "").trim().toUpperCase();
    if (!code) {
        clearCheckoutCoupon(false);
        if (status) status.textContent = "សូមបញ្ចូល coupon code";
        return;
    }
    try {
        const data = await api("/coupons/validate", {
            method: "POST",
            body: JSON.stringify({ code, subtotal: cartTotal() }),
        });
        state.appliedCoupon = data.coupon;
        if (input) input.value = data.coupon.code || code;
        if (status) {
            status.textContent = `បានប្រើ coupon ${data.coupon.code}: ចុះ ${money(data.discount)}។`;
            status.className = "coupon-status success";
        }
        if (clearButton) clearButton.hidden = false;
        renderCheckoutSummary();
    } catch (error) {
        state.appliedCoupon = null;
        if (status) {
            status.textContent = error.message;
            status.className = "coupon-status error";
        }
        if (clearButton) clearButton.hidden = true;
        renderCheckoutSummary();
    }
}

function queueCheckoutCouponValidation() {
    const input = document.querySelector("#checkoutCouponInput");
    const status = document.querySelector("#couponStatus");
    const clearButton = document.querySelector("#clearCheckoutCouponBtn");
    if (!input) return;
    const code = String(input.value || "").trim().toUpperCase().replace(/\s+/g, "");
    if (input.value !== code) input.value = code;
    window.clearTimeout(state.couponCheckTimer);
    if (!code) {
        clearCheckoutCoupon(false);
        if (status) {
            status.textContent = "បញ្ចូល Promo Code ដើម្បីទទួលបានការបញ្ចុះតម្លៃ។";
            status.className = "coupon-status";
        }
        return;
    }
    if (state.appliedCoupon?.code && state.appliedCoupon.code !== code) {
        state.appliedCoupon = null;
        if (clearButton) clearButton.hidden = true;
        renderCheckoutSummary();
    }
    if (code.length < 3) {
        if (status) {
            status.textContent = "Promo Code ត្រូវមានយ៉ាងតិច 3 តួអក្សរ។";
            status.className = "coupon-status";
        }
        return;
    }
    if (status) {
        status.textContent = "កំពុងពិនិត្យ Promo Code...";
        status.className = "coupon-status";
    }
    state.couponCheckTimer = window.setTimeout(applyCheckoutCoupon, 650);
}

async function ensureCheckoutCouponReady() {
    const input = document.querySelector("#checkoutCouponInput");
    const typedCode = String(input?.value || "").trim().toUpperCase();
    if (!typedCode) {
        clearCheckoutCoupon(false);
        return true;
    }
    await applyCheckoutCoupon();
    return state.appliedCoupon?.code === typedCode;
}

function checkoutGrandTotal() {
    const totalBeforeWallet = checkoutTotalBeforeWallet();
    return roundMoney(Math.max(totalBeforeWallet - checkoutWalletCredit(totalBeforeWallet), 0));
}

function syncCheckoutModeFields() {
    const type = selectedOrderType().trim().toLowerCase();
    const isDelivery = type === "delivery";
    const pickupField = document.querySelector("#pickupTimeField");
    const tableField = document.querySelector("#tableNumberField");
    const locationPicker = document.querySelector(".checkout-location-picker");
    const provinceField = document.querySelector(".checkout-province-field");
    const addressField = document.querySelector("#checkoutForm textarea[name='address']")?.closest("label");
    const contactFields = document.querySelectorAll("#checkoutForm .checkout-contact-field");

    if (pickupField) pickupField.hidden = type !== "pickup";
    if (tableField) tableField.hidden = type !== "dine in";
    if (provinceField) provinceField.style.display = isDeliveryCheckout() ? "" : "none";
    if (locationPicker) locationPicker.hidden = !isDelivery;
    if (addressField) addressField.hidden = !isDelivery;
    contactFields.forEach((field) => {
        field.hidden = !isDelivery;
        field.querySelectorAll("input, textarea, select").forEach((control) => {
            control.disabled = !isDelivery;
            control.required = isDelivery && ["customer_name", "phone"].includes(control.name);
        });
    });
    document.querySelectorAll(".checkout-page-body [data-order-type]").forEach((button) => {
        const active = String(button.dataset.orderType || "").trim().toLowerCase() === type;
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", String(active));
    });
}

function renderFreeDeliveryPassBox() {
    const box = document.querySelector("#freeDeliveryPassBox");
    const status = document.querySelector("#freeDeliveryPassStatus");
    const button = document.querySelector("#buyFreeDeliveryPassBtn");
    if (!box || !status || !button) return;

    const active = freeDeliveryPassActive();
    const applies = freeDeliveryPassApplies();
    const price = monthlyFreeDeliveryPrice();
    const minOrder = monthlyFreeDeliveryMinOrder();
    box.classList.toggle("is-active", active);
    button.hidden = active;
    button.textContent = `Buy ${money(price)} Pass`;

    if (!state.user?.id) {
        status.textContent = `${money(price)}/month - login to activate free delivery from ${money(minOrder)}`;
    } else if (active) {
        const expiry = state.wallet?.free_delivery_pass_active_until || "";
        status.textContent = applies
            ? `Active now - delivery fee removed. Expires ${expiry}`
            : `Active until ${expiry}. Applies to delivery orders from ${money(minOrder)}.`;
    } else {
        status.textContent = `${money(price)}/month - free delivery on delivery orders from ${money(minOrder)}`;
    }
}

function renderCheckoutSummary() {
    const itemCount = cartItemCount();
    const subtotal = cartTotal();
    const delivery = checkoutDeliveryFee();
    const tip = checkoutTipAmount();
    const couponDiscount = couponDiscountAmount(state.appliedCoupon, subtotal);
    const totalBeforeWallet = roundMoney(Math.max(subtotal - couponDiscount + delivery + tip, 0));
    const walletDiscount = checkoutWalletCredit(totalBeforeWallet);
    const walletPointsUsed = checkoutWalletPointsToUse(totalBeforeWallet);
    const total = roundMoney(Math.max(totalBeforeWallet - walletDiscount, 0));
    const freeItemCount = configuredFreeDeliveryItemCount();
    const remaining = Math.max(freeItemCount - itemCount, 0);
    const isDelivery = isDeliveryCheckout();

    const itemBadge = document.querySelector("#summaryItemBadge");
    const itemCountNode = document.querySelector("#summaryItemCount");
    const subtotalNode = document.querySelector("#summarySubtotal");
    const deliveryNode = document.querySelector("#summaryDelivery");
    const discountLine = document.querySelector("#summaryDiscountLine");
    const discountNode = document.querySelector("#summaryDiscount");
    const walletLine = document.querySelector("#summaryWalletLine");
    const walletNode = document.querySelector("#summaryWallet");
    const totalNode = document.querySelector("#checkoutTotal");
    const promoTitle = document.querySelector("#deliveryPromoTitle");
    const promoText = document.querySelector("#deliveryPromoText");
    const progressFill = document.querySelector("#deliveryProgressFill");
    const addMoreButton = document.querySelector("#addMoreForDeliveryBtn");
    const nextButton = document.querySelector("#goCheckoutInfoBtn");
    const summaryNextButton = document.querySelector("#checkoutSummaryNextBtn");
    const couponStatus = document.querySelector("#couponStatus");

    if (itemBadge) itemBadge.textContent = `${itemCount} មុខ`;
    if (itemCountNode) itemCountNode.textContent = itemCount;
    if (subtotalNode) subtotalNode.textContent = money(subtotal);
    if (deliveryNode) deliveryNode.innerHTML = deliveryFeeSummaryHtml(delivery, itemCount, isDelivery);
    if (discountLine) discountLine.hidden = couponDiscount <= 0 && !state.appliedCoupon;
    if (discountNode) discountNode.textContent = couponDiscount > 0 ? `-${money(couponDiscount)}` : "$0.00";
    if (walletLine) walletLine.hidden = walletDiscount <= 0 && !isWalletCheckoutSelected();
    if (walletNode) {
        walletNode.textContent = walletDiscount > 0 ? `-${money(walletDiscount)}` : "$0.00";
        walletNode.title = walletPointsUsed > 0 ? `${walletPointsUsed} points used` : "";
    }
    if (totalNode) totalNode.textContent = money(total);
    const confirmTotal = document.querySelector("#checkoutConfirmTotal");
    if (confirmTotal) confirmTotal.textContent = money(total);
    const paywayPreview = document.querySelector("#paywayPreview");
    if (paywayPreview) paywayPreview.textContent = getCheckoutPaymentTiming() === "payway"
        ? `ត្រូវបង់ ${Math.round(total * 4050).toLocaleString("en-US")} KHR · 1 USD = 4,050 KHR`
        : "1 USD = 4,050 KHR (store rate)";
    syncCheckoutModeFields();
    renderFreeDeliveryPassBox();
    renderWalletSummary();
    if (state.appliedCoupon && couponDiscount <= 0 && couponStatus) {
        couponStatus.textContent = `Coupon ${state.appliedCoupon.code} ត្រូវការទិញចាប់ពី ${money(state.appliedCoupon.min_order || 0)}។`;
        couponStatus.className = "coupon-status error";
    }
    checkoutCouponCode();

    if (promoTitle && promoText) {
        if (!isDelivery) {
            promoTitle.textContent = "មិនមានថ្លៃដឹកជញ្ជូន";
            promoText.textContent = "Pickup និង Dine In មិនគិតថ្លៃដឹកជញ្ជូនទេ។";
        } else if (freeDeliveryPassApplies()) {
            promoTitle.textContent = "Monthly FreeDelivery Pass Active";
            promoText.textContent = `Order នេះចាប់ពី ${money(monthlyFreeDeliveryMinOrder())} ឡើងទៅ ដូច្នេះ delivery fee = $0.00។`;
        } else if (!itemCount) {
            promoTitle.textContent = "ទិញ 3 មុខឡើងទៅ ដឹកជញ្ជូនឥតគិតថ្លៃ";
            promoText.textContent = "បន្ថែម 3 មុខ ដើម្បីទទួលបាន Free Delivery។";
        } else if (remaining > 0) {
            promoTitle.textContent = "ជិតទទួលបាន Free Delivery";
            promoText.textContent = `បន្ថែម ${remaining} មុខទៀត ដើម្បីទទួលបានថ្លៃដឹកជញ្ជូន $0.00។`;
        } else {
            promoTitle.textContent = "Free Delivery បានដោះសោ";
            promoText.textContent = "ប្រព័ន្ធបង្ហាញថ្លៃដឹកជញ្ជូន $0.00 ដោយស្វ័យប្រវត្តិ។";
        }
    }

    if (addMoreButton) {
        addMoreButton.textContent = itemCount >= FREE_DELIVERY_ITEM_COUNT ? "មើលម៉ឺនុយ" : "បន្ថែមផលិតផល";
    }

    if (progressFill) {
        progressFill.style.width = `${!isDelivery ? 100 : Math.min(itemCount / FREE_DELIVERY_ITEM_COUNT, 1) * 100}%`;
    }

    if (addMoreButton) {
        addMoreButton.textContent = freeItemCount && itemCount >= freeItemCount ? "View menu" : "Add more items";
    }

    if (progressFill) {
        progressFill.style.width = `${!isDelivery || !freeItemCount ? 100 : Math.min(itemCount / freeItemCount, 1) * 100}%`;
    }

    if (nextButton) {
        const isInfoStep = state.checkoutStep === "info";
        nextButton.hidden = isInfoStep;
        nextButton.classList.toggle("is-hidden", isInfoStep);
        nextButton.style.display = isInfoStep ? "none" : "";
        nextButton.disabled = itemCount === 0 || isInfoStep;
    }
    if (summaryNextButton) summaryNextButton.disabled = itemCount === 0;
}

async function buyFreeDeliveryPass() {
    const userId = currentUserId();
    if (!userId) {
        toast("Please login to buy FreeDelivery pass.");
        return;
    }
    const price = monthlyFreeDeliveryPrice();
    if (walletCashBalance() < price) {
        toast(`Wallet balance needs ${money(price)} for FreeDelivery pass.`);
        return;
    }
    try {
        const data = await api(`/users/${encodeURIComponent(userId)}/free-delivery-pass`, {
            method: "POST",
            body: JSON.stringify({}),
        });
        state.wallet = data.wallet || state.wallet;
        renderCheckoutSummary();
        toast(data.message || "FreeDelivery pass activated.");
    } catch (error) {
        toast(error.message);
    }
}

function statusClass(status) {
    return String(status || "").toLowerCase().replace(/\s+/g, "-");
}

function showView(name) {
    const activeName = views[name] ? name : "menu";
    closeCartPanel();
    state.activeView = activeName;
    Object.entries(views).forEach(([viewName, node]) => {
        if (node) node.classList.toggle("active", viewName === activeName);
    });
    document.querySelectorAll(".nav-tab").forEach((button) => {
        button.classList.toggle("active", button.dataset.view === activeName);
    });
    if (activeName === "favorites") renderFavorites();
}

function openCartPanel(step = "cart") {
    const panel = document.querySelector("#cartView");
    if (!panel) return;
    renderCart();
    panel.hidden = false;
    panel.classList.add("active");
    document.querySelectorAll(".nav-tab").forEach((button) => {
        button.classList.toggle("active", button.dataset.view === "cart");
    });
    showCheckoutStep(step);
}

function closeCartPanel() {
    const panel = document.querySelector("#cartView");
    if (!panel) return;
    panel.hidden = true;
    panel.classList.remove("active");
    document.querySelectorAll(".nav-tab").forEach((button) => {
        button.classList.toggle("active", button.dataset.view === state.activeView);
    });
}

function fillCheckoutFormFromUser() {
    const form = document.querySelector("#checkoutForm");
    if (!form || !state.user) return;

    const nameInput = form.querySelector("input[name='customer_name']");
    const emailInput = form.querySelector("input[name='email']");
    const phoneInput = form.querySelector("input[name='phone']");
    const addressInput = form.querySelector("textarea[name='address']");

    if (nameInput && !nameInput.value) nameInput.value = state.user.name || "";
    if (emailInput && !emailInput.value) emailInput.value = state.user.email || "";
    if (phoneInput && !phoneInput.value) phoneInput.value = state.user.phone || "";
    if (addressInput && !addressInput.value) addressInput.value = state.user.address || "";
}

function mapUrlForCoords(latitude, longitude) {
    return `https://www.google.com/maps?q=${Number(latitude).toFixed(6)},${Number(longitude).toFixed(6)}`;
}

function setCheckoutLocation(latitude, longitude) {
    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
        toast("ទីតាំងមិនត្រឹមត្រូវ");
        return;
    }

    const latText = lat.toFixed(6);
    const lngText = lng.toFixed(6);
    const mapUrl = mapUrlForCoords(lat, lng);
    const latitudeInput = document.querySelector("#deliveryLatitude");
    const longitudeInput = document.querySelector("#deliveryLongitude");
    const mapInput = document.querySelector("#deliveryMapUrl");
    const status = document.querySelector("#checkoutLocationStatus");
    const preview = document.querySelector("#checkoutLocationPreview");
    const mapLink = document.querySelector("#checkoutLocationMapLink");
    const addressInput = document.querySelector("#checkoutForm textarea[name='address']");

    if (latitudeInput) latitudeInput.value = latText;
    if (longitudeInput) longitudeInput.value = lngText;
    if (mapInput) mapInput.value = mapUrl;
    if (status) status.textContent = "បានកំណត់ទីតាំងដឹកជញ្ជូន";
    if (preview) preview.textContent = `GPS: ${latText}, ${lngText}`;
    if (mapLink) {
        mapLink.href = mapUrl;
        mapLink.hidden = false;
    }
    if (addressInput && !addressInput.value.trim()) {
        addressInput.value = `ទីតាំង GPS: ${latText}, ${lngText}`;
    }
}

function checkoutAddress(form) {
    const address = String(form.get("address") || state.user?.address || "").trim();
    const province = String(form.get("delivery_province") || "").trim();
    return [address, province].filter(Boolean).join(", ");
}

function applyManualDeliveryCoords() {
    const value = String(document.querySelector("#manualDeliveryCoords")?.value || "").trim();
    const match = value.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
    if (!match) return toast("សូមបញ្ចូល Latitude, Longitude ដូចឧទាហរណ៍ខាងលើ");
    setCheckoutLocation(match[1], match[2]);
}

function checkoutLocationPayload(form) {
    if (!isDeliveryCheckout()) {
        return {
            delivery_latitude: null,
            delivery_longitude: null,
            delivery_map_url: "",
        };
    }
    const rawLat = String(form.get("delivery_latitude") || "").trim();
    const rawLng = String(form.get("delivery_longitude") || "").trim();
    const lat = rawLat ? Number(rawLat) : NaN;
    const lng = rawLng ? Number(rawLng) : NaN;
    return {
        delivery_latitude: Number.isFinite(lat) ? lat : null,
        delivery_longitude: Number.isFinite(lng) ? lng : null,
        delivery_map_url: form.get("delivery_map_url") || "",
    };
}

function resetCheckoutLocationUi() {
    const status = document.querySelector("#checkoutLocationStatus");
    const preview = document.querySelector("#checkoutLocationPreview");
    const mapLink = document.querySelector("#checkoutLocationMapLink");
    if (status) status.textContent = "មិនទាន់កំណត់ទីតាំង";
    if (preview) preview.textContent = "ចុច icon map ដើម្បីកំណត់ទីតាំង user សម្រាប់អ្នកដឹក។";
    if (mapLink) {
        mapLink.href = "#";
        mapLink.hidden = true;
    }
}

function useCurrentCheckoutLocation() {
    const button = document.querySelector("#useCurrentLocationBtn");
    if (!navigator.geolocation) {
        toast("Browser នេះមិនគាំទ្រ GPS location ទេ");
        return;
    }

    const originalTitle = button?.getAttribute("aria-label") || "";
    if (button) {
        button.disabled = true;
        button.setAttribute("aria-label", "កំពុងយកទីតាំង");
    }

    navigator.geolocation.getCurrentPosition(
        (position) => {
            setCheckoutLocation(position.coords.latitude, position.coords.longitude);
            toast("បានកំណត់ទីតាំងដឹកជញ្ជូន");
            if (button) {
                button.disabled = false;
                button.setAttribute("aria-label", originalTitle);
            }
        },
        (error) => {
            toast(error.code === error.PERMISSION_DENIED ? "សូមអនុញ្ញាត Location ដើម្បីកំណត់ទីតាំង" : "មិនអាចយកទីតាំងបានទេ");
            if (button) {
                button.disabled = false;
                button.setAttribute("aria-label", originalTitle);
            }
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
}

function showCheckoutStep(step) {
    const nextStep = step === "info" ? "info" : "cart";
    if (nextStep === "info" && !state.cart.length) {
        toast("Add food to cart before checkout");
        return;
    }

    state.checkoutStep = nextStep;
    if (nextStep === "info") fillCheckoutFormFromUser();
    document.querySelectorAll("[data-checkout-step]").forEach((panel) => {
        panel.hidden = panel.dataset.checkoutStep !== nextStep;
    });
    document.querySelectorAll("[data-step-jump]").forEach((button) => {
        button.classList.toggle("active", button.dataset.stepJump === nextStep);
    });
    if (nextStep === "cart") hideBakongPayment();
    renderCheckoutSummary();
}

function dashboardRouteForRole(role) {
    const normalized = String(role || "").trim().toLowerCase().replace(/[\s_-]+/g, " ");
    return {
        admin: "/dashboard",
        restaurant: "/farm/dashboard",
        "restaurant owner": "/farm/dashboard",
        "farm manager": "/farm/dashboard",
        "farm owner": "/farm/dashboard",
        manager: "/farm/dashboard",
        customer: "",
        "delivery staff": "/delivery/orders",
        delivery: "/delivery/orders",
    }[normalized] || "";
}

function accountLabel() {
    const desktopNav = document.querySelector("#desktopAccountNav");
    if (desktopNav) {
        desktopNav.hidden = !state.user;
        const dashboard = desktopNav.querySelector("[data-account-dashboard]");
        if (dashboard) {
            const href = dashboardRouteForRole(state.user?.role_name);
            dashboard.hidden = !href;
            if (href) dashboard.href = href;
        }
    }
    const node = document.querySelector("#authActions") || document.querySelector("#userActions");
    if (!node) return;

    if (!state.user) {
        node.innerHTML = `<a href="/login" class="login-link">Login</a>`;
        removeCustomerNotificationBell();
        return;
    }

    const dashboardHref = dashboardRouteForRole(state.user.role_name);
    const dashboardLink = dashboardHref ? `<a href="${dashboardHref}"><i class="fas fa-store"></i> Dashboard</a>` : "";
    const initial = (state.user.name || "F").trim().charAt(0).toUpperCase() || "F";

    node.innerHTML = `
        <div class="account-menu user-menu relative">
            <button type="button" id="userMenuToggleBtn" class="account-trigger flex items-center gap-2 p-0 border-0 bg-transparent cursor-pointer focus:outline-none" aria-haspopup="true" aria-expanded="false" title="${escapeHtml(state.user.name)}">
                ${state.user.avatar_url 
                    ? `<img src="${escapeHtml(state.user.avatar_url)}" alt="Avatar" class="avatar user-avatar-circle w-8 h-8 rounded-full object-cover shadow-sm">` 
                    : `<span class="avatar user-avatar-circle w-8 h-8 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-xs shadow-sm">${initial}</span>`
                }
                <span class="account-user-name hidden md:inline text-xs font-semibold text-gray-700">${escapeHtml(state.user.name)}</span>
                <svg class="account-chevron hidden md:inline-block text-gray-400" xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="currentColor" viewBox="0 0 16 16">
                    <path fill-rule="evenodd" d="M1.646 4.646a.5.5 0 0 1 .708 0L8 10.293l5.646-5.647a.5.5 0 0 1 .708.708l-6 6a.5.5 0 0 1-.708 0l-6-6a.5.5 0 0 1 0-.708z"/>
                </svg>
            </button>
            <div id="userDropdownMenu" class="account-dropdown hidden absolute right-0 top-11 bg-white rounded-2xl shadow-xl border border-gray-100 p-2 w-48 z-50 flex flex-col gap-1 text-xs" role="menu">
                <a href="/my-account.html" class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-700 hover:bg-gray-50 hover:text-blue-600 font-medium transition"><i class="fas fa-user-circle text-gray-400 w-4"></i> My Account</a>
                <a href="/history.html" class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-700 hover:bg-gray-50 hover:text-blue-600 font-medium transition"><i class="fas fa-clock-rotate-left text-gray-400 w-4"></i> History</a>
                ${dashboardLink ? `<a href="${dashboardHref}" class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-700 hover:bg-gray-50 hover:text-blue-600 font-medium transition"><i class="fas fa-store text-gray-400 w-4"></i> Dashboard</a>` : ""}
                <div class="my-1 border-t border-gray-100"></div>
                <a href="#" id="logoutBtn" class="logout-btn flex items-center gap-2.5 px-3 py-2 rounded-xl text-red-600 hover:bg-red-50 font-medium transition"><i class="fas fa-right-from-bracket text-red-400 w-4"></i> Logout</a>
            </div>
        </div>
    `;

    document.querySelectorAll('#logoutBtn, #logoutBtnMobile, .logout-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            logout();
        });
    });
    bindAccountDropdown(node);
    ensureCustomerNotificationBell();
    loadCustomerNotifications({ silent: true });
}

function removeCustomerNotificationBell() {
    document.querySelector("#customerNotificationWidget")?.remove();
    window.clearInterval(state.notificationTimer);
    state.notificationTimer = null;
}

function ensureCustomerNotificationBell() {
    const header = document.querySelector(".header-right") || document.querySelector(".k24-header-actions");
    if (!header || document.querySelector("#customerNotificationWidget")) return;
    const widget = document.createElement("div");
    widget.id = "customerNotificationWidget";
    widget.className = "customer-notification-widget relative inline-flex items-center";
    widget.innerHTML = `
        <button id="customerNotificationBell" class="customer-notification-bell" type="button" aria-expanded="false" aria-label="Notifications" title="ការជូនដំណឹង">
            <svg class="store-action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0"/></svg>
            <span id="customerNotificationCount" class="customer-notification-count" hidden>0</span>
        </button>
        <div id="customerNotificationPanel" class="customer-notification-panel absolute right-0 top-12 z-50 w-72 max-w-[90vw] bg-white rounded-xl shadow-2xl border border-gray-100 p-3 max-h-80 overflow-y-auto" hidden style="display: none;">
            <div class="customer-notification-head flex items-center justify-between pb-2 mb-2 border-b border-gray-100">
                <strong class="text-sm font-bold text-gray-800">Notifications</strong>
                <button id="customerNotificationRefresh" type="button" aria-label="Refresh notifications" class="text-xs text-gray-500 hover:text-green-700">
                    <i class="fas fa-rotate-right" aria-hidden="true"></i>
                </button>
            </div>
            <div id="customerNotificationList" class="customer-notification-list">
                <div class="customer-notification-empty text-xs text-gray-400 text-center py-4">កំពុងទាញយក...</div>
            </div>
        </div>
    `;
    const userActions = document.querySelector("#userActions");
    header.insertBefore(widget, userActions || header.firstChild);
    document.querySelector("#customerNotificationBell")?.addEventListener("click", toggleCustomerNotificationPanel);
    document.querySelector("#customerNotificationRefresh")?.addEventListener("click", () => loadCustomerNotifications());
    document.addEventListener("click", (event) => {
        if (!widget.contains(event.target)) closeCustomerNotificationPanel();
    });
}

function notificationIcon(title) {
    const text = String(title || "").toLowerCase();
    if (text.includes("payment")) return "fa-credit-card";
    if (text.includes("delivery")) return "fa-motorcycle";
    if (text.includes("review") || text.includes("feedback")) return "fa-star";
    if (text.includes("cancel")) return "fa-circle-xmark";
    return "fa-receipt";
}

function renderCustomerNotifications() {
    const count = state.notifications.filter((item) => Number(item.is_read || 0) === 0).length;
    const badge = document.querySelector("#customerNotificationCount");
    const list = document.querySelector("#customerNotificationList");
    if (badge) {
        badge.textContent = count;
        badge.hidden = count === 0;
    }
    if (!list) return;
    if (!state.notifications.length) {
        list.innerHTML = `<div class="customer-notification-empty">មិនទាន់មានការជូនដំណឹងទេ។</div>`;
        return;
    }
    list.innerHTML = state.notifications.slice(0, 12).map((item) => {
        const orderId = item.order_id || "";
        const href = orderId ? `/payment-success.html?order_id=${encodeURIComponent(orderId)}` : "/history.html";
        const unread = Number(item.is_read || 0) === 0;
        return `
            <a class="customer-notification-item ${unread ? "unread" : ""}" href="${href}">
                <span class="customer-notification-icon"><i class="fas ${notificationIcon(item.title)}" aria-hidden="true"></i></span>
                <span>
                    <strong>${escapeHtml(item.title || "Notification")}</strong>
                    <small>${escapeHtml(item.message || "")}</small>
                    <em>${escapeHtml(item.order_code || item.created_at || "")}</em>
                </span>
            </a>
        `;
    }).join("");
}

async function loadCustomerNotifications(options = {}) {
    const userId = currentUserId();
    if (!userId) return;
    try {
        const data = await api(`/notifications?user_id=${encodeURIComponent(userId)}`);
        state.notifications = data.notifications || [];
        renderCustomerNotifications();
    } catch (error) {
        if (!options.silent) toast(error.message);
    }
}

async function markCustomerNotificationsRead() {
    const userId = currentUserId();
    if (!userId) return;
    state.notifications = state.notifications.map((item) => ({ ...item, is_read: 1 }));
    renderCustomerNotifications();
    try {
        await api(`/notifications/read-all?user_id=${encodeURIComponent(userId)}`, { method: "PATCH" });
    } catch (error) {
        console.warn("Could not mark notifications read", error);
    }
}

async function toggleCustomerNotificationPanel() {
    const panel = document.querySelector("#customerNotificationPanel");
    const button = document.querySelector("#customerNotificationBell");
    if (!panel || !button) return;
    const isClosed = panel.hidden || panel.style.display === "none" || !panel.classList.contains("is-open");
    if (isClosed) {
        closeAccountDropdowns();
        panel.hidden = false;
        panel.style.display = "block";
        panel.classList.add("is-open");
        button.setAttribute("aria-expanded", "true");
        await loadCustomerNotifications({ silent: true });
        await markCustomerNotificationsRead();
    } else {
        panel.hidden = true;
        panel.style.display = "none";
        panel.classList.remove("is-open");
        button.setAttribute("aria-expanded", "false");
    }
}

function closeCustomerNotificationPanel() {
    const panel = document.querySelector("#customerNotificationPanel");
    const button = document.querySelector("#customerNotificationBell");
    if (!panel) return;
    panel.hidden = true;
    panel.style.display = "none";
    panel.classList.remove("is-open");
    button?.setAttribute("aria-expanded", "false");
}

function startCustomerNotificationPolling() {
    window.clearInterval(state.notificationTimer);
    if (!currentUserId()) return;
    state.notificationTimer = window.setInterval(() => {
        loadCustomerNotifications({ silent: true });
    }, 10000);
}

function closeAccountDropdowns() {
    document.querySelectorAll(".account-menu, .user-menu").forEach((menu) => {
        menu.classList.remove("open");
        menu.querySelector(".account-trigger")?.setAttribute("aria-expanded", "false");
        const dropdown = menu.querySelector(".account-dropdown");
        if (dropdown) dropdown.classList.add("hidden");
    });
}

function bindAccountDropdown(root = document) {
    const menu = root.querySelector(".account-menu") || root.querySelector(".user-menu");
    const trigger = root.querySelector(".account-trigger");
    const dropdown = root.querySelector(".account-dropdown");
    if (!menu || !trigger) return;

    trigger.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        const isOpen = menu.classList.contains("open") || (dropdown && !dropdown.classList.contains("hidden"));
        const shouldOpen = !isOpen;
        closeCustomerNotificationPanel();
        closeAccountDropdowns();
        menu.classList.toggle("open", shouldOpen);
        if (dropdown) dropdown.classList.toggle("hidden", !shouldOpen);
        trigger.setAttribute("aria-expanded", String(shouldOpen));
    });

    menu.querySelectorAll(".account-dropdown a").forEach((link) => {
        link.addEventListener("click", () => {
            menu.classList.remove("open");
            if (dropdown) dropdown.classList.add("hidden");
            trigger.setAttribute("aria-expanded", "false");
        });
    });

    if (document.body.dataset.accountDropdownBound === "true") return;
    document.body.dataset.accountDropdownBound = "true";
    document.addEventListener("click", (event) => {
        if (!event.target.closest(".account-menu") && !event.target.closest(".user-menu")) closeAccountDropdowns();
    });
    document.addEventListener("keydown", (event) => {
        if (event.key !== "Escape") return;
        const opener = document.querySelector('.account-trigger[aria-expanded="true"], #customerNotificationBell[aria-expanded="true"]');
        closeAccountDropdowns();
        closeCustomerNotificationPanel();
        opener?.focus();
    });
}

function logout() {
    state.user = null;
    localStorage.removeItem("of_user");
    localStorage.removeItem("of_access_token");
    toast("You have been logged out.");
    window.location.href = "/";
}

function fallbackImage(name) {
    const encoded = encodeURIComponent(name || "Food");
    return `https://placehold.co/600x450/e7efe8/1d252c?text=${encoded}`;
}

function bannerImageSrc(banner) {
    return banner.image || banner.image_url || fallbackImage(banner.title || "Promotion");
}

function bannerHref(banner) {
    return banner.target_url || banner.link_url || (banner.food_id ? `/food-detail.html?id=${encodeURIComponent(banner.food_id)}` : "#");
}

function bannerButtonText(banner) {
    return banner.button_text || "កម្ម៉ង់ឥឡូវនេះ";
}

function setHomeBannerSlide(index) {
    const banners = state.banners || [];
    const total = banners.length;
    const slider = document.querySelector("#homeBannerSlider");
    const track = slider?.querySelector(".home-banner-track");
    if (!slider || !track || !total) return;
    state.bannerIndex = ((index % total) + total) % total;
    track.style.transform = `translateX(-${state.bannerIndex * 100}%)`;
    slider.querySelectorAll("[data-banner-dot]").forEach((dot) => {
        dot.classList.toggle("active", Number(dot.dataset.bannerDot) === state.bannerIndex);
    });
}

function startHomeBannerTimer() {
    window.clearInterval(homeBannerTimer);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    if ((state.banners || []).length <= 1) return;
    homeBannerTimer = window.setInterval(() => setHomeBannerSlide(state.bannerIndex + 1), 5000);
}

function renderHomeBanners() {
    const slider = document.querySelector("#homeBannerSlider");
    if (!slider) return;
    const banners = (state.banners || []).filter((banner) => banner.image || banner.image_url);
    window.clearInterval(homeBannerTimer);
    state.bannerIndex = 0;
    if (!banners.length) {
        slider.hidden = true;
        slider.innerHTML = "";
        return;
    }
    state.banners = banners;
    slider.hidden = false;
    slider.innerHTML = `
        <div class="home-banner-viewport">
            <div class="home-banner-track">
                ${banners.map((banner) => {
                    const action = banner.category_action || (banner.title?.includes('អាហារ') ? 'food_drinks' : (banner.title?.includes('កសិករ') || (banner.title?.includes('K&C Store') || banner.title?.includes('Stor K&C')) ? 'guides' : ''));
                    return `
                    <a class="home-banner-slide" href="${escapeHtml(bannerHref(banner))}" data-action="${escapeHtml(action)}">
                        <img src="${escapeHtml(bannerImageSrc(banner))}" alt="${escapeHtml(banner.title || "Promotion")}">
                        <span class="home-banner-shade" aria-hidden="true"></span>
                        <span class="home-banner-copy">
                            <small><i class="fas fa-sparkles" aria-hidden="true"></i> K&C Store Special</small>
                            <strong>${escapeHtml(banner.title || "Special offer")}</strong>
                            ${banner.subtitle ? `<em>${escapeHtml(banner.subtitle)}</em>` : ""}
                            <span class="home-banner-cta"><i class="fas fa-arrow-right" aria-hidden="true"></i> ${escapeHtml(bannerButtonText(banner))}</span>
                        </span>
                    </a>
                `;}).join("")}
            </div>
        </div>
        ${banners.length > 1 ? `
            <button class="home-banner-btn prev" type="button" data-banner-step="-1" aria-label="Previous promotion"><i class="fas fa-chevron-left"></i></button>
            <button class="home-banner-btn next" type="button" data-banner-step="1" aria-label="Next promotion"><i class="fas fa-chevron-right"></i></button>
            <div class="home-banner-dots">
                ${banners.map((banner, index) => `
                    <button class="${index === 0 ? "active" : ""}" type="button" data-banner-dot="${index}" aria-label="Show promotion ${index + 1}"></button>
                `).join("")}
            </div>
        ` : ""}
    `;
    slider.querySelectorAll(".home-banner-slide img").forEach((img) => {
        img.addEventListener("error", () => { img.src = "/static/images/home-banner-food.jpg"; }, { once: true });
    });
    setHomeBannerSlide(0);
    startHomeBannerTimer();
}

const UNIFIED_FILTER_PILLS = [
    { id: "all", label: "ទាំងអស់", icon: "fa-border-all", emoji: "" },
    { id: "food_drinks", label: "ម្ហូប & ភេសជ្ជៈ", icon: "fa-utensils", emoji: "🍽️" },
    { id: "agri_fert_pest", label: "ជី & ថ្នាំកសិកម្ម", icon: "fa-seedling", emoji: "🌱" },
    { id: "agri_seed", label: "គ្រាប់ពូជដំណាំ", icon: "fa-wheat-awn", emoji: "🌾" },
    { id: "agri_live", label: "ពូជសត្វចិញ្ចឹម", icon: "fa-paw", emoji: "🐥" },
    { id: "agri_plants", label: "កូនឈើ និងផ្កា", icon: "fa-seedling", emoji: "🌱" },
    { id: "agri_supplies", label: "ឧបករណ៍កសិកម្ម", icon: "fa-tools", emoji: "🛠️" },
    { id: "guides", label: "មេរៀន & ការថែទាំ", icon: "fa-book-open", emoji: "📚" },
];

function fetchMenuData() {
    const currentUserId = state.user?.id || state.user?._id || state.user?.user_id || "";
    const foodEndpoint = currentUserId ? `/foods?user_id=${encodeURIComponent(currentUserId)}` : "/foods";
    return Promise.allSettled([
        api("/categories"),
        api(foodEndpoint),
        api("/banners/public"),
        api("/guides"),
    ]);
}

async function loadMenu(prefetchedData = null) {
    const [categories, foods, banners, guidesRes] = await (prefetchedData || fetchMenuData());
    state.catalogError = categories.status === "rejected" || foods.status === "rejected";
    state.categories = categories.value?.categories || [];
    state.foods = foods.value?.foods || [];
    state.catalogLoaded = true;
    productSearchSuggestions?.refresh();
    state.banners = banners.value?.banners || [];
    const lessonMap = new Map((window.storeGuideLessons || []).map(lesson => [lesson.id, lesson]));
    for (const lesson of guidesRes.value?.guides || []) {
        const id = String(lesson.id || lesson._id || "");
        if (id) lessonMap.set(id, { ...lessonMap.get(id), ...lesson });
    }
    for (const id of guidesRes.value?.archived_ids || []) lessonMap.delete(String(id));
    state.guides = Array.from(lessonMap.values());
    if (state.catalogError) console.error("Store catalog unavailable", categories.reason || foods.reason);

    if (!state.banners || state.banners.length === 0) {
        state.banners = [
            {
                image: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=1200&auto=format&fit=crop&q=80",
                image_url: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=1200&auto=format&fit=crop&q=80",
                title: "ប្រូម៉ូសិនអាហារឆ្ងាញ់ៗ ដឹកជូនដល់កន្លែង",
                subtitle: "កម្ម៉ង់ម្ហូប និងភេសជ្ជៈស្រស់ៗ ក្តៅៗ ដឹកជញ្ជូនរហ័សទាន់ចិត្ត",
                button_text: "កម្ម៉ង់ឥឡូវនេះ",
                button_link: "/#menu",
                category_action: "food_drinks"
            },
            {
                image: "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=1200&auto=format&fit=crop&q=80",
                image_url: "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=1200&auto=format&fit=crop&q=80",
                title: "K&C Store - ដៃគូកសិករខ្មែរ (ពូជ & ជីគុណភាពខ្ពស់)",
                subtitle: "ផ្គត់ផ្គង់ជី ថ្នាំ ពូជដំណាំ និងពូជសត្វស្តង់ដារ រួមជាមួយមេរៀនកសិកម្ម",
                button_text: "មើលបច្ចេកទេស",
                button_link: "/guides.html",
                category_action: "guides"
            }
        ];
    }
    renderHomeBanners();
    renderCategoryFilters();
    renderFoods();
    renderFavorites();
    saveFavorites();
}

function renderCategoryFilters() {
    const activeCat = state.selectedCategory || "all";

    // 1. Top inline pill buttons
    const node = document.querySelector(".category-list");
    if (node) {
        node.innerHTML = UNIFIED_FILTER_PILLS.map((pill) => `
            <button type="button" class="category-btn unified-pill ${activeCat === pill.id ? "active" : ""}"
                data-category="${pill.id}">
                ${pill.emoji ? `<span class="pill-emoji">${pill.emoji}</span>` : `<i class="fas ${pill.icon}"></i>`}
                <span>${escapeHtml(pill.label)}</span>
            </button>
        `).join("");
    }

    // 2. Left sidebar category nav
    const sidebarNav = document.getElementById("sidebarCategoryNav");
    if (sidebarNav) {
        sidebarNav.innerHTML = UNIFIED_FILTER_PILLS.map((pill) => `
            <button type="button" class="sidebar-cat-btn ${activeCat === pill.id ? "active" : ""}"
                data-category="${pill.id}">
                <span class="cat-bullet"></span>
                ${pill.emoji ? `<span class="cat-emoji">${pill.emoji}</span>` : `<i class="fas ${pill.icon}"></i>`}
                <span>${escapeHtml(pill.label)}</span>
            </button>
        `).join("");
    }

    // 3. Khmer24 Category Grid items
    document.querySelectorAll(".k24-cat-item[data-category]").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.category === activeCat);
    });
}

function productGridColumns() {
    const width = window.innerWidth || 1440;
    if (width <= 768) return 2; // Always 2 columns on mobile
    if (width <= 1024) return 3;
    return 4;
}

function productsPerPage() {
    return Math.max(8, productGridColumns() * 4);
}

// Use actual catalog categories, never words inside the product title.
const STORE_CATEGORY_GROUPS = {
    cat1: "food_drinks", cat2: "food_drinks", cat3: "food_drinks", cat4: "food_drinks",
    cat_live: "agri_live", cat_aqua: "agri_live",
    cat_fert: "agri_fert_pest", cat_pest: "agri_fert_pest",
    cat_seed: "agri_seed",
    cat_plants: "agri_plants", "86286f221f9143eaae386a8038d5e6d6": "agri_plants",
    cat_supplies: "agri_supplies", "5dd4673bc37b442e896650830963f88c": "agri_supplies",
};

function matchesUnifiedCategory(food, categoryKey) {
    if (!categoryKey || categoryKey === "all") return true;
    const catId = String(food.category_id || "").trim().toLowerCase();
    const group = STORE_CATEGORY_GROUPS[catId];
    if (categoryKey === "agri_agriculture") {
        return ["agri_plants", "agri_live", "agri_supplies"].includes(group);
    }
    return group === categoryKey || catId === categoryKey;
}

function pageNumbers(current, total) {
    if (total <= 6) return Array.from({ length: total }, (_, index) => index + 1);
    if (current <= 3) return [1, 2, 3, 4, "...", total];
    if (current >= total - 2) return [1, "...", total - 3, total - 2, total - 1, total];
    return [1, "...", current - 1, current, current + 1, "...", total];
}

function renderPagination(selector, current, total) {
    const node = document.querySelector(selector);
    if (!node) return;
    if (total <= 1) {
        node.innerHTML = "";
        return;
    }
    node.innerHTML = pageNumbers(current, total).map((page) => {
        if (page === "...") return `<span class="page-dots">...</span>`;
        return `<button class="page-btn ${page === current ? "active" : ""}" type="button" data-page="${page}">${page}</button>`;
    }).join("");
}

function paginateItems(items, pageName, paginationSelector) {
    const perPage = productsPerPage();
    const totalPages = Math.max(1, Math.ceil(items.length / perPage));
    state[pageName] = Math.min(Math.max(1, state[pageName]), totalPages);
    const start = (state[pageName] - 1) * perPage;
    renderPagination(paginationSelector, state[pageName], totalPages);
    return items.slice(start, start + perPage);
}

function renderFoods() {
    const needle = state.search.toLowerCase().trim();
    const grid = document.querySelector("#foodGrid");
    if (!grid) return;

    // An empty array before the first API response is not an empty catalog.
    if (!state.catalogLoaded) {
        grid.innerHTML = `<div class="empty" role="status" aria-live="polite" style="grid-column: 1/-1; padding: 24px;"><i class="fas fa-spinner fa-spin" aria-hidden="true"></i><p>កំពុងទាញយកទំនិញ សូមរង់ចាំបន្តិច... / Loading products...</p></div>`;
        renderPagination("#foodPagination", 1, 1);
        return;
    }

    if (state.catalogError && state.selectedCategory !== "guides") {
        grid.innerHTML = `<div class="empty" style="grid-column: 1/-1; padding: 24px;"><i class="fas fa-circle-exclamation" aria-hidden="true"></i><p>មិនអាចទាញយកទិន្នន័យផលិតផលបានទេ។ សូមពិនិត្យ Server ឬ Database។</p><button type="button" class="ghost-btn" id="retryCatalogBtn">ព្យាយាមម្ដងទៀត</button></div>`;
        grid.querySelector("#retryCatalogBtn")?.addEventListener("click", () => loadMenu().catch((error) => toast(error.message)));
        renderPagination("#foodPagination", 1, 1);
        return;
    }

    // Handle "មេរៀន & ការថែទាំ"
    if (state.selectedCategory === "guides") {
        const guides = (state.guides || []).filter((guide) => {
            const haystack = `${guide.title} ${guide.summary || ""} ${guide.content || ""} ${(guide.tags || []).join(" ")}`.toLowerCase();
            return !needle || haystack.includes(needle);
        });

        if (!guides.length) {
            grid.innerHTML = `<div class="empty" style="grid-column: 1/-1;"><i class="fas fa-book-open" style="font-size:2rem;opacity:0.4;margin-bottom:8px;"></i><p>មិនមានមេរៀនត្រូវនឹងការស្វែងរកនេះទេ។</p></div>`;
            renderPagination("#foodPagination", 1, 1);
            return;
        }

        const pageGuides = paginateItems(guides, "foodPage", "#foodPagination");
        grid.innerHTML = pageGuides.map((guide) => guideCardTemplate(guide)).join("");
        return;
    }

    const foods = state.foods.filter((food) => {
        const matchesCategory = matchesUnifiedCategory(food, state.selectedCategory);
        const matchesSpeed = state.selectedSpeed === "all" || deliverySpeedKey(food) === state.selectedSpeed;
        const foodLoc = String(food.location || "ភ្នំពេញ");
        const matchesLocation = !state.selectedLocation || state.selectedLocation === "all" ||
            foodLoc.toLowerCase().includes(state.selectedLocation.toLowerCase());
        const haystack = `${food.name} ${window.KCStoreLanguage?.productName(food.name,"en") || ""} ${window.KCStoreLanguage?.productName(food.name,"km") || ""} ${food.description || ""} ${food.category_name || ""} ${foodLoc}`.toLowerCase();
        return matchesCategory && matchesSpeed && matchesLocation && offerMatches(food) && haystack.includes(needle);
    });

    if (!foods.length) {
        grid.innerHTML = `<div class="empty" style="grid-column: 1/-1;">មិនមានផលិតផលត្រូវនឹង filter នេះទេ។</div>`;
        renderPagination("#foodPagination", 1, 1);
        return;
    }

    const pageFoods = paginateItems(foods, "foodPage", "#foodPagination");
    grid.innerHTML = pageFoods.map((food) => foodCardTemplate(food)).join("");
}

function renderFavorites() {
    const grid = document.querySelector("#favoriteGrid");
    if (!grid) return;
    const favoriteFoods = state.foods.filter((food) => {
        const matchesFavorite = state.favorites.includes(String(food.id));
        const matchesSpeed = state.selectedSpeed === "all" || deliverySpeedKey(food) === state.selectedSpeed;
        return matchesFavorite && matchesSpeed;
    });
    if (!favoriteFoods.length) {
        grid.innerHTML = `<div class="empty" style="grid-column: 1/-1;">No favorites yet. Save food from the menu to find it here quickly.</div>`;
        renderPagination("#favoritePagination", 1, 1);
        return;
    }
    const pageFoods = paginateItems(favoriteFoods, "favoritePage", "#favoritePagination");
    grid.innerHTML = pageFoods.map((food) => foodCardTemplate(food)).join("");
}

function isFavorite(foodId) {
    return state.favorites.includes(String(foodId));
}

function originalPrice(food) {
    const price = Number(food.price || 0);
    const original = Number(food.original_price || 0);
    return original > price ? original : price;
}

function discountPercent(food) {
    const discount = Number(food.discount_percent || 0);
    if (discount > 0) return Math.round(discount);
    const price = Number(food.price || 0);
    const original = Number(food.original_price || 0);
    return original > price ? Math.round((1 - price / original) * 100) : 0;
}

function offerMatches(food) {
    const discount = discountPercent(food);
    if (state.selectedOffer === "promo") return discount > 0 && discount <= 50;
    if (state.selectedOffer === "special") return discount >= 50 && discount <= 100;
    return true;
}

function renderOfferFilterState() {
    document.querySelectorAll(".offer-nav-btn[data-offer]").forEach((button) => {
        button.classList.toggle("active", button.dataset.offer === state.selectedOffer);
    });
}

function reviewCountLabel(value) {
    const rawValue = value === null || value === undefined || value === "" ? 2000 : value;
    const count = Number(rawValue);
    return count >= 1000 ? `(${Math.round(count)}+)` : `(${Math.round(count)})`;
}

function ratingLabel(value) {
    const rawValue = value === null || value === undefined || value === "" ? 5 : value;
    return Number(rawValue).toFixed(1);
}

function deliverySpeedKey(food) {
    const timeText = String(food.delivery_time || "15-30 min");
    const minutes = (timeText.match(/\d+/g) || []).map(Number);
    const maxMinutes = minutes.length ? Math.max(...minutes) : 20;
    if (maxMinutes <= 20) return "fast";
    if (maxMinutes <= 25) return "normal";
    return "slow";
}

function deliverySpeedLabel(food) {
    return {
        fast: "លឿន",
        normal: "ធម្មតា",
        slow: "យូរបន្តិច",
    }[deliverySpeedKey(food)] || "ធម្មតា";
}

function renderSpeedFilterState() {
    document.querySelectorAll(".speed-btn[data-speed]").forEach((button) => {
        button.classList.toggle("active", button.dataset.speed === state.selectedSpeed);
    });
}

function guideCardTemplate(guide) {
    const isCrop = guide.category_type === "ដំណាំ";
    const tag = guide.category_type || "ទូទៅ";
    const image = window.storeGuideCover?.(guide) || guide.image || "/static/images/catalog/placeholder.svg";
    return `
        <article class="product-card guide-content-card bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100 flex flex-col justify-between hover:shadow-md transition cursor-pointer relative group"
            data-guide="${escapeHtml(guide.id || guide._id)}" tabindex="0" role="link"
            aria-label="អានមេរៀន ${escapeHtml(guide.title)}">
            <div class="relative w-full aspect-square overflow-hidden bg-gray-50">
                <img src="${escapeHtml(image)}" alt="${escapeHtml(guide.title)}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" onerror="this.onerror=null;this.src='/static/images/catalog/placeholder.svg'">
                <span class="absolute bottom-2 left-2 bg-orange-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-sm">
                    ${isCrop ? "🌾" : "🐥"} ${escapeHtml(tag)}
                </span>
            </div>
            <div class="p-2.5 flex flex-col gap-1 flex-1 justify-between">
                <div>
                    <h3 class="font-bold text-gray-900 text-xs sm:text-sm line-clamp-1 m-0" title="${escapeHtml(guide.title)}">${escapeHtml(guide.title)}</h3>
                    <div class="flex items-center gap-2 text-[11px] text-gray-500 mt-0.5">
                        <span>⭐ <span class="font-semibold text-gray-800">5.0</span></span>
                        <span class="text-gray-300">•</span>
                        <span>📚 <span>មេរៀន</span></span>
                    </div>
                </div>
                <div class="flex items-center justify-between mt-1 pt-1 border-t border-gray-50">
                    <span class="text-green-600 font-bold text-xs sm:text-sm">ឥតគិតថ្លៃ</span>
                    <button class="read-guide-btn w-10 h-10 rounded-full bg-green-600 hover:bg-green-700 text-white flex items-center justify-center text-xs shadow-sm transition" type="button" data-read-guide="${escapeHtml(guide.id || guide._id)}" title="អានមេរៀន">
                        <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 10h12m-5-5 5 5-5 5"/></svg>
                    </button>
                </div>
            </div>
        </article>
    `;
}

function formatKhmerRelativeTime(dateString) {
    if (!dateString) return "ទើបតែបញ្ចូល";
    try {
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return "ទើបតែបញ្ចូល";
        const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
        if (diffSeconds < 60) return "ទើបតែបញ្ចូល";
        const diffMinutes = Math.floor(diffSeconds / 60);
        if (diffMinutes < 60) return `${diffMinutes} នាទីមុន`;
        const diffHours = Math.floor(diffMinutes / 60);
        if (diffHours < 24) return `${diffHours} ម៉ោងមុន`;
        const diffDays = Math.floor(diffHours / 24);
        if (diffDays === 1) return "ម្សិលមិញ";
        if (diffDays < 30) return `${diffDays} ថ្ងៃមុន`;
        const diffMonths = Math.floor(diffDays / 30);
        return `${diffMonths} ខែមុន`;
    } catch {
        return "ទើបតែបញ្ចូល";
    }
}

function foodCardTemplate(food) {
    const favorite = isFavorite(food.id);
    const discount = discountPercent(food);
    const hasDiscount = discount > 0 && originalPrice(food) > Number(food.price || 0);
    const rating = ratingLabel(food.rating);
    const image = window.storeCatalogImages.source(food);
    const fallback = window.storeCatalogImages.empty;
    const inStock = Number(food.stock || 0) > 0;
    const sample = String(food.id || "").startsWith("demo_agri_");
    const repeatCount = Number(food.repeat_order_count || 0);
    const location = food.location || "ភ្នំពេញ";
    const isAgri = String(STORE_CATEGORY_GROUPS[String(food.category_id || "").toLowerCase()] || "").startsWith("agri_");
    const catEmoji = isAgri ? "🌾" : "🍽️";
    const catName = escapeHtml(food.category_name || (isAgri ? "កសិកម្ម" : "ម្ហូប"));

    let promoTagHtml = "";
    if (hasDiscount) {
        promoTagHtml = `<span class="absolute bottom-2 left-2 bg-orange-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-sm">-${discount}% off</span>`;
    } else if (repeatCount > 1 || Number(food.rating || 0) >= 4.8) {
        promoTagHtml = `<span class="absolute bottom-2 left-2 bg-orange-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-sm">ពិសេស</span>`;
    }

    return `
        <article class="product-card bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100 flex flex-col justify-between hover:shadow-md transition cursor-pointer relative group ${favorite ? "favorite-food" : ""} ${!inStock ? "out-of-stock" : ""}"
            data-detail="${escapeHtml(food.id)}" tabindex="0" role="link"
            aria-label="មើលព័ត៌មានលម្អិត ${escapeHtml(food.name)}">
            <div class="relative w-full aspect-square overflow-hidden bg-gray-50">
                <img src="${escapeHtml(image)}" alt="${escapeHtml(food.name)}" loading="lazy"
                    class="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    onerror="this.onerror=null;this.src='${escapeHtml(fallback)}'">
                ${promoTagHtml}
                ${sample ? `<span class="catalog-reference-badge">រូបយោង</span>` : ""}
                <button class="k24-card-fav-btn absolute top-2 right-2 w-7 h-7 rounded-full bg-white/80 backdrop-blur-sm flex items-center justify-center text-gray-400 hover:text-red-500 shadow-sm transition ${favorite ? "text-red-500 active" : ""}"
                    type="button"
                    title="${favorite ? "លុបចេញពីចូលចិត្ត" : "បន្ថែមចូលចិត្ត"}"
                    data-favorite="${escapeHtml(food.id)}">
                    <i class="fas fa-heart text-xs"></i>
                </button>
            </div>
            <div class="p-2.5 flex flex-col gap-1 flex-1 justify-between">
                <div>
                    <h3 class="font-bold text-gray-900 text-xs sm:text-sm line-clamp-1 m-0" title="${escapeHtml(food.name)}">${escapeHtml(food.name)}</h3>
                    ${food.unit_type ? `<p class="stock-line text-xs text-gray-600">ស្តុក៖ ${Math.max(0, Number(food.stock) || 0)} ${escapeHtml(food.unit_type)}</p>` : ""}
                    <div class="flex items-center gap-2 text-[11px] text-gray-500 mt-0.5">
                        <span class="flex items-center gap-0.5">⭐ <span class="font-semibold text-gray-800">${rating}</span></span>
                        <span class="text-gray-300">•</span>
                        <span class="flex items-center gap-1 truncate">${catEmoji} <span>${catName}</span></span>
                    </div>
                </div>
                <div class="flex items-center justify-between mt-1 pt-1 border-t border-gray-50">
                    <div class="flex items-baseline gap-1">
                        <span class="text-blue-600 font-bold text-xs sm:text-sm">${money(food.price)}</span>
                        ${hasDiscount ? `<span class="text-[10px] text-gray-400 line-through">${money(originalPrice(food))}</span>` : ""}
                    </div>
                    <button class="add-to-cart-btn store-card-add shadow-sm transition"
                        type="button" data-add="${escapeHtml(food.id)}"
                        title="${inStock ? 'ដាក់កន្ត្រក' : 'អស់ស្តុក'}"
                        aria-label="${inStock ? 'បន្ថែមទៅកន្ត្រក ' + escapeHtml(food.name) : 'អស់ស្តុក ' + escapeHtml(food.name)}"
                        ${!inStock ? 'disabled style="opacity:0.4;cursor:not-allowed;"' : ''}>
                        <span class="store-card-add-symbol" aria-hidden="true">+</span>
                    </button>
                </div>
            </div>
        </article>
    `;
}

function openPostAdModal() {
    const modal = document.querySelector("#postAdModal");
    if (modal) {
        modal.classList.add("active");
        document.body.style.overflow = "hidden";
    }
}

function closePostAdModal() {
    const modal = document.querySelector("#postAdModal");
    if (modal) {
        modal.classList.remove("active");
        document.body.style.overflow = "";
    }
}

async function handleQuickPostAd(event) {
    event.preventDefault();
    const name = document.querySelector("#postTitle")?.value.trim();
    const category_id = document.querySelector("#postCategory")?.value;
    const location = document.querySelector("#postLocation")?.value || "ភ្នំពេញ";
    const price = Number(document.querySelector("#postPrice")?.value || 0);
    const unit_type = document.querySelector("#postUnit")?.value.trim() || "មុខ";
    const contact = document.querySelector("#postContact")?.value.trim();
    const image = document.querySelector("#postImage")?.value.trim() || "https://images.unsplash.com/photo-1542838132-92c53300491e?w=800";
    const description = (document.querySelector("#postDesc")?.value.trim() || "") + (contact ? ` (ទំនាក់ទំនង៖ ${contact})` : "");

    const token = localStorage.getItem("of_access_token");
    if (token) {
        try {
            const resp = await fetch("/api/foods", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify({
                    name,
                    category_id,
                    price,
                    location,
                    unit_type,
                    image,
                    description,
                    stock: 50,
                    status: "Active"
                })
            });
            if (resp.ok) {
                const data = await resp.json();
                toast("ទំនិញរបស់អ្នកត្រូវបានផ្សាយលក់ដោយជោគជ័យ!");
                closePostAdModal();
                event.target.reset();
                if (data.food) {
                    state.foods.unshift(data.food);
                    renderFoods();
                }
                return;
            }
        } catch (err) {
            console.error("Post ad API error", err);
        }
    }

    const newAd = {
        id: "ad_" + Date.now(),
        name,
        category_id,
        category_name: "ទំនិញដាក់លក់",
        price,
        location,
        unit_type,
        image,
        description,
        stock: 10,
        rating: 5,
        review_count: 1,
        created_at: new Date().toISOString()
    };
    state.foods.unshift(newAd);
    toast("ទំនិញរបស់អ្នកត្រូវបានផ្សាយលក់ដោយជោគជ័យ!");
    closePostAdModal();
    event.target.reset();
    renderFoods();
    document.querySelector("#foodGrid")?.scrollIntoView({ behavior: "smooth" });
}

function openGuideDetailModal(guideId) {
    const guide = (state.guides || []).find((g) => String(g.id || g._id) === String(guideId));
    if (!guide) {
        window.location.href = "/guides.html";
        return;
    }
    if (window.storeGuideLessons?.some(lesson => lesson.id === String(guideId)) || /^guide_(crop|live)_/.test(String(guideId))) {
        window.location.href = "/guides.html?lesson=" + encodeURIComponent(guideId);
        return;
    }
    const modal = document.querySelector("#guideReadingModal");
    if (!modal) {
        window.location.href = `/guides.html`;
        return;
    }

    const imgEl = document.querySelector("#modalGuideImage");
    if (imgEl) imgEl.src = guide.image || "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=800";
    const titleEl = document.querySelector("#modalGuideTitle");
    if (titleEl) titleEl.textContent = guide.title;
    const authorEl = document.querySelector("#modalGuideAuthor");
    if (authorEl) authorEl.textContent = guide.author_name || "អ្នកជំនាញកសិកម្ម";
    const dateEl = document.querySelector("#modalGuideDate");
    if (dateEl) dateEl.textContent = (guide.created_at || "").slice(0, 10);

    const catBadge = document.querySelector("#modalGuideCategory");
    if (catBadge) {
        const isCrop = guide.category_type === "ដំណាំ";
        catBadge.textContent = `${isCrop ? "🌾" : "🐥"} ${guide.category_type || "ទូទៅ"}`;
        catBadge.style.background = isCrop ? "#dcfce7" : "#fef3c7";
        catBadge.style.color = isCrop ? "#15803d" : "#b45309";
    }

    const guidelinesBox = document.querySelector("#modalGuidelinesContainer");
    const guidelinesList = document.querySelector("#modalGuidelinesList");
    if (guidelinesBox && guidelinesList) {
        if (guide.care_guidelines && guide.care_guidelines.length > 0) {
            guidelinesBox.style.display = "block";
            guidelinesList.innerHTML = guide.care_guidelines.map((item) => `<li><i class="fas fa-circle-check" style="color:#15803d;margin-top:3px;"></i> <span>${escapeHtml(item)}</span></li>`).join("");
        } else {
            guidelinesBox.style.display = "none";
        }
    }

    const contentEl = document.querySelector("#modalGuideContent");
    if (contentEl) contentEl.textContent = guide.content || "";
    modal.classList.add("active");
    document.body.style.overflow = "hidden";
}

function closeGuideDetailModal() {
    if (window.storeGuideLessons?.some(lesson => lesson.id === String(guideId)) || /^guide_(crop|live)_/.test(String(guideId))) {
        window.location.href = "/guides.html?lesson=" + encodeURIComponent(guideId);
        return;
    }
    const modal = document.querySelector("#guideReadingModal");
    if (modal) modal.classList.remove("active");
    document.body.style.overflow = "";
}

function openFoodDetail(foodId) {
    if (!foodId) return;
    window.location.href = `/food-detail.html?id=${encodeURIComponent(foodId)}`;
}

function buildOrderPayload(items, paymentMethod = "Cash") {
    return {
        user_id: state.user?.id,
        email: state.user?.email || "",
        customer_name: state.user?.name || "Guest",
        phone: state.user?.phone || "",
        address: state.user?.address || "",
        order_type: "Delivery",
        payment_method: paymentMethod,
        coupon_code: "",
        clear_cart: false,
        items: orderPayloadItems(items),
    };
}

async function createQuickOrder(items, options = {}) {
    if (!items.length) {
        toast("Add food to cart before checkout");
        return null;
    }

    const payload = buildOrderPayload(items, options.paymentMethod || "Cash");
    payload.clear_cart = Boolean(options.clearCart);

    try {
        const data = await api("/orders", { method: "POST", body: JSON.stringify(payload) });
        if (payload.clear_cart) {
            state.cart = [];
            saveCart();
            renderCart();
        }
        await loadMenu();
        await loadWallet();
        await loadOrders();
        openPaymentSuccess(data.order);
        toast(options.successMessage || `Order ${data.order.order_code} created`);
        return data;
    } catch (error) {
        toast(error.message);
        return null;
    }
}

function quickPayTotal() {
    return state.quickPay.items.reduce((sum, item) => {
        const food = state.foods.find((f) => String(f.id) === String(item.food_id));
        const price = Number(item.price || food?.price || 0);
        return sum + item.qty * price;
    }, 0);
}

function quickPaySummaryTemplate() {
    const items = state.quickPay.items;
    if (!items.length) return `<p class="empty">No items selected.</p>`;
    const rows = items.map((item) => {
        const food = state.foods.find((f) => String(f.id) === String(item.food_id));
        const name = food ? food.name : item.food_name || "Item";
        const price = Number(item.price || food?.price || 0);
        const optionText = itemOptionsText(item);
        return `
            <li>
                <span>${escapeHtml(name)}${optionText ? `<small>${escapeHtml(optionText)}</small>` : ""}</span>
                <strong>${money(price)} x ${item.qty}</strong>
            </li>
        `;
    }).join("");
    return `
        <ul class="quick-pay-items">${rows}</ul>
        <div class="quick-pay-total"><span>Total</span><strong>${money(quickPayTotal())}</strong></div>
    `;
}

function openQuickPayModal(items, options = {}) {
    if (!items.length) {
        toast("Add food before checkout");
        return;
    }
    state.quickPay.items = items;
    state.quickPay.clearCart = Boolean(options.clearCart);
    state.quickPay.successMessage = options.successMessage || "Purchase completed";

    const modal = document.querySelector("#quickPayModal");
    if (!modal) {
        createQuickOrder(items, { paymentMethod: "Cash", clearCart: options.clearCart, successMessage: options.successMessage });
        return;
    }

    document.querySelector("#quickPaySummary").innerHTML = quickPaySummaryTemplate();
    document.querySelector("#quickPayMethod").value = "Cash";
    hideQuickPayBakong();
    modal.hidden = false;
}

function closeQuickPayModal() {
    const modal = document.querySelector("#quickPayModal");
    if (modal) modal.hidden = true;
    hideQuickPayBakong();
    state.quickPay.items = [];
    state.quickPay.clearCart = false;
    state.quickPay.successMessage = "";
    clearQuickPayBakongPolling();
}

function clearQuickPayBakongPolling() {
    window.clearInterval(state.quickPay.bakongTimer);
    state.quickPay.bakongTimer = null;
}

function hideQuickPayBakong() {
    const box = document.querySelector("#quickPayBakongBox");
    if (box) box.hidden = true;
    const status = document.querySelector("#quickPayBakongStatus");
    if (status) {
        status.textContent = "Waiting";
        status.className = "payment-status";
    }
}

function setQuickPayBakongStatus(text, className = "") {
    const status = document.querySelector("#quickPayBakongStatus");
    if (!status) return;
    status.textContent = text;
    status.className = `payment-status ${className}`.trim();
}

function showQuickPayBakong(order) {
    const payment = order.payment || {};
    if (!payment.bakong_qr) return;
    state.quickPay.bakongOrderId = order.id;
    const box = document.querySelector("#quickPayBakongBox");
    if (box) box.hidden = false;
    document.querySelector("#quickPayBakongAmount").textContent = money(payment.amount || order.total);
    document.querySelector("#quickPayBakongQrImage").src = qrImageUrl(payment.bakong_qr);
    const loading = document.querySelector("#quickPayBakongLoading strong");
    if (loading) loading.textContent = "កំពុងរង់ចាំការទូទាត់...";
    prepareBakongCheckButton(box, "quickPayBakongCheckBtn", () => checkQuickPayBakong(order.id, true));
    setQuickPayBakongStatus(payment.payment_status === "Paid" ? "Paid" : "Waiting", payment.payment_status === "Paid" ? "paid" : "");
}

async function checkQuickPayBakong(orderId, showErrors = false) {
    try {
        const data = await api("/payments/bakong/check", {
            method: "POST",
            body: JSON.stringify({ order_id: orderId }),
        });
        if (data.paid) {
            clearQuickPayBakongPolling();
            setQuickPayBakongStatus("Paid", "paid");
            if (state.quickPay.clearCart) {
                state.cart = [];
                saveCart();
                renderCart();
            }
            await loadMenu();
            await loadWallet();
            await loadOrders();
            closeQuickPayModal();
            openPaymentSuccess(data.order);
            return true;
        }
        if (data.polling_paused) {
            clearQuickPayBakongPolling();
            setQuickPayBakongStatus(data.check_error || "Payment verification is temporarily paused", "error");
            return "paused";
        }
        setQuickPayBakongStatus("Waiting");
        showBakongCheckButton("quickPayBakongCheckBtn", data.retry_after);
    } catch (error) {
        setQuickPayBakongStatus(error.message || "Check failed", "error");
        if (showErrors) toast(error.message);
    }
    return false;
}

function startQuickPayBakongPolling(orderId) {
    clearQuickPayBakongPolling();
    state.quickPay.bakongTimer = window.setTimeout(
        () => checkQuickPayBakong(orderId, true),
        AUTO_PAYMENT_CHECK_DELAY_MS,
    );
}

async function confirmQuickPay() {
    if (!state.quickPay.items.length) {
        toast("No items to purchase");
        return;
    }
    const method = document.querySelector("#quickPayMethod")?.value || "Cash";
    if (method === "Cash" && state.wallet?.cod_disabled) {
        toast("ការបង់ពេលម្ហូបដល់ត្រូវបានបិទ។ សូមប្រើ QR Payment។");
        return;
    }
    const payload = buildOrderPayload(state.quickPay.items, method);
    payload.clear_cart = state.quickPay.clearCart && method !== "Bakong";

    try {
        const data = await api("/orders", { method: "POST", body: JSON.stringify(payload) });
        if (method === "Bakong") {
            showQuickPayBakong(data.order);
            startQuickPayBakongPolling(data.order.id);
            await loadMenu();
            await loadOrders();
            toast(`Scan Bakong QR for ${data.order.order_code}.`);
            return;
        }
        if (state.quickPay.clearCart) {
            state.cart = [];
            saveCart();
            renderCart();
        }
        await loadMenu();
        await loadWallet();
        await loadOrders();
        closeQuickPayModal();
        openPaymentSuccess(data.order);
        toast(state.quickPay.successMessage || `Order ${data.order.order_code} created`);
    } catch (error) {
        toast(error.message);
    }
}

function getCheckoutPaymentTiming() {
    return document.querySelector("#checkoutForm input[name='payment_timing']:checked")?.value || "delivery";
}

function syncCheckoutPaymentLabels() {
    const type = selectedOrderType().trim().toLowerCase();
    const title = document.querySelector("#payOnReceiveTitle");
    const text = document.querySelector("#payOnReceiveText");
    if (!title || !text) return;

    if (type === "dine in") {
        title.textContent = "បង់នៅហាង";
        text.textContent = "បង់នៅតុ ឬបញ្ជរពេលហូបផ្ទាល់";
    } else if (type === "pickup") {
        title.textContent = "បង់ពេលមកយក";
        text.textContent = "បង់នៅហាងពេលមកយកម្ហូប";
    } else {
        title.textContent = "បង់ពេលម្ហូបដល់";
        text.textContent = "អ្នកដឹកបង្ហាញ QR ពេលម្ហូបដល់";
    }
}

function updateCheckoutPaymentChoice() {
    const deliveryCheckout = isDeliveryCheckout();
    syncCheckoutPaymentLabels();
    if (deliveryCheckout && state.wallet?.cod_disabled && getCheckoutPaymentTiming() === "delivery") {
        const onlineRadio = document.querySelector("#checkoutForm input[name='payment_timing'][value='now']");
        if (onlineRadio) onlineRadio.checked = true;
        toast("ការបង់ពេលម្ហូបដល់ត្រូវបានបិទ។ សូមប្រើ QR Payment។");
    }
    const timing = getCheckoutPaymentTiming();
    const methodInput = document.querySelector("#checkoutPaymentMethod");
    if (methodInput) {
        methodInput.value = timing === "now" ? "Bakong" : timing === "payway" ? "ABA PayWay Link" : timing === "wallet" ? "Wallet" : deliveryCheckout ? "Pay on Delivery QR" : "Cash";
    }
    if (timing !== "now") hideBakongPayment();
    renderCheckoutSummary();
}

function setCheckoutBusy(isBusy) {
    state.checkoutBusy = isBusy;
    const button = document.querySelector("#buyCartNowBtn");
    if (!button) return;
    button.disabled = isBusy;
    button.textContent = isBusy ? "កំពុងដំណើរការ..." : "បញ្ជាទិញ";
}

async function buyCartNow() {
    if (state.checkoutBusy) return;
    updateCheckoutPaymentChoice();
    if (isDeliveryCheckout() && getCheckoutPaymentTiming() === "delivery" && state.wallet?.cod_disabled) {
        toast("ការបង់ពេលម្ហូបដល់ត្រូវបានបិទ។ សូមប្រើ QR Payment។");
        renderWalletSummary();
        return;
    }
    const formNode = document.querySelector("#checkoutForm");
    const form = formNode ? new FormData(formNode) : null;
    if (selectedOrderType().trim().toLowerCase() === "dine in" && !String(form?.get("table_number") || "").trim()) {
        toast("Please enter table number for Dine-in order.");
        return;
    }
    const couponReady = await ensureCheckoutCouponReady();
    if (!couponReady) return;
    if (getCheckoutPaymentTiming() === "wallet") {
        const wallet = await loadWallet();
        if (!wallet) {
            toast("សូម Login ដើម្បីប្រើ Wallet");
            return;
        }
        if (walletSpendableBalance(wallet) <= 0 && checkoutTotalBeforeWallet() > 0) {
            toast("Wallet មិនទាន់មាន Balance ឬ points ទេ");
            return;
        }
        renderCheckoutSummary();
    }

    setCheckoutBusy(true);
    try {
        if (getCheckoutPaymentTiming() === "now") {
            await placeOrderWithQR();
        } else {
            await placeOrder();
        }
    } finally {
        setCheckoutBusy(false);
    }
}

async function placeOrderWithQR() {
    try {
        const available = await api("/payments/bakong/availability");
        if (!available.configured) {
            toast("KHQR មិនទាន់អាចប្រើបាន / KHQR unavailable. សូមទាក់ទងហាង។");
            return;
        }
    } catch (_) {
        toast("មិនអាចពិនិត្យ KHQR បាន / Cannot verify KHQR. Please try again.");
        return;
    }
    if (!state.cart.length) {
        toast("Add food to cart before checkout");
        return;
    }
    if (state.bakongOrderId) {
        toast("Please scan or check the current QR payment first");
        return;
    }
    const formNode = document.querySelector("#checkoutForm");
    if (!formNode) {
        toast("Checkout form not found.");
        return;
    }
    const form = new FormData(formNode);
    const orderType = String(form.get("order_type") || "Delivery");
    const deliveryCheckout = orderType.trim().toLowerCase() === "delivery";
    const deliveryLocation = checkoutLocationPayload(form);
    const payload = {
        user_id: state.user?.id,
        email: deliveryCheckout ? form.get("email") || state.user?.email || "" : state.user?.email || "",
        customer_name: deliveryCheckout ? form.get("customer_name") || state.user?.name || "Guest" : state.user?.name || "Guest",
        phone: deliveryCheckout ? form.get("phone") || state.user?.phone || "" : "",
        address: deliveryCheckout ? checkoutAddress(form) : "",
        ...deliveryLocation,
        order_type: orderType,
        payment_method: "Bakong",
        coupon_code: checkoutCouponCode(),
        tip_amount: checkoutTipAmount(),
        table_number: form.get("table_number") || "",
        pickup_time: form.get("pickup_time") || "",
        items: orderPayloadItems(state.cart),
    };
    try {
        const data = await api("/orders", { method: "POST", body: JSON.stringify(payload) });
        const order = data.order;
        const payment = order.payment || {};
        
        if (payment.bakong_qr) {
            showBakongPayment(order);
            document.querySelector("#bakongPaymentBox")?.scrollIntoView({behavior: "smooth", block: "center"});
            startBakongPolling(order.id);
            await loadWallet();
            await loadOrders();
            toast(`Scan QR to pay for order ${order.order_code}`);
        } else {
            // Never present a fabricated, non-bank QR as a payable code.
            hideBakongPayment();
            toast("KHQR unavailable. Do not pay; contact the store for assistance.");

        }
    } catch (error) {
        toast(error.message);
    }
}

function addToCart(foodId) {
    const food = state.foods.find((item) => String(item.id) === String(foodId));
    if (!food) return;
    const nextItem = normalizeCartItem({
        food_id: food.id,
        food_name: food.name,
        base_price: Number(food.price),
        price: Number(food.price),
        option_total: 0,
        variation: "",
        options: {},
        addons: [],
        image: food.image,
        stock: food.stock,
        qty: 1,
    });
    const existing = state.cart.find((item) => cartItemKey(item) === cartItemKey(nextItem));
    const nextQty = existing ? existing.qty + 1 : 1;
    const foodQtyInCart = state.cart
        .filter((item) => String(item.food_id) === String(food.id))
        .reduce((sum, item) => sum + Number(item.qty || 0), 0);
    if (foodQtyInCart + 1 > Number(food.stock || 0)) {
        toast("Not enough stock for this item");
        return;
    }
    if (existing) {
        existing.qty = nextQty;
    } else {
        state.cart.push(nextItem);
    }
    saveCart();
    renderCart();
    toast(`${food.name} added to cart`);
}

function updateCartQty(itemKey, delta) {
    const item = state.cart.find((cartItem) => cartItemKey(cartItem) === String(itemKey));
    if (!item) return;
    const nextQty = item.qty + delta;
    if (nextQty < 1) {
        state.cart = state.cart.filter((cartItem) => cartItemKey(cartItem) !== String(itemKey));
    } else if (
        state.cart
            .filter((cartItem) => String(cartItem.food_id) === String(item.food_id) && cartItemKey(cartItem) !== String(itemKey))
            .reduce((sum, cartItem) => sum + Number(cartItem.qty || 0), 0) + nextQty <= Number(item.stock || 0)
    ) {
        item.qty = nextQty;
    } else {
        toast("Stock limit reached");
    }
    saveCart();
    renderCart();
    const cartModal = document.querySelector("#cartModal");
    if (!cartModal?.hasAttribute("hidden")) {
        renderCartModal();
    }
}

function renderCart() {
    const node = document.querySelector("#cartItems");
    renderCheckoutSummary();
    if (!node) return;
    if (!state.cart.length) {
        node.innerHTML = `<div class="empty">Your cart is empty.</div>`;
        if (state.checkoutStep === "info") showCheckoutStep("cart");
        return;
    }
    node.innerHTML = state.cart.map((item) => {
        const key = escapeHtml(cartItemKey(item));
        const optionText = itemOptionsText(item);
        const subtotal = Number(item.price || 0) * Number(item.qty || 0);
        return `
        <article class="cart-item bg-white p-3.5 rounded-xl border border-gray-100 shadow-sm flex items-center justify-between mb-2.5">
            <div class="cart-item-info flex items-center gap-3 min-w-0">
                <img src="${escapeHtml(window.storeCatalogImages.source(item))}" alt="${escapeHtml(item.food_name)}" class="cart-item-img" width="48" height="48" onerror="this.onerror=null;this.src=\'/static/images/catalog/placeholder.svg\'">
                <div class="min-w-0">
                    <h3 class="cart-item-title font-semibold text-gray-800 text-sm truncate">${escapeHtml(item.food_name)}</h3>
                    <div class="cart-item-breakdown text-xs text-gray-500 mt-0.5">${money(item.price)} x ${item.qty}</div>
                    ${optionText ? `<span class="cart-item-options text-xs text-gray-400 block">${escapeHtml(optionText)}</span>` : ""}
                </div>
            </div>
            <div class="cart-item-actions flex items-center gap-3 flex-shrink-0">
                <strong class="cart-item-total font-bold text-gray-900 text-base">${money(subtotal)}</strong>
                <div class="qty-control flex items-center gap-1.5">
                    <button class="qty-btn" type="button" title="Decrease" data-dec="${key}">-</button>
                    <strong>${item.qty}</strong>
                    <button class="qty-btn" type="button" title="Increase" data-inc="${key}">+</button>
                </div>
            </div>
        </article>
    `;
    }).join("");
}

function openCartModal() {
    const modal = document.querySelector("#cartModal");
    if (!modal) return;
    renderCartModal();
    modal.hidden = false;
}

function closeCartModal() {
    const modal = document.querySelector("#cartModal");
    if (modal) modal.hidden = true;
}

function renderCartModal() {
    const node = document.querySelector("#cartModalItems");
    if (!node) return;
    if (!state.cart.length) {
        node.innerHTML = `<div class="empty">Your cart is empty.</div>`;
    } else {
        node.innerHTML = state.cart.map((item) => {
            const key = escapeHtml(cartItemKey(item));
            const optionText = itemOptionsText(item);
            const subtotal = Number(item.price || 0) * Number(item.qty || 0);
            return `
            <div class="cart-modal-item bg-white p-3.5 rounded-xl border border-gray-100 shadow-sm flex items-center justify-between mb-2.5">
                <div class="cart-item-info flex items-center gap-3 min-w-0">
                    <img src="${escapeHtml(window.storeCatalogImages.source(item))}" alt="${escapeHtml(item.food_name)}" class="cart-item-img" width="48" height="48" onerror="this.onerror=null;this.src=\'/static/images/catalog/placeholder.svg\'">
                    <div class="min-w-0">
                        <h3 class="font-semibold text-gray-800 text-sm truncate">${escapeHtml(item.food_name)}</h3>
                        <div class="text-xs text-gray-500 mt-0.5">${money(item.price)} x ${item.qty}</div>
                        ${optionText ? `<span class="text-xs text-gray-400 block">${escapeHtml(optionText)}</span>` : ""}
                    </div>
                </div>
                <div class="cart-item-actions flex items-center gap-3 flex-shrink-0">
                    <strong class="font-bold text-gray-900 text-base">${money(subtotal)}</strong>
                    <div class="qty-control flex items-center gap-1.5">
                        <button class="qty-btn" type="button" title="Decrease" data-cart-dec="${key}">-</button>
                        <strong>${item.qty}</strong>
                        <button class="qty-btn" type="button" title="Increase" data-cart-inc="${key}">+</button>
                    </div>
                </div>
            </div>
        `;
        }).join("");
    }
    const itemCount = cartItemCount();
    const subtotal = cartTotal();
    const delivery = deliveryFeeForItemCount(itemCount);
    const total = subtotal + delivery;
    const remaining = Math.max(configuredFreeDeliveryItemCount() - itemCount, 0);

    const promoText = document.querySelector("#cartModalPromoText");
    if (promoText) {
        if (!itemCount) {
            promoText.textContent = "បន្ថែមផលិតផល ដើម្បីចាប់ផ្តើមការបញ្ជាទិញ។";
        } else if (remaining > 0) {
            promoText.textContent = `បន្ថែម ${remaining} មុខទៀត ដើម្បីទទួលបាន Free Delivery។`;
        } else {
            promoText.textContent = "Free Delivery បានដោះសោសម្រាប់ការបញ្ជាទិញនេះ។";
        }
    }

    const itemCountNode = document.querySelector("#cartModalItemCount");
    const subtotalNode = document.querySelector("#cartModalSubtotal");
    const deliveryNode = document.querySelector("#cartModalDelivery");
    const totalNode = document.querySelector("#cartModalTotal");

    if (itemCountNode) itemCountNode.textContent = itemCount;
    if (subtotalNode) subtotalNode.textContent = money(subtotal);
    if (deliveryNode) deliveryNode.innerHTML = deliveryFeeSummaryHtml(delivery, itemCount, true);
    if (totalNode) totalNode.textContent = money(total);
}

function deliveryFeeForItemCount(count) {
    const freeItemCount = configuredFreeDeliveryItemCount();
    return count > 0 && freeItemCount && count < freeItemCount ? configuredDeliveryFee() : 0;
}

function setBakongStatus(text, className = "") {
    const status = document.querySelector("#bakongPaymentStatus");
    if (!status) return;
    status.textContent = text;
    status.className = `payment-status ${className}`.trim();
}

function clearBakongPolling() {
    window.clearInterval(state.bakongTimer);
    state.bakongTimer = null;
}

function hideBakongPayment() {
    clearBakongPolling();
    state.bakongOrderId = null;
    state.bakongQr = "";
    const box = document.querySelector("#bakongPaymentBox");
    if (box) box.hidden = true;
}

function clearCheckoutCart() {
    state.cart = [];
    state.appliedCoupon = null;
    saveCart();
    renderCart();
    document.querySelector("#checkoutForm")?.reset();
    updateCheckoutPaymentChoice();
    const couponInput = document.querySelector("#checkoutCouponInput");
    const couponStatus = document.querySelector("#couponStatus");
    const clearButton = document.querySelector("#clearCheckoutCouponBtn");
    if (couponInput) couponInput.value = "";
    if (couponStatus) {
        couponStatus.textContent = "";
        couponStatus.className = "coupon-status";
    }
    if (clearButton) clearButton.hidden = true;
    resetCheckoutLocationUi();
    showCheckoutStep("cart");
}

function showBakongPayment(order) {
    const payment = order.payment || {};
    if (!payment.bakong_qr) return;

    state.bakongOrderId = order.id;
    state.bakongQr = payment.bakong_qr;
    document.querySelector("#bakongPaymentBox").hidden = false;
    document.querySelector("#bakongPaymentAmount").textContent = money(payment.amount || order.total);
    document.querySelector("#bakongQrImage").src = qrImageUrl(payment.bakong_qr);
    const loading = document.querySelector("#bakongQrLoading strong");
    if (loading) loading.textContent = "កំពុងរង់ចាំការទូទាត់...";
    prepareBakongCheckButton(
        document.querySelector("#bakongPaymentBox"),
        "bakongManualCheckBtn",
        () => checkBakongPayment(order.id, true),
    );
    setBakongStatus(payment.payment_status === "Paid" ? "Paid" : "Waiting", payment.payment_status === "Paid" ? "paid" : "");
}

async function checkBakongPayment(orderId, showErrors = false) {
    try {
        const data = await api("/payments/bakong/check", {
            method: "POST",
            body: JSON.stringify({ order_id: orderId }),
        });
        if (data.paid) {
            clearBakongPolling();
            setBakongStatus("Paid", "paid");
            clearCheckoutCart();
            await loadWallet();
            await loadOrders();
            openPaymentSuccess(data.order);
            return true;
        }
        if (data.polling_paused) {
            clearBakongPolling();
            setBakongStatus(data.check_error || "Payment verification is temporarily paused", "error");
            return "paused";
        }
        setBakongStatus("Waiting");
        showBakongCheckButton("bakongManualCheckBtn", data.retry_after);
    } catch (error) {
        setBakongStatus(error.message || "Check failed", "error");
        if (showErrors) toast(error.message);
    }
    return false;
}

function startBakongPolling(orderId) {
    clearBakongPolling();
    state.bakongTimer = window.setTimeout(
        () => checkBakongPayment(orderId, true),
        AUTO_PAYMENT_CHECK_DELAY_MS,
    );
}

function showPendingPayWayOrder(error) {
    if (error.status !== 409 || error.detail?.code !== "PAYWAY_PENDING_ORDER") return false;
    const panel = document.querySelector("#pendingPayWayNotice");
    const link = document.querySelector("#resumePayWayOrder");
    const message = document.querySelector("#pendingPayWayMessage");
    if (!panel || !link || !message || !error.detail.order_id) return false;
    const english = localStorage.getItem("kc_store_language") === "en";
    message.textContent = english
        ? "An earlier order is awaiting payment. Review its items and amount before paying. Your current cart is saved."
        : "បងមានការបញ្ជាទិញមុនមិនទាន់បង់ប្រាក់។ សូមពិនិត្យទំនិញ និងចំនួនទឹកប្រាក់ចាស់មុនបង់។ កន្ត្រកថ្មីនៅដដែល។";
    link.textContent = english ? "Review and pay existing order" : "មើល និងបង់ប្រាក់ការបញ្ជាទិញមុន";
    link.href = "/payment-success.html?order_id=" + encodeURIComponent(error.detail.order_id);
    panel.hidden = false;
    panel.scrollIntoView?.({behavior: "smooth", block: "center"});
    link.focus?.({preventScroll: true});
    return true;
}

async function placeOrder() {
    if (!state.cart.length) {
        toast("Add food to cart before checkout");
        return;
    }
    const formNode = document.querySelector("#checkoutForm");
    if (!formNode) {
        toast("Checkout form not found.");
        return;
    }
    const form = new FormData(formNode);
    const isBakong = form.get("payment_method") === "Bakong";
    const orderType = String(form.get("order_type") || "Delivery");
    const deliveryCheckout = orderType.trim().toLowerCase() === "delivery";
    const deliveryLocation = checkoutLocationPayload(form);
    const payload = {
        user_id: state.user?.id,
        email: deliveryCheckout ? form.get("email") || state.user?.email || "" : state.user?.email || "",
        customer_name: deliveryCheckout ? form.get("customer_name") || state.user?.name || "Guest" : state.user?.name || "Guest",
        phone: deliveryCheckout ? form.get("phone") || state.user?.phone || "" : "",
        address: deliveryCheckout ? checkoutAddress(form) : "",
        ...deliveryLocation,
        order_type: orderType,
        payment_method: form.get("payment_method") || "Cash",
        coupon_code: checkoutCouponCode(),
        wallet_points_used: checkoutWalletPointsToUse(),
        tip_amount: checkoutTipAmount(),
        table_number: form.get("table_number") || "",
        pickup_time: form.get("pickup_time") || "",
        items: orderPayloadItems(state.cart),
    };
    try {
        const data = await api("/orders", { method: "POST", body: JSON.stringify(payload) });
        if (isBakong) {
            showBakongPayment(data.order);
            startBakongPolling(data.order.id);
            toast(`Scan Bakong QR for ${data.order.order_code}. Cart will clear after payment.`);
            return;
        }
        clearCheckoutCart();
        if (data.order?.payment_method === "ABA PayWay Link") {
            openPaymentSuccess(data.order);
            return;
        }
        await loadWallet();
        await loadOrders();
        openPaymentSuccess(data.order);
    } catch (error) {
        if (!showPendingPayWayOrder(error)) toast(error.message);
    }
}

function toggleFavorite(foodId) {
    const id = String(foodId);
    const food = state.foods.find((item) => String(item.id) === id);
    if (!food) return;
    if (isFavorite(id)) {
        state.favorites = state.favorites.filter((favoriteId) => favoriteId !== id);
        toast(`${food.name} removed from favorites`);
    } else {
        state.favorites.push(id);
        toast(`${food.name} saved to favorites`);
    }
    saveFavorites();
    renderFoods();
    renderFavorites();
}

async function loadOrders(phone = "") {
    if (!currentUserId()) {
        state.orders = [];
        renderOrders();
        return [];
    }
    const query = phone ? `?phone=${encodeURIComponent(phone)}` : "";
    const data = await api(`/orders${query}`);
    state.orders = data.orders;
    renderOrders();
}

function renderOrders() {
    const node = document.querySelector("#orderList");
    if (!node) return;
    if (!state.orders.length) {
        node.innerHTML = `<div class="empty">No orders found.</div>`;
        return;
    }
    node.innerHTML = state.orders.map((order) => `
        <article class="order-card">
            <div class="order-head">
                <div>
                    <h3>${order.order_code}</h3>
                    <p>${order.customer_name} - ${order.phone}</p>
                </div>
                <span class="badge ${statusClass(order.status)}">${order.status}</span>
            </div>
            <p>${order.order_type}${order.address ? ` - ${order.address}` : ""}</p>
            <div class="food-meta">
                <span>${order.payment_method || "Cash"} / ${order.payment_status || "Pending"}</span>
                <strong>${money(order.total)}</strong>
            </div>
        </article>
    `).join("");
}

async function login(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
        const data = await api("/auth/login", {
            method: "POST",
            body: JSON.stringify({
                email: form.get("email"),
                password: form.get("password"),
            }),
        });
        state.user = data.user;
        localStorage.setItem("of_user", JSON.stringify(state.user));
        await loadCustomerStorage();
        accountLabel();
        toast("Logged in");
        return true;
    } catch (error) {
        toast(error.message);
        return false;
    }
}

async function register(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = form.get("password");
    if (password.length < 6) {
        toast("Password must be at least 6 characters");
        return;
    }
    try {
        const data = await api("/auth/register", {
            method: "POST",
            body: JSON.stringify({
                name: form.get("name"),
                email: form.get("email"),
                password: password,
            }),
        });
        toast(data.message || "OTP sent to your Gmail. Please verify to finish registration.");
        window.location.href = "/login";
    } catch (error) {
        toast(error.message);
    }
}

function handleGoogleLogin() {
    const params = new URLSearchParams(window.location.search);
    const userParam = params.get("user");
    if (userParam) {
        state.user = JSON.parse(decodeURIComponent(userParam));
        localStorage.setItem("of_user", JSON.stringify(state.user));
        window.location.href = "/";
    }
}

function wireEvents() {
    document.querySelectorAll("[data-view]").forEach((button) => {
        button.addEventListener("click", (event) => {
            event.preventDefault();
            if (button.dataset.view === "cart") {
                window.location.href = "/checkout.html";
                return;
            }
            state.selectedOffer = "all";
            state.foodPage = 1;
            state.favoritePage = 1;
            renderOfferFilterState();
            showView(button.dataset.view);
            renderFoods();
        });
    });

    document.querySelectorAll("[data-step-jump]").forEach((button) => {
        button.addEventListener("click", () => showCheckoutStep(button.dataset.stepJump));
    });

    document.querySelector("#homeBannerSlider")?.addEventListener("click", (event) => {
        const step = event.target.closest("[data-banner-step]");
        const dot = event.target.closest("[data-banner-dot]");
        if (step) {
            event.preventDefault();
            setHomeBannerSlide(state.bannerIndex + Number(step.dataset.bannerStep || 0));
            startHomeBannerTimer();
            return;
        }
        if (dot) {
            event.preventDefault();
            setHomeBannerSlide(Number(dot.dataset.bannerDot || 0));
            startHomeBannerTimer();
            return;
        }
        const slide = event.target.closest(".home-banner-slide");
        if (slide && slide.dataset.action) {
            const action = slide.dataset.action;
            if (action === "food_drinks") {
                event.preventDefault();
                state.selectedCategory = "food_drinks";
                state.foodPage = 1;
                renderCategoryFilters();
                renderFoods();
                document.querySelector("#foodGrid")?.scrollIntoView({ behavior: "smooth" });
            } else if (action === "guides") {
                event.preventDefault();
                state.selectedCategory = "guides";
                state.foodPage = 1;
                renderCategoryFilters();
                renderFoods();
                document.querySelector("#foodGrid")?.scrollIntoView({ behavior: "smooth" });
            }
        }
    });

    document.querySelector(".category-list")?.addEventListener("click", (event) => {
        const button = event.target.closest("button[data-category]");
        if (!button) return;
        state.selectedCategory = button.dataset.category;
        state.foodPage = 1;
        renderCategoryFilters();
        renderFoods();
    });

    document.getElementById("sidebarCategoryNav")?.addEventListener("click", (event) => {
        const button = event.target.closest("button[data-category]");
        if (!button) return;
        state.selectedCategory = button.dataset.category;
        state.foodPage = 1;
        renderCategoryFilters();
        renderFoods();
    });

    document.getElementById("khmer24Categories")?.addEventListener("click", (event) => {
        const catBtn = event.target.closest("button[data-category]");
        if (catBtn) {
            state.selectedCategory = catBtn.dataset.category;
            state.foodPage = 1;
            renderCategoryFilters();
            renderFoods();
            document.querySelector("#foodGrid")?.scrollIntoView({ behavior: "smooth" });
            return;
        }
        const offerBtn = event.target.closest("button[data-offer]");
        if (offerBtn) {
            state.selectedOffer = offerBtn.dataset.offer;
            state.foodPage = 1;
            renderOfferFilterState();
            renderFoods();
            document.querySelector("#foodGrid")?.scrollIntoView({ behavior: "smooth" });
            return;
        }
        const actBtn = event.target.closest("button[data-action]");
        if (actBtn && actBtn.dataset.action === "delivery") {
            window.location.href = "/free-delivery.html";
            return;
        }
    });

    document.querySelector(".speed-options")?.addEventListener("click", (event) => {
        const button = event.target.closest("button[data-speed]");
        if (!button) return;
        state.selectedSpeed = button.dataset.speed;
        state.foodPage = 1;
        state.favoritePage = 1;
        renderSpeedFilterState();
        renderFoods();
        if (state.activeView === "favorites") renderFavorites();
    });

    document.querySelectorAll(".offer-nav-btn[data-offer]").forEach((button) => {
        button.addEventListener("click", () => {
            state.selectedOffer = button.dataset.offer;
            state.foodPage = 1;
            renderOfferFilterState();
            showView("menu");
            renderFoods();
        });
    });

    document.querySelector("#foodPagination")?.addEventListener("click", (event) => {
        const button = event.target.closest("button[data-page]");
        if (!button) return;
        state.foodPage = Number(button.dataset.page || 1);
        renderFoods();
    });

    document.querySelector("#favoritePagination")?.addEventListener("click", (event) => {
        const button = event.target.closest("button[data-page]");
        if (!button) return;
        state.favoritePage = Number(button.dataset.page || 1);
        renderFavorites();
    });

    document.querySelector("#foodGrid")?.addEventListener("click", (event) => {
        const readGuide = event.target.closest("[data-read-guide]");
        const guideCard = event.target.closest(".guide-content-card");
        if (readGuide || guideCard) {
            const guideId = (readGuide?.dataset.readGuide || guideCard?.dataset.guide);
            openGuideDetailModal(guideId);
            return;
        }
        const favorite = event.target.closest("button[data-favorite]");
        if (favorite) {
            toggleFavorite(favorite.dataset.favorite);
            return;
        }
        const button = event.target.closest("button[data-add]");
        if (button) {
            addToCart(button.dataset.add);
            return;
        }
        const detailBtn = event.target.closest("[data-detail-btn]");
        if (detailBtn) {
            openFoodDetail(detailBtn.dataset.detailBtn);
            return;
        }
        const detail = event.target.closest("[data-detail]");
        if (detail) openFoodDetail(detail.dataset.detail);
    });

    document.querySelector("#favoriteGrid")?.addEventListener("click", (event) => {
        const favorite = event.target.closest("button[data-favorite]");
        if (favorite) {
            toggleFavorite(favorite.dataset.favorite);
            return;
        }
        const button = event.target.closest("button[data-add]");
        if (button) {
            addToCart(button.dataset.add);
            return;
        }
        const detail = event.target.closest("[data-detail]");
        if (detail) openFoodDetail(detail.dataset.detail);
    });

    document.querySelectorAll("#foodGrid, #favoriteGrid").forEach((grid) => {
        grid.addEventListener("keydown", (event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            if (event.target.closest("button, a, input")) return;
            const guide = event.target.closest("[data-guide]");
            if (guide) {
                event.preventDefault();
                openGuideDetailModal(guide.dataset.guide);
                return;
            }
            const detail = event.target.closest("[data-detail]");
            if (!detail) return;
            event.preventDefault();
            openFoodDetail(detail.dataset.detail);
        });
    });

    document.querySelector("#cartItems")?.addEventListener("click", (event) => {
        const inc = event.target.closest("button[data-inc]");
        const dec = event.target.closest("button[data-dec]");
        if (inc) updateCartQty(inc.dataset.inc, 1);
        if (dec) updateCartQty(dec.dataset.dec, -1);
    });

    productSearchSuggestions = window.KCCatalogSearch?.bind({
        input: document.querySelector("#searchInput"),
        panel: document.querySelector("#productSearchSuggestions"),
        options: document.querySelector("#productSearchOptions"),
        status: document.querySelector("#productSearchStatus"),
        getProducts: () => state.foods,
        isLoading: () => !state.catalogLoaded,
        onSearch: () => document.querySelector("#searchSubmitBtn")?.click(),
    }) || null;

    document.querySelectorAll(".search-input, #searchInput, #searchInputMobile").forEach(input => {
        input.addEventListener("input", (event) => {
            state.search = event.target.value;
            state.foodPage = 1;
            renderFoods();
            document.querySelectorAll(".search-input, #searchInput, #searchInputMobile").forEach(other => {
                if (other !== event.target) other.value = event.target.value;
            });
        });
    });

    document.querySelectorAll(".location-select, #locationSelect, #locationSelectMobile").forEach(sel => {
        sel.addEventListener("change", (event) => {
            state.selectedLocation = event.target.value;
            state.foodPage = 1;
            renderFoods();
            document.querySelectorAll(".location-select, #locationSelect, #locationSelectMobile").forEach(other => {
                if (other !== event.target) other.value = event.target.value;
            });
        });
    });

    document.querySelectorAll(".search-submit-btn, #searchSubmitBtn").forEach(btn => {
        btn.addEventListener("click", () => {
            const input = document.querySelector(".search-input:focus") || document.querySelector("#searchInput") || document.querySelector(".search-input");
            if (input) {
                state.search = input.value;
                state.foodPage = 1;
                renderFoods();
                document.querySelector("#foodGrid")?.scrollIntoView({ behavior: "smooth" });
            }
        });
    });

    document.querySelectorAll(".k24-cat-item").forEach((btn) => {
        btn.addEventListener("click", () => {
            const cat = btn.dataset.category;
            const action = btn.dataset.action;
            const offer = btn.dataset.offer;

            document.querySelectorAll(".k24-cat-item").forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");

            if (action === "delivery") {
                toast("សេវាដឹកជញ្ជូនរហ័សទាន់ចិត្ត 25 ខេត្ត-ក្រុង!");
                document.querySelector(".speed-panel")?.scrollIntoView({ behavior: "smooth" });
                return;
            }
            if (offer) {
                state.selectedOffer = offer;
                state.selectedCategory = "all";
                state.foodPage = 1;
                renderOfferFilterState();
                renderCategoryFilters();
                renderFoods();
                document.querySelector("#foodGrid")?.scrollIntoView({ behavior: "smooth" });
                return;
            }
            if (cat) {
                state.selectedCategory = cat;
                state.selectedOffer = "all";
                state.foodPage = 1;
                renderOfferFilterState();
                renderCategoryFilters();
                renderFoods();
                document.querySelector("#foodGrid")?.scrollIntoView({ behavior: "smooth" });
            }
        });
    });

    document.querySelector("#postAdForm")?.addEventListener("submit", handleQuickPostAd);
    document.querySelector("#k24NavPostBtn")?.addEventListener("click", openPostAdModal);
    document.querySelector("#k24NavCategoryBtn")?.addEventListener("click", () => {
        document.querySelector("#khmer24Categories")?.scrollIntoView({ behavior: "smooth" });
    });

    window.addEventListener("resize", () => {
        window.clearTimeout(wireEvents.resizeTimer);
        wireEvents.resizeTimer = window.setTimeout(() => {
            renderFoods();
            if (state.activeView === "favorites") renderFavorites();
        }, 150);
    });

    document.querySelector("#checkoutForm")?.addEventListener("submit", (event) => {
        event.preventDefault();
        buyCartNow();
    });
    document.querySelector("#checkoutForm select[name='order_type']")?.addEventListener("change", updateCheckoutPaymentChoice);
    document.querySelectorAll(".checkout-page-body [data-order-type]").forEach((button) => {
        button.addEventListener("click", () => {
            const select = document.querySelector("#checkoutForm select[name='order_type']");
            const orderType = button.dataset.orderType || "Delivery";
            if (select) select.value = orderType;
            updateCheckoutPaymentChoice();
            if (orderType.trim().toLowerCase() === "dine in") {
                window.setTimeout(() => {
                    document.querySelector("#tableNumberField input")?.focus({ preventScroll: true });
                }, 0);
            }
        });
    });
    document.querySelector("#useCurrentLocationBtn")?.addEventListener("click", useCurrentCheckoutLocation);
    document.querySelector("#applyDeliveryCoords")?.addEventListener("click", applyManualDeliveryCoords);
    document.querySelector("#goCheckoutInfoBtn")?.addEventListener("click", () => showCheckoutStep("info"));
    document.querySelector("#backToCartStepBtn")?.addEventListener("click", () => showCheckoutStep("cart"));
    document.querySelector("#buyFreeDeliveryPassBtn")?.addEventListener("click", buyFreeDeliveryPass);
    document.querySelector("#applyCheckoutCouponBtn")?.addEventListener("click", applyCheckoutCoupon);
    document.querySelector("#clearCheckoutCouponBtn")?.addEventListener("click", () => clearCheckoutCoupon());
    document.querySelector("#checkoutCouponInput")?.addEventListener("keydown", (event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        applyCheckoutCoupon();
    });
    document.querySelector("#checkoutCouponInput")?.addEventListener("input", queueCheckoutCouponValidation);
    document.querySelector("#addMoreForDeliveryBtn")?.addEventListener("click", () => {
        window.location.href = "/";
    });
    document.querySelectorAll("#checkoutForm input[name='payment_timing']").forEach((input) => {
        input.addEventListener("change", updateCheckoutPaymentChoice);
    });
    document.querySelector("#copyBakongQrBtn")?.addEventListener("click", async () => {
        if (!state.bakongQr) return;
        try {
            await navigator.clipboard.writeText(state.bakongQr);
            toast("KHQR copied");
        } catch (error) {
            toast("Could not copy KHQR");
        }
    });
    document.querySelector("#confirmBakongPaidBtn")?.addEventListener("click", () => {
        if (!state.bakongOrderId) {
            toast("Create a QR payment first");
            return;
        }
        checkBakongPayment(state.bakongOrderId, true);
    });
    document.querySelector("#clearCartBtn")?.addEventListener("click", () => {
        state.cart = [];
        saveCart();
        renderCart();
        hideBakongPayment();
        showCheckoutStep("cart");
    });

    document.querySelectorAll("[data-close-cart-panel]").forEach((el) => {
        el.addEventListener("click", closeCartPanel);
    });

    document.querySelectorAll("[data-close-cart-modal]").forEach((el) => {
        el.addEventListener("click", closeCartModal);
    });

    document.querySelector("#cartModalItems")?.addEventListener("click", (event) => {
        const inc = event.target.closest("button[data-cart-inc]");
        const dec = event.target.closest("button[data-cart-dec]");
        if (inc) updateCartQty(inc.dataset.cartInc, 1);
        if (dec) updateCartQty(dec.dataset.cartDec, -1);
    });

    document.querySelector("#cartModalCheckoutBtn")?.addEventListener("click", () => {
        closeCartModal();
        openCartPanel("info");
    });

    document.querySelector("#cartModalClearBtn")?.addEventListener("click", () => {
        state.cart = [];
        saveCart();
        renderCartModal();
        closeCartModal();
    });

    document.querySelectorAll("[data-close-checkout-modal]").forEach((el) => {
        el.addEventListener("click", closeCheckoutModal);
    });

    document.querySelector("#backToCartModalBtn")?.addEventListener("click", () => {
        openCartModal();
    });

    document.querySelector("#checkoutModalForm")?.addEventListener("submit", async (event) => {
        event.preventDefault();
        await buyNowFromModal();
    });

    document.querySelectorAll("#checkoutModalForm input[name='payment_timing']").forEach((input) => {
        input.addEventListener("change", updateCheckoutModalPaymentChoice);
    });

    document.querySelector("#checkoutModalCopyQrBtn")?.addEventListener("click", async () => {
        if (!state.cartModal.bakongQr) return;
        try {
            await navigator.clipboard.writeText(state.cartModal.bakongQr);
            toast("KHQR copied");
        } catch (error) {
            toast("Could not copy KHQR");
        }
    });

    document.querySelector("#checkoutModalConfirmPaidBtn")?.addEventListener("click", () => {
        if (!state.cartModal.bakongOrderId) {
            toast("Create a QR payment first");
            return;
        }
        checkCartModalBakongPayment(state.cartModal.bakongOrderId, true);
    });

    document.querySelector("#trackForm")?.addEventListener("submit", (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        loadOrders(form.get("phone"));
    });

    document.querySelector("#quickPayConfirmBtn")?.addEventListener("click", confirmQuickPay);
    document.querySelector("#quickPayMethod")?.addEventListener("change", () => {
        const box = document.querySelector("#quickPayBakongBox");
        if (box) box.hidden = true;
    });
    document.querySelectorAll("[data-close-modal]").forEach((el) => {
        el.addEventListener("click", closeQuickPayModal);
    });
}

function openCheckoutModal() {
    const modal = document.querySelector("#checkoutModal");
    if (!modal) return;
    renderCheckoutModal();
    modal.hidden = false;
}

function closeCheckoutModal() {
    const modal = document.querySelector("#checkoutModal");
    if (modal) modal.hidden = true;
    hideCheckoutModalBakong();
    clearCartModalBakongPolling();
}

function renderCheckoutModal() {
    const form = document.querySelector("#checkoutModalForm");
    if (form && state.user) {
        const nameInput = form.querySelector("input[name='customer_name']");
        const emailInput = form.querySelector("input[name='email']");
        const phoneInput = form.querySelector("input[name='phone']");
        const addressInput = form.querySelector("textarea[name='address']");
        if (nameInput && !nameInput.value) nameInput.value = state.user.name || "";
        if (emailInput && !emailInput.value) emailInput.value = state.user.email || "";
        if (phoneInput && !phoneInput.value) phoneInput.value = state.user.phone || "";
        if (addressInput && !addressInput.value) addressInput.value = state.user.address || "";
    }
}

function getCheckoutModalPaymentTiming() {
    return document.querySelector("#checkoutModalForm input[name='payment_timing']:checked")?.value || "delivery";
}

function updateCheckoutModalPaymentChoice() {
    const timing = getCheckoutModalPaymentTiming();
    const methodInput = document.querySelector("#checkoutModalPaymentMethod");
    if (methodInput) methodInput.value = timing === "now" ? "Bakong" : "Cash";
    const box = document.querySelector("#checkoutModalBakongBox");
    if (box) box.hidden = timing !== "now";
}

function hideCheckoutModalBakong() {
    const box = document.querySelector("#checkoutModalBakongBox");
    if (box) box.hidden = true;
    const status = document.querySelector("#checkoutModalBakongStatus");
    if (status) {
        status.textContent = "Waiting";
        status.className = "payment-status";
    }
}

function setCheckoutModalBakongStatus(text, className = "") {
    const status = document.querySelector("#checkoutModalBakongStatus");
    if (!status) return;
    status.textContent = text;
    status.className = `payment-status ${className}`.trim();
}

function showCheckoutModalBakong(order) {
    const payment = order.payment || {};
    if (!payment.bakong_qr) return;
    state.cartModal.bakongOrderId = order.id;
    state.cartModal.bakongQr = payment.bakong_qr;
    const box = document.querySelector("#checkoutModalBakongBox");
    if (box) box.hidden = false;
    document.querySelector("#checkoutModalBakongAmount").textContent = money(payment.amount || order.total);
    document.querySelector("#checkoutModalBakongQrImage").src = qrImageUrl(payment.bakong_qr);
    const loading = document.querySelector("#checkoutModalBakongLoading strong");
    if (loading) loading.textContent = "កំពុងរង់ចាំការទូទាត់...";
    prepareBakongCheckButton(box, "checkoutModalBakongCheckBtn", () => checkCartModalBakongPayment(order.id, true));
    setCheckoutModalBakongStatus(payment.payment_status === "Paid" ? "Paid" : "Waiting", payment.payment_status === "Paid" ? "paid" : "");
}

async function checkCartModalBakongPayment(orderId, showErrors = false) {
    try {
        const data = await api("/payments/bakong/check", {
            method: "POST",
            body: JSON.stringify({ order_id: orderId }),
        });
        if (data.paid) {
            clearCartModalBakongPolling();
            setCheckoutModalBakongStatus("Paid", "paid");
            state.cart = [];
            saveCart();
            renderCartModal();
            closeCheckoutModal();
            await loadMenu();
            await loadWallet();
            await loadOrders();
            openPaymentSuccess(data.order);
            return true;
        }
        if (data.polling_paused) {
            clearCartModalBakongPolling();
            setCheckoutModalBakongStatus(data.check_error || "Payment verification is temporarily paused", "error");
            return "paused";
        }
        setCheckoutModalBakongStatus("Waiting");
        showBakongCheckButton("checkoutModalBakongCheckBtn", data.retry_after);
    } catch (error) {
        setCheckoutModalBakongStatus(error.message || "Check failed", "error");
        if (showErrors) toast(error.message);
    }
    return false;
}

function clearCartModalBakongPolling() {
    window.clearInterval(state.cartModal.bakongTimer);
    state.cartModal.bakongTimer = null;
}

function startCartModalBakongPolling(orderId) {
    clearCartModalBakongPolling();
    state.cartModal.bakongTimer = window.setTimeout(
        () => checkCartModalBakongPayment(orderId, true),
        AUTO_PAYMENT_CHECK_DELAY_MS,
    );
}

async function buyNowFromModal() {
    if (!state.cart.length) {
        toast("Add items to cart first");
        return;
    }
    updateCheckoutModalPaymentChoice();
    const formNode = document.querySelector("#checkoutModalForm");
    if (!formNode) return;
    const form = new FormData(formNode);
    const isBakong = form.get("payment_method") === "Bakong";
    const payload = {
        user_id: state.user?.id,
        email: form.get("email") || state.user?.email || "",
        customer_name: form.get("customer_name") || state.user?.name || "Guest",
        phone: form.get("phone") || state.user?.phone || "",
        address: form.get("address") || state.user?.address || "",
        order_type: form.get("order_type") || "Delivery",
        payment_method: form.get("payment_method") || "Cash",
        coupon_code: "",
        items: orderPayloadItems(state.cart),
    };
    try {
        const data = await api("/orders", { method: "POST", body: JSON.stringify(payload) });
        if (isBakong) {
            showCheckoutModalBakong(data.order);
            startCartModalBakongPolling(data.order.id);
            await loadMenu();
            await loadOrders();
            toast(`Scan Bakong QR for ${data.order.order_code}.`);
        } else {
            state.cart = [];
            saveCart();
            renderCartModal();
            closeCheckoutModal();
            await loadWallet();
            await loadOrders();
            openPaymentSuccess(data.order);
        }
    } catch (error) {
        toast(error.message);
    }
}

async function init() {
    setupHomepageInitialLoader();
    if (window.location.pathname.startsWith("/login")) handleGoogleLogin();
    accountLabel();
    // Start public catalog reads while customer settings/cart are loading.
    // Apply results only after the existing customer initialization finishes.
    const initialMenuData = views.menu && window.location.hash !== "#cart" ? fetchMenuData() : null;
    await loadCustomerStorage();
    await loadPublicSettings();
    await loadWallet();
    startCustomerNotificationPolling();
    saveCart({ sync: false });
    saveFavorites({ sync: false });

    wireEvents();
    renderSpeedFilterState();
    renderOfferFilterState();
    updateCheckoutPaymentChoice();
    if (document.querySelector("#cartItems")) {
        renderCart();
        showCheckoutStep("cart");
        if (new URLSearchParams(window.location.search).get("payment") === "khqr" && document.querySelector("#checkoutForm")) {
            const online = document.querySelector("#checkoutForm input[name='payment_timing'][value='now']");
            const notice = document.querySelector("#khqrCheckoutNotice");
            if (online) online.checked = true;
            updateCheckoutPaymentChoice();
            if (state.cart.length) showCheckoutStep("info");
            else toast("សូមដាក់ទំនិញក្នុងកន្ត្រកសិន / Add items to your cart first.");
            if (notice) {
                notice.hidden = false;
                notice.textContent = "KHQR: ពិនិត្យទំនិញ បំពេញព័ត៌មាន រួចចុចបញ្ជាទិញ។ / Review your order and confirm to generate the QR.";
                try {
                    const available = await api("/payments/bakong/availability");
                    if (!available.configured) {
                        const manual = document.querySelector("#checkoutForm input[name='payment_timing'][value='payway']");
                        if (manual) { manual.checked = true; updateCheckoutPaymentChoice(); }
                        notice.textContent = "KHQR ស្វ័យប្រវត្តិមិនទាន់មាន។ អាចបង់តាម ABA PayWay Link ជាបណ្ដោះអាសន្ន ដោយ Admin ផ្ទៀងផ្ទាត់។ / Manual PayWay Link available.";
                    }
                } catch (_) {
                    notice.textContent = "មិនអាចពិនិត្យ KHQR បាន។ / Cannot check KHQR availability.";
                }
            }
        }
    }

    if (views.menu) {
        try {
            if (window.location.hash === "#cart") {
                window.location.replace("/checkout.html");
                return;
            }
            await loadMenu(initialMenuData);
            await loadOrders();
            const requestedView = new URLSearchParams(window.location.search).get("view");
            if (views[requestedView]) showView(requestedView);
        } catch (error) {
            toast(error.message);
        } finally {
            hideHomepageInitialLoader();
        }
    }
}

init()
    .catch((error) => {
        console.error("Customer page initialization failed:", error);
        toast(error.message || "មិនអាចទាញយកទិន្នន័យបានទេ");
    })
    .finally(hideHomepageInitialLoader);

function customerRealtimeUserId() {
    return String(state.user?.id || state.user?._id || state.user?.user_id || "").trim();
}

function customerNotificationSoundAllowed(data = {}) {
    const wantsSound = data.sound === true || data.sound === "true" || data.sound === 1;
    const status = String(data.status || "").trim().toLowerCase();
    return wantsSound
        && data.type === "order_updated"
        && ["arrived", "delivered", "completed"].includes(status);
}

function playKhmerVoiceNotification({ file, text, rate = 0.78 } = {}) {
    const playFallbackBeep = () => {
        const audio = new Audio("/static/audio/notification.ogg");
        audio.volume = 1;
        audio.play().catch(() => {
            try {
                const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
                if (AudioContextCtor && !customerVoiceAudioContext) customerVoiceAudioContext = new AudioContextCtor();
                const context = customerVoiceAudioContext;
                if (!context) return;
                if (context.state === "suspended" && customerVoiceAudioUnlocked) context.resume().catch(() => {});
                const oscillator = context.createOscillator();
                const gain = context.createGain();
                oscillator.type = "sine";
                oscillator.frequency.setValueAtTime(760, context.currentTime);
                oscillator.frequency.exponentialRampToValueAtTime(520, context.currentTime + 0.18);
                gain.gain.setValueAtTime(0.0001, context.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.16, context.currentTime + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.34);
                oscillator.connect(gain);
                gain.connect(context.destination);
                oscillator.start();
                oscillator.stop(context.currentTime + 0.36);
            } catch (error) {
                console.warn("Customer fallback sound failed:", error);
            }
        });
    };

    const playBrowserSpeechIfAvailable = () => {
        playFallbackBeep();
    };

    const playFile = () => {
        let didFallback = false;
        const fallback = () => {
            if (didFallback) return;
            didFallback = true;
            playBrowserSpeechIfAvailable();
        };
        const audio = new Audio(file);
        audio.preload = "auto";
        audio.playbackRate = 0.9;
        audio.addEventListener("error", fallback, { once: true });
        audio.play().catch(fallback);
    };

    if (!file || !window.fetch) {
        playBrowserSpeechIfAvailable();
        return;
    }

    fetch(file, { method: "HEAD", cache: "no-store" })
        .then((response) => {
            if (response.ok) playFile();
            else playBrowserSpeechIfAvailable();
        })
        .catch(playBrowserSpeechIfAvailable);
}

function setupCustomerWebSocket() {
    if (!state.user) return; // Only connect if user is logged in
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const params = new URLSearchParams({
        role: "customer",
        user_id: customerRealtimeUserId(),
        name: state.user?.name || state.user?.email || "",
    });
    params.set('token', localStorage.getItem('of_access_token') || '');
    const wsUrl = protocol + '//' + window.location.host + '/ws?' + params.toString();
    let ws = new WebSocket(wsUrl);

    ws.onmessage = function(event) {
        try {
            const data = JSON.parse(event.data);
            if (data.type === 'order_updated') {
                if (customerNotificationSoundAllowed(data)) playNotificationSound(data);
                toast('Order ' + (data.order_code || 'status') + ' Updated to: ' + data.status);
                if (typeof loadUserHistory === 'function') loadUserHistory();
            }
        } catch (e) {
            console.error('WS message error', e);
        }
    };

    ws.onclose = function() {
        setTimeout(setupCustomerWebSocket, 5000);
    };
}

function playNotificationSound() {
    playKhmerVoiceNotification({
        file: "/static/audio/customer-delivery-arrived-km.ogg?v=ratan-male-2",
        text: "អ្នកដឹកបានមកដល់ហើយ!",
        rate: 0.75,
    });
}

document.addEventListener('DOMContentLoaded', () => {
    setupCustomerWebSocket();
});

