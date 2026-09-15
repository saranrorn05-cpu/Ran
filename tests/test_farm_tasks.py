from __future__ import annotations

import mongomock
import pytest
from fastapi.testclient import TestClient

from app import app
from database.database import hash_password, now_iso


@pytest.fixture
def mock_farm_client(monkeypatch):
    mock_db = mongomock.MongoClient()["online_food_test"]
    monkeypatch.setattr("database.database.get_db", lambda: mock_db)
    monkeypatch.setattr("api.task_api.get_db", lambda: mock_db)
    monkeypatch.setattr("api.auth_api.get_db", lambda: mock_db)
    monkeypatch.setattr("api.security.get_db", lambda: mock_db)


    # Seed mock staff user
    staff_user = {
        "_id": "staff_001",
        "name": "Sokha Staff",
        "email": "sokha@farm.com",
        "password": hash_password("pass123"),
        "role_name": "Staff",
        "status": "Active",
        "assigned_farm_id": "farm001",
        "created_at": now_iso(),
    }
    mock_db.users.insert_one(staff_user)

    client = TestClient(app)
    # Login to obtain token
    res = client.post("/api/auth/login", json={"email": "sokha@farm.com", "password": "pass123"})
    assert res.status_code == 200, res.text
    token = res.json()["access_token"]
    client.headers["Authorization"] = f"Bearer {token}"
    return client, mock_db


def test_create_and_list_farm_tasks(mock_farm_client):
    client, mock_db = mock_farm_client

    payload = {
        "title": "Watering Nursery",
        "description": "Check nursery soil and water for 20 mins",
        "task_type": "Watering",
        "assigned_to": "staff_001",
        "farm_id": "farm001",
        "priority": "High",
        "status": "Pending",
    }
    create_res = client.post("/api/tasks", json=payload)
    assert create_res.status_code == 200, create_res.text
    created = create_res.json()["task"]
    assert created["title"] == "Watering Nursery"
    assert created["task_type"] == "Watering"
    task_id = created["_id"]

    # List tasks
    list_res = client.get("/api/tasks")
    assert list_res.status_code == 200
    assert len(list_res.json()["tasks"]) >= 1

    # Update status to In Progress
    patch_res = client.patch(f"/api/tasks/{task_id}/status", json={"status": "In Progress"})
    assert patch_res.status_code == 200
    assert patch_res.json()["task"]["status"] == "In Progress"

    # Update status to Completed
    done_res = client.patch(f"/api/tasks/{task_id}/status", json={"status": "Completed", "notes": "Completed smoothly"})
    assert done_res.status_code == 200
    assert done_res.json()["task"]["status"] == "Completed"
    assert done_res.json()["task"]["notes"] == "Completed smoothly"

    # Check my tasks endpoint
    my_res = client.get("/api/tasks/my")
    assert my_res.status_code == 200
    assert my_res.json()["stats"]["completed"] >= 1
