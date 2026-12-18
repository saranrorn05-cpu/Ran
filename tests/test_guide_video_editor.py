from copy import deepcopy

from fastapi import FastAPI, Header, HTTPException
from fastapi.testclient import TestClient

from api import guide_api
from api.security import get_current_user


def test_admin_edits_video_without_changing_lesson(monkeypatch):
    class Guides:
        def __init__(self):
            self.docs = {}

        def find(self, query):
            return self

        def sort(self, *args):
            return self

        def __iter__(self):
            return iter(self.docs.values())

        def find_one(self, query):
            return self.docs.get(str(query["$or"][0]["_id"]))

        def insert_one(self, doc):
            self.docs[doc["_id"]] = deepcopy(doc)

        def update_one(self, query, update):
            self.find_one(query).update(update["$set"])

    guides = Guides()
    monkeypatch.setattr(guide_api, "get_db", lambda: type("TestStore", (), {"guides": guides})())
    app = FastAPI()
    app.include_router(guide_api.guides_router)

    def fake_user(authorization: str | None = Header(default=None)):
        if authorization is None:
            raise HTTPException(status_code=401)
        return {"role_name": authorization.removeprefix("Bearer ")}

    app.dependency_overrides[get_current_user] = fake_user
    client = TestClient(app)
    admin = {"Authorization": "Bearer admin"}
    customer = {"Authorization": "Bearer customer"}
    listing = "/api/guides/admin/video-editor"
    assert client.get(listing).status_code == 401
    assert client.get(listing, headers=customer).status_code == 403
    rows = client.get(listing, headers=admin).json()["guides"]
    assert len(rows) == 30
    original = guide_api._bundled_lessons()[rows[0]["id"]]
    target = "/api/guides/" + original["id"] + "/video"
    payload = {"youtube_url": "https://youtu.be/-RFxpxknM20?t=2"}
    assert client.put(target, json=payload).status_code == 401
    assert client.put(target, headers=customer, json=payload).status_code == 403
    assert client.put(target, headers=admin, json={"youtube_url": "https://youtube.com.example/watch?v=-RFxpxknM20"}).status_code == 422
    assert client.put("/api/guides/not-existing/video", headers=admin, json=payload).status_code == 404
    assert client.put(target, headers=admin, json=payload).json()["video"]["id"] == "-RFxpxknM20"
    saved = client.get("/api/guides").json()["guides"][0]
    assert saved["content"] == original["content"]
    assert "video" not in saved
    assert client.get(target).status_code == 401
    assert client.get(target, headers=customer).json()["video"]["id"] == "-RFxpxknM20"
    payload = {"youtube_url": "https://www.youtube.com/watch?v=Mu9NvGz_AL8"}
    assert client.put(target, headers=admin, json=payload).json()["video"]["id"] == "Mu9NvGz_AL8"
    edited = client.put(target, headers=admin, json={"title": "Updated title", "summary": "New intro", "content": "New article"})
    assert edited.json()["lesson"]["content"] == "New article"
    assert client.get("/api/guides").json()["guides"][0]["title"] == "Updated title"
    assert len(guides.docs) == 1
