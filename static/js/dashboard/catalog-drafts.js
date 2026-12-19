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
            const dialog = byId("draft-editor");
            const form = byId("draft-form");
            const save = byId("edit-save");
            const feedback = byId("edit-status");
            let editing;
            function edit(row) {
                editing = row;
                byId("edit-name").value = row.name;
                byId("edit-price").value = row.price_usd ?? "";
                byId("edit-stock").value = row.stock_on_hand ?? "";
                byId("edit-current").textContent = "ស្តុកពិតបច្ចុប្បន្ន៖ "
                    + (row.stock_on_hand ?? "មិនទាន់កំណត់") + " · លេខសាក៖ " + row.sample_stock;
                feedback.textContent = "";
                dialog.showModal();
            }
            byId("edit-cancel").addEventListener("click", () => { if (!save.disabled) dialog.close(); });
            dialog.addEventListener("cancel", (e) => { if (save.disabled) e.preventDefault(); });
            form.addEventListener("submit", async (event) => {
                event.preventDefault();
                if (save.disabled || !editing) return;
                const row = editing;
                const readNum = (id) => byId(id).value === "" ? null : byId(id).valueAsNumber;
                save.disabled = true;
                feedback.textContent = "កំពុងរក្សាទុក…";
                try {
                    const response = await fetch("/api/admin/catalog-drafts/" + encodeURIComponent(row.sku), {
                        method: "PUT",
                        headers: {Authorization: "Bearer " + token, "Content-Type": "application/json"},
                        body: JSON.stringify({
                            name: byId("edit-name").value.trim(),
                            price_usd: readNum("edit-price"),
                            stock_on_hand: readNum("edit-stock"),
                        }),
                    });
                    if (!response.ok) throw new Error("save failed");
                    Object.assign(row, (await response.json()).item);
                    dialog.close();
                    render();
                    byId("summary").append(" · បានរក្សាទុក");
                } catch {
                    feedback.textContent = "រក្សាទុកមិនបាន។ សូមពិនិត្យព័ត៌មាន ឬចូលគណនី Admin ម្តងទៀត។";
                } finally {
                    save.disabled = false;
                }
            });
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
                    meta.textContent = row.subgroup + " · មិនទាន់បើកលក់";
                    const details = document.createElement("small");
                    details.textContent = "តម្លៃ៖ " + (row.price_usd == null ? "មិនទាន់កំណត់" : "$" + row.price_usd.toFixed(2))
                        + " · ស្តុកពិត៖ " + (row.stock_on_hand ?? "មិនទាន់កំណត់");
                    const sample = document.createElement("small");
                    sample.textContent = "លេខសាក៖ " + row.sample_stock + " · អ្នកលក់៖ " + row.seller;
                    const button = document.createElement("button");
                    button.type = "button";
                    button.textContent = "កែ";
                    button.setAttribute("aria-label", "កែ " + row.name);
                    button.addEventListener("click", () => edit(row));
                    item.append(name, meta, details, sample, button);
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
