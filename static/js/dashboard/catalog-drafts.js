(() => {
    "use strict";
    const byId = (id) => document.getElementById(id);
    async function start() {
        const status = byId("draft-status");
        try {
            const token = localStorage.getItem("of_access_token");
            if (!token) {
                status.textContent = "សូមចូលគណនី Admin ជាមុន។";
                return;
            }
            const r = await fetch("/api/admin/catalog-drafts", {
                headers: {Authorization: "Bearer " + token},
                cache: "no-store",
            });
            if (!r.ok) {
                status.textContent = r.status === 401 || r.status === 403
                    ? "មានតែ Admin ប៉ុណ្ណោះដែលអាចមើលបញ្ជីនេះ។" : "មិនអាចទាញបញ្ជីបាន។ សូមសាកម្តងទៀត។";
                return;
            }
            const {groups} = await r.json();
            let active = groups[0].id;
            const buttons = groups.map((g) => {
                const b = document.createElement("button");
                b.type = "button";
                b.textContent = g.label + " · " + g.items.length;
                b.addEventListener("click", () => { active = g.id; render(); });
                byId("tabs").append(b);
                return b;
            });
            function render() {
                const g = groups.find((entry) => entry.id === active);
                const q = byId("query").value.trim().toLocaleLowerCase();
                const rows = g.items.filter((item) =>
                    (item.name + " " + item.subgroup).toLocaleLowerCase().includes(q));
                buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(groups[i].id === active)));
                byId("draft-heading").textContent = g.label;
                byId("summary").textContent = rows.length + " / " + g.items.length + " មុខ";
                const cards = rows.map((row) => {
                    const item = document.createElement("li");
                    const name = document.createElement("strong");
                    name.textContent = row.name;
                    const meta = document.createElement("small");
                    meta.textContent = row.subgroup + " · តម្លៃ/ស្តុកមិនទាន់បញ្ជាក់";
                    const seller = document.createElement("small");
                    seller.textContent = row.seller && row.merchant_id
                        ? "អ្នកលក់៖ " + row.seller + " · លេខសម្គាល់ហាង៖ " + row.merchant_id
                        : "អ្នកលក់៖ មិនទាន់ផ្ទៀងផ្ទាត់";
                    item.append(name, meta, seller);
                    if (row.scope?.includes("មិនទាន់បញ្ជាក់អ្នកលក់")) {
                        const scope = document.createElement("small");
                        scope.textContent = row.scope;
                        item.append(scope);
                    }
                    return item;
                });
                byId("products").replaceChildren(...cards);
            }
            byId("query").addEventListener("input", render);
            byId("draft-content").hidden = false;
            status.hidden = true;
            render();
        } catch {
            status.textContent = "មិនអាចទាញបញ្ជីបាន។ សូមសាកម្តងទៀត។";
        }
    }
    start();
})();
