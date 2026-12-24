"""Read-only public projection of K&C Store's proposed catalog."""
import html
import json
from pathlib import Path
from math import isfinite
from urllib.parse import quote

from config import CUSTOMER_TEMPLATES_DIR

DATA = Path(__file__).resolve().parents[1] / "database" / "catalog_drafts"
GROUPS = (
    ("seeds", "គ្រាប់ពូជដំណាំ"),
    ("plants", "កូនឈើ ដំណាំ និងផ្កា"),
    ("animals", "ពូជសត្វចិញ្ចឹម"),
    ("fertilizers", "ជី និងសម្ភារៈកែលម្អដី"),
    ("supplies", "ឧបករណ៍កសិកម្ម និងសម្ភារៈថែទាំ"),
)


def _image(url):
    if not isinstance(url, str) or not url.startswith(("/uploads/", "/static/", "https://")):
        return ""
    return f'<img loading="lazy" referrerpolicy="no-referrer" src="{html.escape(url)}" alt="">'


def render_catalog_preview(active_foods=(), *, include_reference_photos=False, include_drafts=True):
    active = []
    for row in active_foods:
        if row.get("status") != "Active" or not row.get("_id") or not row.get("name"):
            continue
        name = html.escape(str(row["name"]))
        href = "/food-detail.html?id=" + quote(str(row["_id"]), safe="")
        price = row.get("price")
        price_line = f'<p>${price:,.2f}</p>' if isinstance(price, (int, float)) and isfinite(price) and price >= 0 else ""
        active.append(f'<li data-sale><a href="{href}">{_image(row.get("image"))}<h3>{name}</h3></a>{price_line}</li>')
    count = len(active)
    live_ids = {str(row.get("_id")) for row in active_foods if row.get("status") == "Active"}
    blocks = [f'<details open><summary>ទំនិញកំពុងលក់ <span>{count} មុខ</span></summary><ul>{"".join(active)}</ul></details>'] if active else []
    if not include_drafts:
        page = (CUSTOMER_TEMPLATES_DIR / "catalog-preview.html").read_text(encoding="utf-8")
        page = page.replace("{{ACTIVE_COUNT}} មុខក្នុងបញ្ជីលក់ និង {{DRAFT_COUNT}} មុខមិនទាន់បើកលក់។", "{{ACTIVE_COUNT}} មុខក្នុងបញ្ជីលក់។")
        return page.replace("{{TOTAL}}", str(count)).replace("{{ACTIVE_COUNT}}", str(count)).replace("{{DRAFT_COUNT}}", "0").replace("{{GROUPS}}", "".join(blocks))
    photos = json.loads((DATA / "reference_photos.json").read_text(encoding="utf-8")) if include_reference_photos else {}
    total = 0
    for key, label in GROUPS:
        rows = json.loads((DATA / f"{key}.json").read_text(encoding="utf-8"))
        cards = []
        for row in rows:
            if (row.get("status") != "draft" or row.get("checkout_enabled") is not False
                    or "AG-" + row["sku"] in live_ids):
                continue
            name = html.escape(row["name"], quote=True)
            subgroup = html.escape(row["subgroup"], quote=True)
            picture = ""
            if photo := photos.get(row["sku"]):
                url, source, author, license_name, license_url = photo
                source, author, license_name, license_url = map(html.escape, (source, author, license_name, license_url))
                picture = (f'<figure>{_image(url)}<figcaption>រូបពីប្រភពខាងក្រៅ · មិនមែនរូបស្តុកហាង<br>'
                           f'<a href="{source}">{author}</a> · <a href="{license_url}">{license_name}</a></figcaption></figure>')
            cards.append(f"<li data-preview>{picture}<h3>{name}</h3><p>{subgroup}</p><small>មិនទាន់បើកលក់</small></li>")
        total += len(cards)
        opened = " open" if key == "seeds" and not count else ""
        blocks.append(f"<details{opened}><summary>{html.escape(label)} <span>{len(cards)} មុខ</span></summary><ul>{''.join(cards)}</ul></details>")
    page = (CUSTOMER_TEMPLATES_DIR / "catalog-preview.html").read_text(encoding="utf-8")
    return page.replace("{{TOTAL}}", str(total + count)).replace("{{ACTIVE_COUNT}}", str(count)).replace("{{DRAFT_COUNT}}", str(total)).replace("{{GROUPS}}", "".join(blocks))



def preview_grid_products(active_ids):
    """Only publish browse fields; never copy Admin inventory or pricing."""
    photos = json.loads((DATA / "reference_photos.json").read_text(encoding="utf-8"))
    categories = {"seeds": "agri_seed", "plants": "agri_plants", "animals": "agri_live",
                  "fertilizers": "agri_fert_pest", "supplies": "agri_supplies"}
    products = []
    for group, _ in GROUPS:
        for row in json.loads((DATA / f"{group}.json").read_text(encoding="utf-8")):
            live_id = "AG-" + row["sku"]
            if live_id in active_ids or row.get("status") != "draft" or row.get("checkout_enabled") is not False:
                continue
            products.append({"name": row["name"], "subgroup": row["subgroup"],
                             "group": categories[group], "category": row["category_id"],
                             "photo": photos.get(row["sku"])})
    return products
