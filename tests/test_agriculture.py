from __future__ import annotations

import mongomock
import pytest
from fastapi.testclient import TestClient

from app import app
from database.database import hash_password, now_iso


@pytest.fixture
def mock_ag_client(monkeypatch):
    mock_db = mongomock.MongoClient()["online_food_test"]
    monkeypatch.setattr("database.database.get_db", lambda: mock_db)
    monkeypatch.setattr("api.food_api.get_db", lambda: mock_db)
    monkeypatch.setattr("api.guide_api.get_db", lambda: mock_db)
    monkeypatch.setattr("api.auth_api.get_db", lambda: mock_db)
    monkeypatch.setattr("api.security.get_db", lambda: mock_db)

    # Seed mock admin / manager user
    manager_user = {
        "_id": "manager_001",
        "name": "Farm Manager",
        "email": "manager@farm.com",
        "password": hash_password("pass123"),
        "role_name": "Farm Manager",
        "status": "Active",
        "created_at": now_iso(),
    }
    mock_db.users.insert_one(manager_user)

    client = TestClient(app)
    # Login
    res = client.post("/api/auth/login", json={"email": "manager@farm.com", "password": "pass123"})
    assert res.status_code == 200, res.text
    token = res.json()["access_token"]
    client.headers["Authorization"] = f"Bearer {token}"
    return client, mock_db


def test_agricultural_food_attributes(mock_ag_client):
    client, mock_db = mock_ag_client

    # Create category
    mock_db.categories.insert_one({"_id": "cat_fert", "name": "ជីកសិកម្ម", "status": "Active"})

    payload = {
        "category_id": "cat_fert",
        "name": "ជីអ៊ុយរ៉េ 46-0-0",
        "description": "ជីអាសូតកំហាប់ខ្ពស់",
        "price": 32.0,
        "stock": 150,
        "unit_type": "បាវ",
        "usage_instructions": "ប្រើប្រាស់ 100kg ក្នុងមួយហិកតា",
        "safety_warnings": "រក្សាទុកកន្លែងស្ងួត ជៀសវាងកម្តៅថ្ងៃខ្លាំង",
    }
    res = client.post("/api/foods", json=payload)
    assert res.status_code == 200, res.text
    created = res.json()["food"]
    assert created["unit_type"] == "បាវ"
    assert created["usage_instructions"] == "ប្រើប្រាស់ 100kg ក្នុងមួយហិកតា"
    assert created["safety_warnings"] == "រក្សាទុកកន្លែងស្ងួត ជៀសវាងកម្តៅថ្ងៃខ្លាំង"

    # List foods
    list_res = client.get("/api/foods")
    assert list_res.status_code == 200
    foods = list_res.json()["foods"]
    assert len(foods) >= 1
    target = next(f for f in foods if f["name"] == "ជីអ៊ុយរ៉េ 46-0-0")
    assert target["unit_type"] == "បាវ"


def test_farming_guides_crud(mock_ag_client):
    client, mock_db = mock_ag_client

    guide_payload = {
        "title": "បច្ចេកទេសដាំដំណាំពោតផ្អែម",
        "category_type": "ដំណាំ",
        "summary": "ការជ្រើសរើសពូជ និងការថែទាំពោត",
        "content": "១. ការជ្រើសរើសដី...\n២. ការស្រោចទឹក...",
        "care_guidelines": ["ដាំចន្លោះជួរ ៧៥ សង់ទីម៉ែត្រ", "ស្រោចទឹកឱ្យជោកពេលព្រឹក"],
        "tags": ["ពោត", "ដំណាំ"],
    }
    res = client.post("/api/guides", json=guide_payload)
    assert res.status_code == 200, res.text
    created = res.json()["guide"]
    assert created["title"] == "បច្ចេកទេសដាំដំណាំពោតផ្អែម"
    assert created["category_type"] == "ដំណាំ"
    assert len(created["care_guidelines"]) == 2
    guide_id = created["id"]

    # Retrieve by ID
    get_res = client.get(f"/api/guides/{guide_id}")
    assert get_res.status_code == 200
    assert get_res.json()["guide"]["title"] == "បច្ចេកទេសដាំដំណាំពោតផ្អែម"

    # Filter by category
    filter_res = client.get("/api/guides?category_type=ដំណាំ")
    assert filter_res.status_code == 200
    assert len(filter_res.json()["guides"]) >= 1

    # Filter with non-matching category
    empty_res = client.get("/api/guides?category_type=សត្វ")
    assert empty_res.status_code == 200
    assert len(empty_res.json()["guides"]) == 0

