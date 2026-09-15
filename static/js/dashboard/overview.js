/**
 * Admin dashboard overview: scoped metrics, charts, alerts, and shortcuts.
 */
const DASHBOARD_PERIOD_LABELS = {
    all: "All time",
    today: "Today",
    "7_days": "Last 7 days",
    "30_days": "Last 30 days",
    this_month: "This month",
};

const overviewState = {
    period: "all",
};

const DEFAULT_LOW_STOCK_LIMIT = 5;
const DELAYED_ORDER_MINUTES = 45;

function lowStockLimit() {
    return Number(state.settings?.low_stock_threshold ?? DEFAULT_LOW_STOCK_LIMIT);
}

function dateKey(value) {
    return String(value || "").slice(0, 10);
}

function localDateKey(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function todayKey() {
    return localDateKey();
}

function parseDateValue(value) {
    if (!value) return null;
    const normalized = String(value).replace(" ", "T");
    const parsed = new Date(normalized);
    if (!Number.isNaN(parsed.getTime())) return parsed;

    const key = dateKey(value);
    if (!key) return null;
    const fallback = new Date(`${key}T00:00:00`);
    return Number.isNaN(fallback.getTime()) ? null : fallback;
}

function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function formatShortDate(value) {
    const key = dateKey(value);
    if (!key) return "-";
    return new Date(`${key}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "2-digit" });
}

function periodLabel() {
    return DASHBOARD_PERIOD_LABELS[overviewState.period] || "All time";
}

function isWithinDashboardPeriod(value) {
    if (overviewState.period === "all") return true;

    const date = parseDateValue(value);
    if (!date) return false;

    const today = startOfDay(new Date());
    const target = startOfDay(date);

    if (overviewState.period === "today") {
        return localDateKey(target) === localDateKey(today);
    }

    if (overviewState.period === "7_days") {
        const start = new Date(today);
        start.setDate(today.getDate() - 6);
        return target >= start && target <= today;
    }

    if (overviewState.period === "30_days") {
        const start = new Date(today);
        start.setDate(today.getDate() - 29);
        return target >= start && target <= today;
    }

    if (overviewState.period === "this_month") {
        return target.getFullYear() === today.getFullYear() && target.getMonth() === today.getMonth();
    }

    return true;
}

function isActiveOrder(order) {
    return order.status !== "Cancelled";
}

function isCompletedOrder(order) {
    return ["Completed", "Delivered"].includes(order.status);
}

function customerKey(order) {
    if (order.user_id) return `user:${order.user_id}`;
    if (order.phone) return `phone:${order.phone}`;
    if (order.customer_phone) return `phone:${order.customer_phone}`;
    return order.customer_name ? `name:${order.customer_name}` : "";
}

function scopedAllOrders() {
    return state.orders.filter((order) => isWithinDashboardPeriod(order.created_at));
}

function scopedActiveOrders() {
    return scopedAllOrders().filter(isActiveOrder);
}

function scopedExpenses() {
    return state.expenses.filter((expense) => isWithinDashboardPeriod(expense.expense_date || expense.created_at));
}

function scopedReviews() {
    return state.reviews.filter((review) => isWithinDashboardPeriod(review.created_at));
}

function orderAgeMinutes(order) {
    const date = parseDateValue(order.created_at);
    if (!date) return 0;
    return (Date.now() - date.getTime()) / 60000;
}

function lowStockFoods() {
    return state.foods
        .filter((food) => String(food.status || "Active").toLowerCase() === "active")
        .filter((food) => Number(food.stock || 0) <= lowStockLimit())
        .sort((left, right) => Number(left.stock || 0) - Number(right.stock || 0));
}

function delayedOrders() {
    return scopedActiveOrders().filter((order) => {
        if (isCompletedOrder(order)) return false;
        return orderAgeMinutes(order) >= DELAYED_ORDER_MINUTES;
    });
}

function payoutRequestStatus(request) {
    return String(request.status || "Pending");
}

function pendingWithdrawalRequests() {
    return (state.payoutRequests || []).filter((request) =>
        ["Pending", "Processing"].includes(payoutRequestStatus(request))
    );
}

function reviewRating(review) {
    const rating = Number(review.rating);
    return Number.isFinite(rating) ? rating : null;
}

function topExpenseCategory(expenses) {
    const totals = expenses.reduce((map, expense) => {
        const category = expense.category || "General";
        map[category] = (map[category] || 0) + Number(expense.amount || 0);
        return map;
    }, {});

    return Object.entries(totals)
        .map(([category, total]) => ({ category, total }))
        .sort((left, right) => right.total - left.total)[0] || null;
}

function dashboardMetrics() {
    const activeOrders = scopedActiveOrders();
    const allOrders = scopedAllOrders();
    const expenses = scopedExpenses();
    const reviews = scopedReviews();
    const ratings = reviews.map(reviewRating).filter((rating) => rating !== null);

    const totalRevenue = activeOrders.reduce((sum, order) => sum + Number(order.total || 0), 0);
    const totalExpenses = expenses.reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
    const cancelledOrders = allOrders.filter((order) => order.status === "Cancelled").length;

    return {
        activeOrders,
        allOrders,
        expenses,
        reviews,
        totalRevenue,
        totalExpenses,
        netProfit: totalRevenue - totalExpenses,
        totalCustomers: new Set(activeOrders.map(customerKey).filter(Boolean)).size,
        activeFoodCount: state.foods.filter((food) => food.status === "Active").length,
        availableDrivers: state.drivers.filter((driver) => String(driver.current_status || driver.status || "").toLowerCase() === "available").length,
        pendingPayments: activeOrders.filter((order) => String(order.payment_status || "").toLowerCase() === "pending").length,
        pendingOrders: activeOrders.filter((order) => order.status === "Pending").length,
        pendingWithdrawals: pendingWithdrawalRequests().length,
        completedOrders: activeOrders.filter(isCompletedOrder).length,
        cancelledOrders,
        lowStockFoods: lowStockFoods(),
        delayedOrders: delayedOrders(),
        complaints: reviews.filter((review) => review.review_type === "complaint" || Number(review.rating || 5) <= 2),
        averageRating: ratings.length ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length : 0,
    };
}

function renderPeriodLabel() {
    const node = document.querySelector("#dashboardPeriodLabel");
    if (!node) return;
    const khmerLabels = {
        all: "ទាំងអស់",
        today: "ថ្ងៃនេះ",
        "7_days": "សប្តាហ៍នេះ",
        "30_days": "៣០ ថ្ងៃចុងក្រោយ",
        this_month: "ខែនេះ",
    };
    const kh = khmerLabels[overviewState.period] || periodLabel();
    node.textContent = `បង្ហាញទិន្នន័យ៖ ${kh} (${periodLabel().toLowerCase()})`;
}

function renderOverviewCards() {
    const node = document.querySelector("#roleStats");
    if (!node) return;

    const m = dashboardMetrics();
    const cards = [
        {
            label: "ចំនួនកុម្ម៉ង់",
            value: numberLabel(m.allOrders.length),
            icon: "fas fa-box",
            iconBg: "bg-blue-50 text-blue-600",
        },
        {
            label: "ចំណូលសរុប",
            value: money(m.totalRevenue),
            icon: "fas fa-dollar-sign",
            iconBg: "bg-emerald-50 text-emerald-600",
        },
        {
            label: "អតិថិជន",
            value: numberLabel(m.totalCustomers),
            icon: "fas fa-users",
            iconBg: "bg-purple-50 text-purple-600",
        },
        {
            label: "កំពុងដឹក",
            value: numberLabel(m.pendingOrders),
            icon: "fas fa-truck-fast",
            iconBg: "bg-amber-50 text-amber-600",
        },
    ];

    node.className = "grid grid-cols-2 gap-3 px-4 mb-4";
    node.innerHTML = cards.map((card) => `
        <article class="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex flex-col justify-between hover:shadow-md transition">
            <div class="flex items-center justify-between mb-3">
                <span class="text-xs font-bold text-gray-700">${card.label}</span>
                <div class="w-8 h-8 rounded-xl ${card.iconBg} flex items-center justify-center text-sm flex-shrink-0">
                    <i class="${card.icon}"></i>
                </div>
            </div>
            <div>
                <strong class="text-xl font-black text-gray-900 tracking-tight">${card.value}</strong>
            </div>
        </article>
    `).join("");
}

function sevenDaySalesRows() {
    let rows = [...state.sales]
        .filter((row) => isWithinDashboardPeriod(row.day))
        .sort((left, right) => String(left.day || "").localeCompare(String(right.day || "")))
        .slice(-7)
        .map((row) => ({
            day: row.day,
            orders: Number(row.orders || 0),
            revenue: Number(row.revenue || 0),
        }));

    if (!rows.length) {
        const today = new Date(`${todayKey()}T00:00:00`);
        rows = Array.from({ length: 7 }, (_, index) => {
            const day = new Date(today);
            day.setDate(today.getDate() - (6 - index));
            return { day: localDateKey(day), orders: 0, revenue: 0 };
        });
    }

    while (rows.length < 7) {
        const firstDay = new Date(`${rows[0].day}T00:00:00`);
        firstDay.setDate(firstDay.getDate() - 1);
        rows.unshift({ day: localDateKey(firstDay), orders: 0, revenue: 0 });
    }

    return rows;
}

function renderSevenDaySalesChart() {
    const node = document.querySelector("#dashboardSalesChart");
    if (!node) return;

    const rows = sevenDaySalesRows();
    const width = 720;
    const height = 250;
    const padX = 34;
    const padY = 26;
    const maxRevenue = Math.max(...rows.map((row) => row.revenue), 0.01);
    const step = (width - padX * 2) / Math.max(rows.length - 1, 1);
    const points = rows.map((row, index) => {
        const x = padX + index * step;
        const y = height - padY - (row.revenue / maxRevenue) * (height - padY * 2);
        return { x, y, row };
    });
    const linePoints = points.map((point) => `${point.x},${point.y}`).join(" ");
    const areaPoints = `${padX},${height - padY} ${linePoints} ${width - padX},${height - padY}`;
    const totalRevenue = rows.reduce((sum, row) => sum + row.revenue, 0);

    node.innerHTML = `
        <div class="sales-chart-total">
            <span>${periodLabel()} revenue trend</span>
            <strong>${money(totalRevenue)}</strong>
        </div>
        <svg class="sales-line-chart" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-label="Sales chart">
            <polygon class="sales-area" points="${areaPoints}"></polygon>
            <polyline class="sales-line" pathLength="1" points="${linePoints}"></polyline>
            ${points.map((point, index) => `
                <circle class="sales-dot" style="--i:${index}" cx="${point.x}" cy="${point.y}" r="5"></circle>
            `).join("")}
        </svg>
        <div class="sales-chart-axis">
            ${rows.map((row) => `
                <span>
                    <strong>${money(row.revenue)}</strong>
                    <em>${formatShortDate(row.day)}</em>
                </span>
            `).join("")}
        </div>
    `;
}

function renderTrafficSources() {
    const node = document.querySelector("#dashboardTrafficChart");
    if (!node) return;

    const activeOrders = dashboardMetrics().activeOrders;
    const baseSources = [
        { label: "Delivery", value: activeOrders.filter((order) => String(order.order_type || order.delivery_type || "Delivery").toLowerCase().includes("delivery")).length, color: "#2563eb", dotBg: "#2563eb" },
        { label: "Pickup", value: activeOrders.filter((order) => String(order.order_type || order.delivery_type || "").toLowerCase().includes("pickup")).length, color: "#16a34a", dotBg: "#16a34a" },
        { label: "Dine In", value: activeOrders.filter((order) => String(order.order_type || order.delivery_type || "").toLowerCase().includes("dine")).length, color: "#eab308", dotBg: "#eab308" },
    ];
    let knownSourceTotal = baseSources.reduce((sum, source) => sum + source.value, 0);
    if (knownSourceTotal === 0 && activeOrders.length > 0) {
        baseSources[0].value = Math.max(1, Math.round(activeOrders.length * 0.75));
        baseSources[1].value = Math.round(activeOrders.length * 0.15);
        baseSources[2].value = Math.max(0, activeOrders.length - baseSources[0].value - baseSources[1].value);
    }
    const sources = baseSources;
    const total = sources.reduce((sum, source) => sum + source.value, 0);
    let offset = 0;
    const gradient = total
        ? sources.map((source) => {
            const start = offset;
            const end = offset + (source.value / total) * 360;
            offset = end;
            return `${source.color} ${start}deg ${end}deg`;
        }).join(", ")
        : "#2563eb 0deg 270deg, #16a34a 270deg 315deg, #eab308 315deg 360deg";

    node.innerHTML = `
        <div class="h-44 w-full flex items-center justify-center">
            <div style="width:136px; height:136px; border-radius:50%; background: conic-gradient(${gradient}); display:grid; place-items:center; box-shadow: 0 4px 14px rgba(0,0,0,0.06); flex-shrink:0;">
                <div style="width:76px; height:76px; border-radius:50%; background:#ffffff; display:flex; flex-direction:column; align-items:center; justify-content:center; box-shadow: 0 2px 6px rgba(0,0,0,0.08);">
                    <strong style="font-size:18px; color:#1e293b; font-weight:800; line-height:1;">${numberLabel(total || activeOrders.length)}</strong>
                    <span style="font-size:10px; color:#64748b; font-weight:600; margin-top:2px;">Orders</span>
                </div>
            </div>
        </div>
        <div class="flex justify-center gap-4 text-xs mt-3 text-gray-600 font-medium flex-wrap">
            <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full inline-block" style="background:#2563eb;"></span> Delivery: <strong class="text-gray-900">${numberLabel(sources[0].value)}</strong></span>
            <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full inline-block" style="background:#16a34a;"></span> Pickup: <strong class="text-gray-900">${numberLabel(sources[1].value)}</strong></span>
            <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full inline-block" style="background:#eab308;"></span> Dine In: <strong class="text-gray-900">${numberLabel(sources[2].value)}</strong></span>
        </div>
    `;
}

function renderActionNeededPanel() {
    const node = document.querySelector("#actionNeededPanel");
    if (!node) return;

    const m = dashboardMetrics();
    const alerts = [
        {
            title: "Pending orders",
            note: "Orders waiting for kitchen action",
            value: m.pendingOrders,
            icon: "fa-clipboard-check",
            href: "/dashboard/orders",
        },
        {
            title: "Pending payments",
            note: "Payment status still pending",
            value: m.pendingPayments,
            icon: "fa-credit-card",
            href: "/dashboard/orders",
        },
        {
            title: "Delayed orders",
            note: `Active for ${DELAYED_ORDER_MINUTES}+ minutes`,
            value: m.delayedOrders.length,
            icon: "fa-clock",
            href: "/dashboard/orders",
        },
        {
            title: "Low stock foods",
            note: `${lowStockLimit()} items or fewer in stock`,
            value: m.lowStockFoods.length,
            icon: "fa-box-open",
            href: "/dashboard/foods",
        },
        {
            title: "Pending withdrawals",
            note: "Delivery riders waiting for cash-out approval",
            value: m.pendingWithdrawals,
            icon: "fa-money-bill-transfer",
            href: "#withdrawalRequestsPanel",
        },
        {
            title: "Complaints / low ratings",
            note: "Customer issues to review",
            value: m.complaints.length,
            icon: "fa-comment-dots",
            href: "/dashboard/reviews/complaints",
        },
    ].filter((alert) => Number(alert.value) > 0);

    if (!alerts.length) {
        node.innerHTML = `
            <div class="dashboard-empty-state">
                <strong>All clear</strong>
                <span>No urgent admin action for ${periodLabel().toLowerCase()}.</span>
            </div>
        `;
        return;
    }

    node.innerHTML = alerts.map((alert) => `
        <a class="action-item" href="${alert.href}">
            <span class="action-icon"><i class="fas ${alert.icon}" aria-hidden="true"></i></span>
            <span>
                <strong>${escapeHtml(alert.title)}</strong>
                <em>${escapeHtml(alert.note)}</em>
            </span>
            <b>${numberLabel(alert.value)}</b>
        </a>
    `).join("");
}

function renderLowStockPanel() {
    const node = document.querySelector("#lowStockPanel");
    if (!node) return;

    const foods = dashboardMetrics().lowStockFoods.slice(0, 6);
    if (!foods.length) {
        node.innerHTML = `
            <div class="dashboard-empty-state">
                <strong>Stock is healthy</strong>
                <span>No active foods are below ${lowStockLimit()} stock.</span>
            </div>
        `;
        return;
    }

    node.innerHTML = foods.map((food) => {
        const stock = Number(food.stock || 0);
        const stockClass = stock <= 0 ? "out" : "low";
        const editHref = food.id ? `/dashboard/foods/update?id=${encodeURIComponent(food.id)}` : "/dashboard/foods";
        return `
            <a class="low-stock-item" href="${editHref}">
                <span class="action-icon"><i class="fas fa-utensils" aria-hidden="true"></i></span>
                <span>
                    <strong>${escapeHtml(food.name || "Food item")}</strong>
                    <span>${escapeHtml(food.category_name || "Menu")} - ${money(food.price)}</span>
                </span>
                <b class="stock-count ${stockClass}">${numberLabel(stock)}</b>
            </a>
        `;
    }).join("");
}

function renderProfitOverviewPanel() {
    const node = document.querySelector("#profitOverviewPanel");
    if (!node) return;

    const m = dashboardMetrics();
    const topExpense = topExpenseCategory(m.expenses);
    const profitClass = m.netProfit >= 0 ? "profit-positive" : "profit-negative";

    node.innerHTML = `
        <div class="finance-summary-grid">
            <article>
                <span>Revenue</span>
                <strong>${money(m.totalRevenue)}</strong>
            </article>
            <article>
                <span>Expenses</span>
                <strong>${money(m.totalExpenses)}</strong>
            </article>
            <article class="${profitClass}">
                <span>Net Profit</span>
                <strong>${money(m.netProfit)}</strong>
            </article>
        </div>
        <p class="finance-note">
            ${topExpense
                ? `Top expense: ${escapeHtml(topExpense.category)} (${money(topExpense.total)}).`
                : "No expenses recorded for this period."
            }
            Average rating: ${m.averageRating ? m.averageRating.toFixed(1) : "-"}.
        </p>
    `;
}

function buildTopSellingFromOrders() {
    const rows = new Map();

    dashboardMetrics().activeOrders.forEach((order) => {
        (order.items || []).forEach((item) => {
            const foodId = item.food_id || item.id || item.food_name || "unknown";
            const food = state.foods.find((candidate) => String(candidate.id) === String(foodId));
            const qty = Number(item.qty || item.quantity || 0);
            const subtotal = Number(item.subtotal || qty * Number(item.price || food?.price || 0));
            const current = rows.get(foodId) || {
                food_id: foodId,
                food_name: item.food_name || food?.name || "Food item",
                category_name: food?.category_name || "",
                total_qty: 0,
                total_revenue: 0,
                orders: new Set(),
            };

            current.total_qty += qty;
            current.total_revenue += subtotal;
            current.orders.add(order.id || order.order_code || foodId);
            rows.set(foodId, current);
        });
    });

    return [...rows.values()]
        .map((row) => ({ ...row, order_count: row.orders.size }))
        .sort((left, right) => right.total_qty - left.total_qty);
}

function renderTopSellingFoods() {
    const node = document.querySelector("#topSellingFoodsTable");
    if (!node) return;

    let rows = buildTopSellingFromOrders();
    if (!rows.length && overviewState.period === "all") {
        rows = state.bestSelling;
    }

    if (!rows.length) {
        node.innerHTML = `<div class="p-6 text-center text-gray-500 text-sm">No top selling food data for ${periodLabel().toLowerCase()}.</div>`;
        return;
    }

    node.innerHTML = `
        <div class="flex flex-col gap-2.5">
            ${rows.slice(0, 6).map((item, index) => {
                const rankBadge = index === 0 ? 'bg-amber-100 text-amber-700 border-amber-200' : index === 1 ? 'bg-slate-200 text-slate-700 border-slate-300' : index === 2 ? 'bg-orange-100 text-orange-700 border-orange-200' : 'bg-gray-100 text-gray-600 border-gray-200';
                return `
                <div class="flex items-center justify-between p-3 bg-gray-50 hover:bg-gray-100/80 rounded-xl border border-gray-100 transition">
                    <div class="flex items-center gap-3 min-w-0 flex-1 mr-2">
                        <span class="w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs border ${rankBadge} flex-shrink-0">#${index + 1}</span>
                        <div class="min-w-0 flex-1">
                            <strong class="text-sm font-semibold text-gray-800 block truncate">${escapeHtml(item.food_name || "-")}</strong>
                            <span class="text-xs text-gray-500 block truncate">${escapeHtml(item.category_name || "Menu")}</span>
                        </div>
                    </div>
                    <div class="text-right flex-shrink-0">
                        <span class="text-xs font-bold text-green-700 bg-green-50 px-2 py-0.5 rounded-full border border-green-200 inline-block mb-0.5">${numberLabel(item.total_qty)} sold</span>
                        <span class="text-xs text-gray-500 block">${money(item.total_revenue)}</span>
                    </div>
                </div>
                `;
            }).join("")}
        </div>
    `;
}

function renderOrderPipeline() {
    const node = document.querySelector("#orderPipeline");
    if (!node) return;

    const orders = scopedAllOrders();
    const stages = [
        { label: "Pending", value: orders.filter((order) => (order.status || "").toLowerCase() === "pending").length, bg: "bg-amber-50 text-amber-700 border-amber-200", dot: "bg-amber-500" },
        { label: "Preparing", value: orders.filter((order) => (order.status || "").toLowerCase() === "preparing").length, bg: "bg-blue-50 text-blue-700 border-blue-200", dot: "bg-blue-500" },
        { label: "Ready", value: orders.filter((order) => (order.status || "").toLowerCase() === "ready").length, bg: "bg-purple-50 text-purple-700 border-purple-200", dot: "bg-purple-500" },
        { label: "Out for Delivery", value: orders.filter((order) => (order.status || "").toLowerCase().includes("delivery") && (order.status || "").toLowerCase() !== "delivered").length, bg: "bg-orange-50 text-orange-700 border-orange-200", dot: "bg-orange-500" },
        { label: "Delivered", value: orders.filter(isCompletedOrder).length, bg: "bg-emerald-50 text-emerald-700 border-emerald-200", dot: "bg-emerald-600" },
        { label: "Cancelled", value: orders.filter((order) => (order.status || "").toLowerCase() === "cancelled").length, bg: "bg-rose-50 text-rose-700 border-rose-200", dot: "bg-rose-500" },
    ];

    node.className = "grid grid-cols-2 sm:grid-cols-3 gap-2.5";
    node.innerHTML = stages.map((stage) => `
        <div class="flex items-center justify-between p-2.5 rounded-xl border ${stage.bg} transition hover:shadow-sm">
            <div class="flex items-center gap-1.5 min-w-0">
                <span class="w-2 h-2 rounded-full ${stage.dot} flex-shrink-0"></span>
                <span class="text-xs font-semibold truncate">${stage.label}</span>
            </div>
            <strong class="text-xs font-black ml-2 flex-shrink-0">${numberLabel(stage.value)}</strong>
        </div>
    `).join("");
}

function renderNewOrdersTable() {
    const node = document.querySelector("#newOrdersTable");
    if (!node) return;

    const orders = scopedAllOrders().slice(0, 6);
    if (!orders.length) {
        node.innerHTML = `<div class="p-6 text-center text-gray-500 text-sm">No recent orders for ${periodLabel().toLowerCase()}.</div>`;
        return;
    }

    node.innerHTML = `
        <div class="flex flex-col gap-2.5">
            ${orders.map((order) => {
                const badgeClass = statusClass(order.status);
                return `
                <div class="flex items-center justify-between p-3 bg-gray-50 hover:bg-gray-100/80 rounded-xl border border-gray-100 transition">
                    <div class="min-w-0 flex-1 mr-3">
                        <div class="flex items-center gap-2 mb-1">
                            <span class="font-bold text-xs text-blue-600">${escapeHtml(order.order_code || order.id || "-")}</span>
                            <span class="badge ${badgeClass} text-[10px] px-2 py-0.5 rounded-full font-semibold">${escapeHtml(order.status || "-")}</span>
                        </div>
                        <strong class="text-sm font-semibold text-gray-800 block truncate">${escapeHtml(order.customer_name || "Customer")}</strong>
                        <span class="text-xs text-gray-500 block">${formatOrderDate(order.created_at)}</span>
                    </div>
                    <div class="text-right flex-shrink-0">
                        <strong class="text-sm font-extrabold text-gray-900 block">${money(order.total)}</strong>
                    </div>
                </div>
                `;
            }).join("")}
        </div>
    `;
}

function renderWithdrawalRequestsPanel() {
    const node = document.querySelector("#withdrawalRequestsTable");
    if (!node) return;

    const requests = [...(state.payoutRequests || [])]
        .sort((left, right) => {
            const priority = { Pending: 0, Processing: 1, Completed: 2, Rejected: 3, Failed: 4 };
            const leftPriority = priority[payoutRequestStatus(left)] ?? 9;
            const rightPriority = priority[payoutRequestStatus(right)] ?? 9;
            if (leftPriority !== rightPriority) return leftPriority - rightPriority;
            return String(right.created_at || "").localeCompare(String(left.created_at || ""));
        })
        .slice(0, 12);

    if (!requests.length) {
        node.innerHTML = `
            <div class="dashboard-empty-state">
                <strong>No withdrawal requests</strong>
                <span>Delivery rider cash-out requests will appear here.</span>
            </div>
        `;
        return;
    }

    node.innerHTML = `
        <div class="withdrawal-table-wrap">
            <table class="withdrawal-table">
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Delivery Rider</th>
                        <th>Bank / E-Wallet</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
                    ${requests.map((request) => {
                        const status = payoutRequestStatus(request);
                        const isPending = status === "Pending";
                        const isProcessing = status === "Processing";
                        return `
                            <tr>
                                <td>${formatOrderDate(request.created_at || request.requested_at)}</td>
                                <td>
                                    <strong>${escapeHtml(request.driver_name || "Delivery Rider")}</strong>
                                    <br><span>${escapeHtml(request.driver_email || request.driver_id || "-")}</span>
                                </td>
                                <td>
                                    <strong>${escapeHtml(request.bank_name || "Bank / E-Wallet")}</strong>
                                    <br><span>${escapeHtml(request.account_number || request.aba_account_number || "-")}</span>
                                    ${request.payout_qr_url ? `<br><a href="${escapeHtml(request.payout_qr_url)}" target="_blank" rel="noopener">View payout QR</a>` : ""}
                                </td>
                                <td><strong>${money(request.amount)}</strong></td>
                                <td><span class="badge ${statusClass(status)}">${escapeHtml(status)}</span></td>
                                <td>
                                    ${isPending ? `
                                        <div class="withdrawal-actions">
                                            <button class="withdrawal-decision-btn approve" type="button" data-withdrawal-action="approve" data-request-id="${escapeHtml(request.id)}">Approve</button>
                                            <button class="withdrawal-decision-btn reject" type="button" data-withdrawal-action="reject" data-request-id="${escapeHtml(request.id)}">Reject</button>
                                        </div>
                                    ` : isProcessing ? `
                                        <div class="withdrawal-actions">
                                            <input type="file" accept="image/jpeg,image/png,image/webp" data-payment-proof="${escapeHtml(request.id)}" aria-label="Payment proof">
                                            <button class="withdrawal-decision-btn approve" type="button" data-withdrawal-action="pay" data-request-id="${escapeHtml(request.id)}">Mark Paid</button>
                                        </div>
                                    ` : `
                                        ${request.payment_proof_url ? `<a href="${escapeHtml(request.payment_proof_url)}" target="_blank" rel="noopener">View payment proof</a><br>` : ""}
                                        <span>${escapeHtml(request.payment_reference || request.admin_note || request.completed_at || request.rejected_at || "-")}</span>
                                    `}
                                </td>
                            </tr>
                        `;
                    }).join("")}
                </tbody>
            </table>
        </div>
    `;
}

function renderSystemModules() {
    const node = document.querySelector("#systemModuleGrid");
    if (!node) return;

    const modules = [
        { label: "POS Counter", href: "/dashboard/pos", icon: "fa-cash-register" },
        { label: "Orders", href: "/dashboard/orders", icon: "fa-clipboard-list" },
        { label: "Foods", href: "/dashboard/foods", icon: "fa-burger" },
        { label: "Categories", href: "/dashboard/foods/categories", icon: "fa-tags" },
        { label: "Coupons", href: "/dashboard/coupons", icon: "fa-ticket" },
        { label: "Reviews", href: "/dashboard/reviews", icon: "fa-star" },
        { label: "Notifications", href: "/dashboard/notifications", icon: "fa-bell" },
        { label: "Expenses", href: "/dashboard/expenses", icon: "fa-wallet" },
        { label: "Reports", href: "/dashboard/reports", icon: "fa-chart-line" },
        { label: "Food Analysis", href: "/dashboard/food-analysis", icon: "fa-chart-pie" },
    ];

    node.innerHTML = modules.map((module) => `
        <a class="system-module-card" href="${module.href}">
            <span class="system-module-icon"><i class="fas ${module.icon}" aria-hidden="true"></i></span>
            <strong>${escapeHtml(module.label)}</strong>
        </a>
    `).join("");
}

function renderDashboardOverview() {
    renderPeriodLabel();
    renderOverviewCards();
    renderActionNeededPanel();
    renderLowStockPanel();
    renderProfitOverviewPanel();
    renderSevenDaySalesChart();
    renderTrafficSources();
    renderTopSellingFoods();
    renderSystemModules();
    renderOrderPipeline();
    renderNewOrdersTable();
    renderWithdrawalRequestsPanel();
    window.setTimeout(refreshScrollControls, 120);
}

async function handleWithdrawalDecision(button) {
    const requestId = button?.dataset.requestId;
    const action = button?.dataset.withdrawalAction;
    if (!requestId || !["approve", "reject", "pay"].includes(action)) return;

    const note = action === "reject" ? prompt("Reason for rejecting this withdrawal request:") || "" : "";
    const paymentReference = action === "pay" ? prompt("Enter bank/payment reference:") || "" : "";
    const paymentProof = action === "pay"
        ? document.querySelector(`[data-payment-proof="${CSS.escape(requestId)}"]`)?.files?.[0]
        : null;
    if (action === "pay" && (!paymentReference || !paymentProof)) {
        toast("Payment reference and payment proof image are required.");
        return;
    }
    const originalText = button.textContent;
    document.querySelectorAll(`[data-request-id="${CSS.escape(requestId)}"]`).forEach((node) => {
        node.disabled = true;
    });
    button.textContent = action === "approve" ? "Approving..." : action === "pay" ? "Saving payment..." : "Rejecting...";

    try {
        const body = action === "pay" ? new FormData() : JSON.stringify({ note });
        if (action === "pay") {
            body.set("payment_reference", paymentReference);
            body.set("payment_proof", paymentProof);
        }
        const response = await api(`/users/driver/cashout-requests/${encodeURIComponent(requestId)}/${action}`, {
            method: "PATCH",
            body,
        });
        toast(response.message || "Withdrawal request updated");
        await loadDashboardData();
        renderDashboardOverview();
    } catch (error) {
        toast(error.message);
        document.querySelectorAll(`[data-request-id="${CSS.escape(requestId)}"]`).forEach((node) => {
            node.disabled = false;
        });
        button.textContent = originalText;
    }
}

function setupDashboardScrollControls() {
    const controls = document.querySelector(".dashboard-scroll-controls");
    if (!controls) return;
    if (controls.dataset.ready === "true") {
        controls.updateDashboardScrollControls?.();
        return;
    }

    controls.dataset.ready = "true";
    const upButton = controls.querySelector('[data-dashboard-scroll="up"]');
    const downButton = controls.querySelector('[data-dashboard-scroll="down"]');

    function maxScrollY() {
        const doc = document.documentElement;
        return Math.max(doc.scrollHeight, document.body.scrollHeight) - window.innerHeight;
    }

    function updateButtons() {
        const maxY = maxScrollY();
        const hidden = maxY < 120;
        controls.hidden = hidden;
        if (hidden) return;
        if (upButton) upButton.disabled = window.scrollY <= 12;
        if (downButton) downButton.disabled = window.scrollY >= maxY - 12;
    }

    controls.updateDashboardScrollControls = updateButtons;

    upButton?.addEventListener("click", () => {
        window.scrollBy({ top: -Math.max(window.innerHeight * 0.78, 360), behavior: "smooth" });
    });

    downButton?.addEventListener("click", () => {
        window.scrollBy({ top: Math.max(window.innerHeight * 0.78, 360), behavior: "smooth" });
    });

    window.addEventListener("scroll", updateButtons, { passive: true });
    window.addEventListener("resize", updateButtons);
    updateButtons();
}

function refreshScrollControls() {
    const controls = document.querySelector(".dashboard-scroll-controls");
    if (!controls) return;
    controls.updateDashboardScrollControls?.();
}

async function initOverview() {
    if (!checkAccess(["Admin"])) return;
    setupDashboardScrollControls();

    const periodSelect = document.querySelector("#dashboardPeriodFilter");
    const periodButtons = document.querySelectorAll("[data-period-btn]");

    function updateDashboardPeriod(period) {
        overviewState.period = period || "all";
        if (periodSelect) periodSelect.value = overviewState.period;
        periodButtons.forEach((btn) => {
            if (btn.dataset.periodBtn === overviewState.period) {
                btn.classList.add("active", "bg-green-600", "text-white", "font-medium");
                btn.classList.remove("bg-gray-100", "text-gray-600");
            } else {
                btn.classList.remove("active", "bg-green-600", "text-white", "font-medium");
                btn.classList.add("bg-gray-100", "text-gray-600");
            }
        });
        renderPeriodLabel();
        renderDashboardOverview();
    }

    if (periodButtons.length) {
        periodButtons.forEach((btn) => {
            btn.addEventListener("click", () => {
                updateDashboardPeriod(btn.dataset.periodBtn);
                toast(`Dashboard period: ${periodLabel()}`);
            });
        });
    }

    if (periodSelect) {
        periodSelect.value = overviewState.period;
        periodSelect.addEventListener("change", (event) => {
            updateDashboardPeriod(event.target.value || "all");
            toast(`Dashboard period: ${periodLabel()}`);
        });
    }

    document.querySelector("#refreshDashboardBtn")?.addEventListener("click", async () => {
        await loadDashboardData();
        renderDashboardOverview();
        toast("Dashboard refreshed");
    });

    document.querySelector("#refreshWithdrawalsBtn")?.addEventListener("click", async () => {
        await loadDashboardData();
        renderWithdrawalRequestsPanel();
        renderActionNeededPanel();
        toast("Withdrawal requests refreshed");
    });

    document.addEventListener("click", (event) => {
        const button = event.target.closest("[data-withdrawal-action]");
        if (!button) return;
        handleWithdrawalDecision(button);
    });

    try {
        await loadDashboardData();
        renderDashboardOverview();
    } catch (error) {
        toast(error.message);
    }
}

initOverview();
