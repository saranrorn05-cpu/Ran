from pathlib import Path

from api.food_api import _EQUIPMENT_ILLUSTRATION_IDS, _show_equipment_illustration


def test_only_matching_missing_equipment_gets_labeled_art():
    asset_root = Path(__file__).resolve().parents[1] / "static/images/equipment-illustrations"
    assert len(_EQUIPMENT_ILLUSTRATION_IDS) == 18
    assert len(set(_EQUIPMENT_ILLUSTRATION_IDS.values())) == 18
    for id, key in _EQUIPMENT_ILLUSTRATION_IDS.items():
        asset = asset_root / (key + ".webp")
        assert asset.is_file()
        assert asset.read_bytes()[8:12] == b"WEBP"
        p = {"_id": id, "status": "Active", "price": 6, "stock": 50, "detail": "existing detail"}
        _show_equipment_illustration(p)
        assert p["image"] == p["image_url"] == "/static/images/equipment-illustrations/" + key + ".webp"
        assert "existing detail" in p["detail"]
        assert "មិនមែនរូបទំនិញពិត" in p["detail"] and "មិនមែនរូបទំនិញពិត" in p["description"]
        assert (p["price"], p["stock"]) == (6, 50)
        for fixture in [
            {"_id": id, "status": "Inactive"},
            {"_id": id, "status": "Active", "image": "/uploads/new.jpg"},
            {"_id": id, "status": "Active", "image_url": "/uploads/new.jpg"},
            {"_id": "AG-DRAFT-SEED-ROMAINE", "status": "Active"},
        ]:
            before = fixture.copy()
            _show_equipment_illustration(fixture)
            assert before == fixture
