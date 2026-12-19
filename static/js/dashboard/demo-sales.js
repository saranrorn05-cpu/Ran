(() => {
    "use strict";

    const byId = (id) => document.getElementById(id);
    const status = byId("demo-status");
    const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
    const count = new Intl.NumberFormat("en-US");
    const money = (cents) => usd.format(cents / 100);
    const label = (month) => `${month.period}${month.is_current_month ? " *" : ""}`;

    function element(tag, text, className) {
        const node = document.createElement(tag);
        if (text != null) node.textContent = text;
        if (className) node.className = className;
        return node;
    }

    function downloadCsv(months) {
        const rows = [
            ["DEMO ONLY - NOT ACTUAL SALES OR REVENUE"],
            ["Timezone: Asia/Phnom_Penh", "Currency: USD"],
            ["Month", "Sample Orders", "Sample Units", "Sample Sales USD", "Sample Average Order USD", "Current Month"],
            ...months.map((m) => [
                m.period, m.orders, m.units, (m.sales_cents / 100).toFixed(2),
                (m.orders ? m.sales_cents / 100 / m.orders : 0).toFixed(2),
                m.is_current_month ? "Yes" : "No",
            ]),
        ];
        const url = URL.createObjectURL(new Blob(
            ["\ufeff", rows.map((row) => row.join(",")).join("\r\n")],
            { type: "text/csv;charset=utf-8" },
        ));
        const link = element("a");
        link.href = url;
        link.download = `DEMO-kc-store-sales-${months[0].period}-to-${months.at(-1).period}.csv`;
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
    }

    function render(months) {
        const total = (key) => months.reduce((sum, month) => sum + month[key], 0);
        const sales = total("sales_cents");
        const orders = total("orders");
        byId("demo-period").textContent = `${months[0].period} ដល់ ${months.at(-1).period} · ម៉ោងកម្ពុជា`;
        byId("demo-sales-total").textContent = money(sales);
        byId("demo-order-total").textContent = count.format(orders);
        byId("demo-unit-total").textContent = count.format(total("units"));
        byId("demo-average").textContent = money(orders ? sales / orders : 0);
        const max = Math.max(1, ...months.map((month) => month.sales_cents));
        for (const month of months) {
            const chartRow = element("div", null, `demo-bar-row${month.is_current_month ? " demo-current" : ""}`);
            const track = element("span", null, "demo-track");
            const bar = element("span", null, "demo-bar");
            bar.style.width = `${month.sales_cents * 100 / max}%`;
            track.append(bar);
            chartRow.append(element("span", label(month)), track, element("span", money(month.sales_cents)));
            byId("demo-chart").append(chartRow);
            const row = element("tr");
            const monthCell = element("th", label(month));
            monthCell.scope = "row";
            monthCell.style.textAlign = "left";
            row.append(monthCell, ...[
                count.format(month.orders), count.format(month.units), money(month.sales_cents),
                money(month.orders ? month.sales_cents / month.orders : 0),
            ].map((text) => element("td", text)));
            byId("demo-table").append(row);
        }
        byId("demo-export").addEventListener("click", () => downloadCsv(months));
        byId("demo-export").hidden = false;
        byId("demo-content").hidden = false;
        status.hidden = true;
    }

    async function load() {
        try {
            const token = localStorage.getItem("of_access_token");
            const response = await fetch("/api/reports/demo-sales", {
                cache: "no-store",
                headers: token ? { Authorization: `Bearer ${token}` } : {},
            });
            if (response.status === 401) {
                const login = element("a", "ចូលគណនី Admin");
                login.href = "/login?next=%2Fdashboard%2Freports%2Fdemo-sales";
                status.replaceChildren("សូម ", login, " ដើម្បីមើលរបាយការណ៍គំរូ។");
                return;
            }
            if (response.status === 403) {
                status.textContent = "របាយការណ៍គំរូនេះសម្រាប់ Admin ប៉ុណ្ណោះ។";
                return;
            }
            if (!response.ok) throw new Error("Report could not be loaded");
            const result = await response.json();
            if (result.is_demo !== true || result.months?.length !== 6) throw new Error("Expected six demo months");
            render(result.months);
        } catch {
            status.textContent = "មិនអាចផ្ទុករបាយការណ៍គំរូបានទេ។ សូមផ្ទុកទំព័រឡើងវិញ។";
        }
    }

    load();
})();
