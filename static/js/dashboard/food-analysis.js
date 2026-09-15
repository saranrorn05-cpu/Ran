document.addEventListener("DOMContentLoaded", () => {
    initAnalysisDashboard();
});

let charts = {};

async function initAnalysisDashboard() {
    if (!checkAccess(["Admin", "Restaurant"])) return;

    const periodSelect = document.getElementById("analysisPeriod");
    if (periodSelect) {
        periodSelect.addEventListener("change", (e) => {
            loadAnalysisData(e.target.value);
        });
    }
    
    // Initial load
    await loadAnalysisData("30_days");
}

async function loadAnalysisData(period) {
    try {
        const data = await api(`/analytics/food?period=${encodeURIComponent(period)}`);
        
        renderKPIs(data.kpis);
        renderCharts(data.charts);
        renderTable(data.table);
        
        const csvBtn = document.getElementById("downloadFoodCsv");
        const excelBtn = document.getElementById("downloadFoodExcel");
        const encodedPeriod = encodeURIComponent(period);
        bindAuthorizedDownload(csvBtn, `/analytics/food/export/csv?period=${encodedPeriod}`, `food-analysis-${period}.csv`);
        bindAuthorizedDownload(excelBtn, `/analytics/food/export/excel?period=${encodedPeriod}`, `food-analysis-${period}.xlsx`);
    } catch (err) {
        console.error(err);
        toast("Error loading analytics data: " + err.message);
    }
}

function renderKPIs(kpis) {
    const el = (id, val) => {
        const e = document.getElementById(id);
        if (e) e.textContent = val;
    };
    
    el("kpi-total-menu", kpis.total_menu);
    el("kpi-available-menu", kpis.available_menu);
    el("kpi-out-of-stock", kpis.out_of_stock);
    el("kpi-total-items-sold", kpis.total_items_sold);
    el("kpi-total-revenue", "$" + kpis.total_revenue.toFixed(2));
    el("kpi-total-profit", "$" + kpis.total_profit.toFixed(2));
    el("kpi-best-seller", kpis.best_seller);
    el("kpi-lowest-seller", kpis.lowest_seller);
}

function renderCharts(chartData) {
    // Top 10 Menu - Bar Chart
    updateChart("top10Chart", "bar", chartData.top_10_menu, "Total Sold");
    
    // Category - Donut Chart
    updateChart("categoryChart", "doughnut", chartData.sales_by_category, "Revenue");
}

