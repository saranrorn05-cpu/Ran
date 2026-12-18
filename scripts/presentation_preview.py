"""Read-only, localhost-only preview. Never connects to MySQL or accepts payment."""
from __future__ import annotations

import json
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
os.chdir(ROOT)
from importlib.util import module_from_spec, spec_from_file_location
spec = spec_from_file_location("demo_catalog", ROOT / "database/seed_catalog_expansion.py")
catalog = module_from_spec(spec)
spec.loader.exec_module(catalog)
FOODS = [
    dict(id="demo_agri_" + key, category_id=cat, name=name, price=price, stock=stock, unit_type=unit,
         description="ទំនិញគំរូ · " + details, image=image, status="Active")
    for key, cat, name, price, stock, unit, details, image in catalog.PRODUCTS
]
FOODS[0:0] = [
    dict(id="prod_fert_1", category_id="cat_fert", name="ជីអ៊ុយរ៉េ", price=32, stock=150, unit_type="បាវ", image="/static/images/catalog/urea.webp"),
    dict(id="prod_fert_3", category_id="cat_fert", name="ជី NPK", price=38, stock=120, unit_type="បាវ", image="/static/images/catalog/npk.webp"),
]
CATS = [{"id": key, "name": name} for key, name in dict(catalog.CATEGORIES, cat_fert="ជីកសិកម្ម").items()]
PRIVATE_IMAGE = ROOT / "private-demo/khqr.png"
VIEWS = {"/": "index.html", "/checkout.html": "checkout.html", "/guides.html": "guides.html", "/food-detail.html": "food-detail.html"}
BOOTSTRAP = r'''<script>
localStorage.setItem("of_user", JSON.stringify({id:"local-preview",name:"Demo Customer",role_name:"customer"}));
localStorage.setItem("of_access_token", "local-demo-no-server");
if (location.pathname === "/checkout.html" && localStorage.getItem("of_cart") === null) {
    localStorage.setItem("of_cart",JSON.stringify([
       {food_id:"prod_fert_3",food_name:"ជី NPK",price:38,qty:1,stock:120,image:"/static/images/catalog/npk.webp"}
    ]));
}
</script>'''
PRESENTATION = r'''<script>
(() => {
    const notice = document.createElement("p");
    notice.textContent = "កំណែបទបង្ហាញប៉ុណ្ណោះ · មិនផ្ញើការបញ្ជាទិញ ឬទទួលការទូទាត់";
    notice.style.cssText = "margin:0;padding:10px;text-align:center;background:#fff4c2;color:#713f12;font-weight:bold";
    document.body.prepend(notice);
    const form = document.getElementById("checkoutForm");
    if (!form) return;
    form.addEventListener("submit", e => { e.preventDefault(); e.stopImmediatePropagation(); }, true);
    const submit = document.getElementById("buyCartNowBtn");
    submit.disabled = true;
    submit.textContent = "មិនអាចទូទាត់ក្នុងកំណែបទបង្ហាញ";
    const options = form.querySelector(".payment-choice");
    const panel = document.createElement("section");
    panel.hidden = true;
    panel.style.cssText = "padding:16px;margin:12px 0;border:1px solid #e5e7eb;background:white;border-radius:12px";
    panel.innerHTML = '<strong>ABA KHQR · សម្រាប់បទបង្ហាញ</strong><p>នេះជារូប QR គណនីពិត។ កុំស្កេនដើម្បីបង់ប្រាក់ក្នុងពេលសាកល្បង។</p>';
    options.after(panel);
    const update = () => {
        panel.hidden = form.querySelector('input[name="payment_timing"]:checked')?.value !== "now";
        if (!panel.hidden && !panel.querySelector("img")) {
            const img = document.createElement("img");
            img.src = "/presentation-khqr.png";
            img.alt = "ABA KHQR ដែលម្ចាស់គម្រោងផ្ដល់";
            img.width = 235;
            img.height = 235;
            img.style.cssText = "display:block;max-width:100%;height:auto;margin-top:12px";
            img.onerror = () => img.replaceWith(document.createTextNode("រកមិនឃើញឯកសារ QR ឯកជន។"));
            panel.append(img);
        }
    };
    options.addEventListener("change", update);
    update();
})();
</script>'''

class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def body(self, data, kind):
        self.send_response(200)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.headers.get("Host") not in {"127.0.0.1:8011", "localhost:8011"}:
            return self.send_error(403)
        path = urlparse(self.path).path
        if path == "/presentation-khqr.png":
            if not PRIVATE_IMAGE.is_file():
                return self.send_error(404)
            return self.body(PRIVATE_IMAGE.read_bytes(), "image/png")
        if path in VIEWS:
            page = (ROOT / "templates/customer" / VIEWS[path]).read_text(encoding="utf-8")
            return self.body(page.replace("</head>", BOOTSTRAP + "</head>").replace("</body>", PRESENTATION + "</body>").encode(), "text/html; charset=utf-8")
        if path.startswith("/api/"):
            data = {"success": True}
            if path == "/api/foods": data["foods"] = FOODS
            elif path.startswith("/api/foods/"): data["food"] = next((food for food in FOODS if food["id"] == path.split("/")[-1]), None)
            elif path == "/api/categories": data["categories"] = CATS
            elif path == "/api/guides": data["guides"] = []
            elif path == "/api/customer-state/local-preview": data.update(cart=[], favorites=[])
            elif path == "/api/notifications": data["notifications"] = []
            elif path == "/api/orders/user/local-preview": data["orders"] = []
            elif path == "/api/users/local-preview/wallet": data["wallet"] = {}
            elif path == "/api/settings/public": data["settings"] = {}
            elif path == "/api/banners/public": data["banners"] = []
            else: return self.send_error(404)
            return self.body(json.dumps(data, ensure_ascii=False).encode(), "application/json; charset=utf-8")
        target = Path(self.translate_path(self.path)).resolve()
        if not target.is_relative_to(ROOT / "static") or not target.is_file():
            return self.send_error(404)
        return super().do_GET()

    def do_PUT(self):
        if urlparse(self.path).path in ("/api/customer-state/local-preview/cart", "/api/customer-state/local-preview/favorites"):
            return self.body(b'{"success":true}', "application/json")
        self.send_error(405)

    def do_POST(self):
        self.send_error(405, "Presentation mode: no transactions")

if __name__ == "__main__":
    print("K&C Stor local review: http://127.0.0.1:8011/", flush=True)
    ThreadingHTTPServer(("127.0.0.1", 8011), Handler).serve_forever()
