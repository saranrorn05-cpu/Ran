// Preserve merchant uploads; replace only missing images and known demo URLs.
window.storeCatalogImages = (() => {
    const empty = "/static/images/catalog/placeholder.svg";
    const demos = [
        ["prod_fert_1", "1585314062340-f1a5a7c9328d", "urea"],
        ["prod_fert_3", "1592417817098-8f3d6910985c", "npk"],
        ["prod_live_2", "1555855722-a9f8263eb8a7", "muscovy-duckling"]
    ];
    const expanded = {"watermelon": "watermelon", "maize": "maize", "mung": "mung", "cucumber": "cucumber", "pumpkin": "pumpkin", "tomato": "tomato", "chicks": "chicks", "piglet": "piglet", "calf": "calf", "buffalo": "buffalo", "goat": "goat", "shrimp": "shrimp", "prawn": "prawn", "duck": "muscovy-duckling"};
    function source(item = {}) {
        const original = String(item.image || item.image_url || "").trim();
        const id = String(item.food_id || item.id || item._id || "");
        const expandedKey = id.startsWith("demo_agri_") ? id.slice(10) : "";
        if ((!original || original === empty) && Object.hasOwn(expanded, expandedKey)) {
            return "/static/images/catalog/" + expanded[expandedKey] + ".webp";
        }
        const demo = demos.find(([key, legacy]) => key === id || (original && original.includes("/photo-" + legacy)));
        if (demo && (!original || original.includes("/photo-" + demo[1]))) {
            return "/static/images/catalog/" + demo[2] + ".webp";
        }
        return original || empty;
    }
    return { source, empty };
})();