function updateChart(canvasId, type, data, label) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    
    if (charts[canvasId]) {
        charts[canvasId].destroy();
    }
    
    const ctx = canvas.getContext("2d");
    
    const bgColors = [
        '#3b82f6',
        '#10b981',
        '#f59e0b',
        '#8b5cf6',
        '#ec4899',
        '#06b6d4',
        '#f97316',
        '#64748b'
    ];
    
    const isDonutOrPie = type === 'pie' || type === 'doughnut';
    
    charts[canvasId] = new Chart(ctx, {
        type: type,
        data: {
            labels: data.labels,
            datasets: [{
                label: label,
                data: data.data,
                backgroundColor: isDonutOrPie ? bgColors : 'rgba(59, 130, 246, 0.75)',
                borderColor: isDonutOrPie ? '#ffffff' : '#2563eb',
                borderWidth: isDonutOrPie ? 2 : 1,
                borderRadius: type === 'bar' ? 6 : 0,
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: type === 'doughnut' ? '65%' : 0,
            plugins: {
                legend: {
                    display: isDonutOrPie,
                    position: 'bottom',
                    labels: {
                        boxWidth: 12,
                        padding: 10,
                        font: { size: 11, weight: '600' }
                    }
                }
            },
            scales: isDonutOrPie ? {} : {
                y: {
                    beginAtZero: true,
                    grid: { color: '#f1f5f9' },
                    ticks: { font: { size: 11 } }
                },
                x: {
                    grid: { display: false },
                    ticks: { font: { size: 10 }, maxRotation: 45, minRotation: 0 }
                }
            }
        }
    });
}

function renderTable(tableData) {
    const cardList = document.getElementById("analyticsCardList");
    const tbody = document.getElementById("analyticsTableBody");
    
    if (tableData.length === 0) {
        const emptyMsg = `<div class="p-8 text-center bg-white rounded-2xl border border-gray-100 text-gray-500 text-sm">No data available for this period.</div>`;
        if (cardList) cardList.innerHTML = emptyMsg;
        if (tbody) tbody.innerHTML = `<tr><td colspan="11" class="text-center py-6 text-gray-500">No data available for this period.</td></tr>`;
        return;
    }
    
    // 1. Mobile Card List (div.space-y-3)
    if (cardList) {
        cardList.innerHTML = tableData.map((row) => {
            const imageTag = row.image 
                ? `<img src="${row.image}" alt="${row.name}" class="w-12 h-12 rounded-xl object-cover">` 
                : `<div class="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center text-gray-400 text-xs"><i class="fas fa-utensils"></i></div>`;
                
            const isHighMargin = row.margin_percent >= 30;
            const marginBadgeClass = isHighMargin
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-amber-50 text-amber-700 border-amber-200";
                
            const isOutOfStock = row.stock <= 0;
            const stockClass = isOutOfStock
                ? "text-rose-600 font-bold bg-rose-50 px-1.5 py-0.5 rounded text-[10px]"
                : row.stock <= 5
                ? "text-amber-600 font-semibold"
                : "text-gray-500 font-medium";
            const stockText = isOutOfStock ? "Out of stock" : `${row.stock} left`;
            
            const isActive = String(row.status || "").toLowerCase() === "active";
            const statusClass = isActive ? "text-emerald-600 bg-emerald-50" : "text-gray-500 bg-gray-100";

            return `
                <div class="bg-white p-3.5 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between gap-3 hover:shadow-md transition active:scale-[0.99]">
                    <!-- Left: Food Image + Item Name + Category Tag -->
                    <div class="flex items-center gap-3 min-w-0 flex-1">
                        <div class="w-12 h-12 rounded-xl flex-shrink-0 overflow-hidden shadow-xs">
                            ${imageTag}
                        </div>
                        <div class="min-w-0 flex-1">
                            <strong class="text-sm font-bold text-gray-900 block truncate leading-tight">${row.name}</strong>
                            <div class="flex items-center gap-1.5 mt-1 flex-wrap">
                                <span class="text-[11px] font-medium px-2 py-0.5 rounded-md bg-gray-100 text-gray-600 truncate max-w-[110px]">${row.category}</span>
                                <span class="text-xs font-bold text-gray-700">$${row.price.toFixed(2)}</span>
                                <span class="text-[10px] text-gray-400">(${row.sold} sold)</span>
                            </div>
                        </div>
                    </div>
                    
                    <!-- Right: Profit value in bold + Margin badge + Stock count + Status -->
                    <div class="text-right flex-shrink-0 flex flex-col items-end gap-1">
                        <div class="flex items-center gap-1.5 justify-end">
                            <strong class="text-sm font-black text-emerald-600">+$${row.profit.toFixed(2)}</strong>
                            <span class="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full border ${marginBadgeClass}">
                                ${row.margin_percent >= 0 ? '+' : ''}${row.margin_percent}%
                            </span>
                        </div>
                        <div class="flex items-center gap-1.5 justify-end text-[11px]">
                            <span class="${stockClass}">${stockText}</span>
                            <span class="text-[10px] font-bold px-1.5 py-0.5 rounded-full ${statusClass}">${row.status}</span>
                        </div>
                    </div>
                </div>
            `;
        }).join("");
    }
    
    // 2. Desktop Table Body
    if (tbody) {
        tbody.innerHTML = tableData.map((row, index) => {
            const image = row.image 
                ? `<img src="${row.image}" style="width:36px; height:36px; border-radius:8px; object-fit:cover;">` 
                : `<div style="width:36px; height:36px; border-radius:8px; background:#f3f4f6; display:flex; align-items:center; justify-content:center; font-size:12px; color:#9ca3af;"><i class="fas fa-utensils"></i></div>`;
                
            return `
                <tr class="hover:bg-gray-50/80 transition border-b border-gray-100">
                    <td class="p-3 text-xs text-gray-500 font-bold">${index + 1}</td>
                    <td class="p-3">
                        <div class="flex items-center gap-2.5">
                            ${image}
                            <strong class="text-xs font-bold text-gray-900">${row.name}</strong>
                        </div>
                    </td>
                    <td class="p-3 text-xs text-gray-600">${row.category}</td>
                    <td class="p-3 text-xs font-bold text-gray-800">$${row.price.toFixed(2)}</td>
                    <td class="p-3 text-xs font-semibold text-blue-600">${row.sold}</td>
                    <td class="p-3 text-xs font-bold text-gray-900">$${row.revenue.toFixed(2)}</td>
                    <td class="p-3 text-xs text-gray-500">$${row.cost.toFixed(2)}</td>
                    <td class="p-3 text-xs font-black text-emerald-600">+$${row.profit.toFixed(2)}</td>
                    <td class="p-3"><span class="inline-block text-[11px] font-extrabold px-2 py-0.5 rounded-full ${row.margin_percent >= 30 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}">${row.margin_percent >= 0 ? '+' : ''}${row.margin_percent}%</span></td>
                    <td class="p-3 text-xs font-bold ${row.stock <= 0 ? 'text-rose-600' : row.stock <= 5 ? 'text-amber-600' : 'text-gray-700'}">${row.stock}</td>
                    <td class="p-3 text-xs"><span class="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${String(row.status).toLowerCase() === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'}">${row.status}</span></td>
                </tr>
            `;
        }).join("");
    }
}
