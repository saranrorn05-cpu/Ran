from fastapi import FastAPI, Header, HTTPException
from fastapi.testclient import TestClient

from api import guide_api
from api.security import get_current_user

ADMIN = {"Authorization": "admin"}
CUSTOMER = {"Authorization": "customer"}
EDITOR = "/api/guides/admin/video-editor"
DATA = {
    "title": "មេរៀនសាកល្បង", "content": "ខ្លឹមសារសាកល្បង",
    "category_type": "ដំណាំ", "youtube_url": "https://youtu.be/GYm3J2xEJxc",
}


def test_lesson_lifecycle(monkeypatch, mongo_db):
    monkeypatch.setattr(guide_api, "get_db", lambda: mongo_db)
    app = FastAPI()
    app.include_router(guide_api.guides_router)

    def user(authorization: str | None = Header(None)):
        if not authorization:
            raise HTTPException(401)
        return {"role_name": authorization, "name": "Test", "_id": "test"}

    app.dependency_overrides[get_current_user] = user
    client = TestClient(app)
    assert client.post(EDITOR, json=DATA).status_code == 401
    assert client.post(EDITOR, json=DATA, headers=CUSTOMER).status_code == 403
    assert client.post(EDITOR, json={**DATA, "title": " "}, headers=ADMIN).status_code == 422
    assert client.post(EDITOR, json={**DATA, "youtube_url": "https://example.org/test"}, headers=ADMIN).status_code == 422
    assert mongo_db.guides.count_documents({}) == 0
    response = client.post(EDITOR, json=DATA, headers=ADMIN)
    assert response.status_code == 201
    lesson = response.json()["lesson"]
    assert lesson["video"]["id"] == "GYm3J2xEJxc"
    guide = "/api/guides/" + lesson["id"]
    visibility = EDITOR + "/" + lesson["id"] + "/visibility"
    assert client.get(EDITOR, headers=ADMIN).json()["guides"][-1]["id"] == lesson["id"]
    assert "video" not in client.get(guide).json()["guide"]
    assert client.get(guide + "/video").status_code == 401
    assert client.get(guide + "/video", headers=CUSTOMER).json()["video"]["id"] == "GYm3J2xEJxc"
    assert client.put(guide + "/video", json={"title": "New"}, headers=CUSTOMER).status_code == 403
    assert client.put(guide, json={"title": "New"}, headers=CUSTOMER).status_code == 403
    assert client.delete(guide, headers=CUSTOMER).status_code == 403
    assert client.patch(visibility, json={"archived": True}, headers=CUSTOMER).status_code == 403
    assert client.put(guide + "/video", json={"title": "Edited", "youtube_url": ""}, headers=ADMIN).status_code == 200
    assert client.get(guide + "/video", headers=CUSTOMER).json()["video"] is None

    for lesson_id in (lesson["id"], "guide_crop_1"):
        path = EDITOR + "/" + lesson_id + "/visibility"
        assert client.patch(path, json={"archived": True}, headers=ADMIN).json()["status"] == "Archived"
        assert client.get("/api/guides/" + lesson_id).status_code == 404
        assert client.get("/api/guides/" + lesson_id + "/video", headers=CUSTOMER).status_code == 404
        listing = client.get("/api/guides").json()
        assert lesson_id in listing["archived_ids"]
        assert lesson_id not in {item["id"] for item in listing["guides"]}
        assert client.patch(path, json={"archived": False}, headers=ADMIN).json()["status"] == "Published"
        assert lesson_id in {item["id"] for item in client.get("/api/guides").json()["guides"]}
