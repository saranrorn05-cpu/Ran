"""Read-only public projection of K&C Store's proposed catalog."""
import html
import json
from pathlib import Path

from config import CUSTOMER_TEMPLATES_DIR

DATA = Path(__file__).resolve().parents[1] / "database" / "catalog_drafts"
GROUPS = (
    ("seeds", "គ្រាប់ពូជដំណាំ"),
    ("plants", "កូនឈើ ដំណាំ និងផ្កា"),
    ("animals", "ពូជសត្វចិញ្ចឹម"),
    ("fertilizers", "ជី និងសម្ភារៈកែលម្អដី"),
    ("supplies", "ឧបករណ៍កសិកម្ម និងសម្ភារៈថែទាំ"),
)


def render_catalog_preview():
    blocks = []
    total = 0
    for key, label in GROUPS:
        rows = json.loads((DATA / f"{key}.json").read_text(encoding="utf-8"))
        cards = []
        for row in rows:
            if row.get("status") != "draft" or row.get("checkout_enabled") is not False:
                continue
            name = html.escape(row["name"], quote=True)
            subgroup = html.escape(row["subgroup"], quote=True)
            cards.append(f"<li><h3>{name}</h3><p>{subgroup}</p><small>មិនទាន់បើកលក់</small></li>")
        total += len(cards)
        opened = " open" if key == "seeds" else ""
        blocks.append(f"<details{opened}><summary>{html.escape(label)} <span>{len(cards)} មុខ</span></summary><ul>{''.join(cards)}</ul></details>")
    page = (CUSTOMER_TEMPLATES_DIR / "catalog-preview.html").read_text(encoding="utf-8")
    return page.replace("{{TOTAL}}", str(total)).replace("{{GROUPS}}", "".join(blocks))
