"use strict";
(function (global) {
    const normalize = (value) => String(value ?? "").normalize("NFKC")
        .replace(/[\u200B-\u200D\uFEFF]/g, "").toLowerCase().trim();
    const compact = (value) => normalize(value).replace(/\s+/g, "");
    function nameScore(name, query) {
        const target = normalize(name);
        if (!target || !query) return Infinity;
        if (target === query) return 0;
        if (target.startsWith(query)) return 1;
        if (target.includes(query)) return 2;
        const flat = compact(target), flatQuery = compact(query);
        if (flat.startsWith(flatQuery)) return 3;
        if (flat.includes(flatQuery)) return 4;
        if (query.split(/\s+/).every((word) => target.includes(word))) return 5;
        return Infinity;
    }
    function scoreProduct(product, query) {
        const normalized = normalize(query);
        return Math.min(...[product.name, product.name_en, product.english_name, global.KCStoreLanguage?.productName(product.name, "en"), global.KCStoreLanguage?.productName(product.name, "km")]
            .map((name) => nameScore(name, normalized)));
    }
    function suggest(products, query, limit = 8) {
        const q = normalize(query);
        if (!q) return [];
        const matches = [];
        const seen = new Set();
        for (const product of products || []) {
            const id = String(product.id ?? product._id ?? "");
            if (!id || !product.name || (product.status && normalize(product.status) !== "active") || seen.has(id)) continue;
            const score = scoreProduct(product, q);
            if (!Number.isFinite(score)) continue;
            seen.add(id);
            matches.push({ product, id, score });
        }
        return matches.sort((a, b) => a.score - b.score ||
            normalize(a.product.name).length - normalize(b.product.name).length ||
            String(a.product.name).localeCompare(String(b.product.name)))
            .slice(0, limit);
    }
    function bind({ input, panel, options, status, getProducts, isLoading, onSearch }) {
        if (!input || !panel || !options || !status) return null;
        let active = -1;
        let focused = document.activeElement === input;
        let dismissed = false;
        let rows = [];
        function close() {
            panel.hidden = true;
            input.setAttribute("aria-expanded", "false");
            input.removeAttribute("aria-activedescendant");
            active = -1;
        }
        function choose(index) {
            const row = rows[index];
            if (!row) return;
            dismissed = true;
            close();
            global.location.href = "/food-detail.html?id=" + encodeURIComponent(row.id);
        }
        function highlight(index) {
            active = index;
            for (const [i, child] of Array.from(options.children).entries()) {
                child.setAttribute("aria-selected", String(i === active));
            }
            const selected = options.children[active];
            if (selected) {
                input.setAttribute("aria-activedescendant", selected.id);
                selected.scrollIntoView({ block: "nearest" });
            } else input.removeAttribute("aria-activedescendant");
        }
        function refresh() {
            const query = input.value;
            if (!focused || dismissed || !normalize(query)) { close(); return; }
            rows = suggest(getProducts(), query);
            options.replaceChildren();
            active = -1;
            input.removeAttribute("aria-activedescendant");
            for (const [index, row] of rows.entries()) {
                const link = document.createElement("a");
                link.id = "product-search-option-" + index;
                link.className = "product-search-option";
                link.href = "/food-detail.html?id=" + encodeURIComponent(row.id);
                link.setAttribute("role", "option");
                link.setAttribute("aria-selected", "false");
                link.tabIndex = -1;
                const icon = document.createElement("span");
                icon.className = "product-search-icon";
                icon.setAttribute("aria-hidden", "true");
                icon.textContent = "\u2315";
                const name = document.createElement("span");
                name.className = "product-search-name";
                name.textContent = row.product.name;
                link.append(icon, name);
                const price = Number(row.product.price);
                if (row.product.price != null && Number.isFinite(price) && price > 0) {
                    const money = document.createElement("span");
                    money.className = "product-search-price";
                    money.textContent = "$" + price.toFixed(2);
                    link.append(money);
                }
                options.append(link);
            }
            status.textContent = rows.length ? "ទំនិញស្រដៀង" :
                (isLoading() ? "កំពុងទាញបញ្ជីទំនិញ..." : "រកមិនឃើញឈ្មោះទំនិញស្រដៀងទេ");
            panel.hidden = false;
            input.setAttribute("aria-expanded", "true");
        }
        input.addEventListener("focus", () => { focused = true; dismissed = false; refresh(); });
        input.addEventListener("input", () => { focused = true; dismissed = false; refresh(); });
        input.addEventListener("compositionend", () => { dismissed = false; refresh(); });
        input.addEventListener("keydown", (event) => {
            if (event.isComposing || event.keyCode === 229) return;
            if (event.key === "Escape" || event.key === "Tab") {
                dismissed = true; close(); return;
            }
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                if (panel.hidden) { dismissed = false; refresh(); }
                if (!rows.length || panel.hidden) return;
                event.preventDefault();
                const step = event.key === "ArrowDown" ? 1 : -1;
                highlight(active === -1 ? (step === 1 ? 0 : rows.length - 1) :
                    (active + step + rows.length) % rows.length);
            } else if (event.key === "Enter") {
                event.preventDefault();
                if (!panel.hidden && active >= 0) choose(active);
                else { dismissed = true; close(); onSearch?.(); }
            }
        });
        document.addEventListener("pointerdown", (event) => {
            if (event.target === input || panel.contains(event.target)) return;
            focused = false; dismissed = true; close();
        });
        input.addEventListener("blur", (event) => {
            if (event.relatedTarget && panel.contains(event.relatedTarget)) return;
            // The pointer handler closes outside taps; keep the list during a result tap.
            focused = false;
        });
        if (focused) refresh();
        return { refresh, close };
    }
    global.KCCatalogSearch = { suggest, scoreProduct, bind };
})(typeof window !== "undefined" ? window : globalThis);
