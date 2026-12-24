from unittest.mock import Mock

import pytest
from fastapi import HTTPException

from api import telegram_menu_api as bot


@pytest.fixture
def configured(monkeypatch):
    monkeypatch.setattr(bot, "TELEGRAM_ENABLED", True)
    monkeypatch.setattr(bot, "TELEGRAM_BOT_TOKEN", "test-token-not-real")
    monkeypatch.setattr(bot, "TELEGRAM_BOT_USERNAME", "KCStore_OrderBot")
    monkeypatch.setattr(bot, "WEBHOOK_SECRET", "test_secret_123456789")
    monkeypatch.setattr(bot, "PUBLIC_BASE_URL", "https://kc-stor.up.railway.app")
    send = Mock()
    monkeypatch.setattr(bot, "telegram_call", send)
    return send


def test_start_private_chat(configured):
    update = {"message": {"chat": {"type": "private", "id": 42}, "text": "/start"}}
    assert bot.receive_webhook(update, bot.WEBHOOK_SECRET) == {"ok": True}
    method, payload = configured.call_args.args
    assert method == "sendMessage"
    assert payload["chat_id"] == 42
    assert "K&amp;C Store" in payload["text"]
    links = [b["url"] for row in payload["reply_markup"]["inline_keyboard"] for b in row if "url" in b]
    assert payload["reply_markup"]["inline_keyboard"][0][0]["style"] == "success"
    assert payload["reply_markup"]["inline_keyboard"][1][0]["style"] == "primary"
    assert "ប្រភេទទំនិញ" in payload["text"]
    assert links == [
        "https://kc-stor.up.railway.app/",
        "https://kc-stor.up.railway.app/my-account.html",
        "https://kc-stor.up.railway.app/history.html",
        "https://kc-stor.up.railway.app/guides.html",
        "https://kc-stor.up.railway.app/contact.html",
    ]


def test_group_and_bad_secret_do_not_send(configured):
    group = {"message": {"chat": {"type": "supergroup", "id": -42}, "text": "/start"}}
    assert bot.receive_webhook(group, bot.WEBHOOK_SECRET) == {"ok": True}
    with pytest.raises(HTTPException) as err:
        bot.receive_webhook(group, "invalid")
    assert err.value.status_code == 403
    configured.assert_not_called()


def test_english_button(configured):
    update = {"callback_query": {"id": "query", "data": "menu_en", "message": {"message_id": 1, "chat": {"type": "private", "id": 42}}}}
    bot.receive_webhook(update, bot.WEBHOOK_SECRET)
    method, payload = configured.call_args.args
    assert method == "editMessageText"
    assert "Welcome to" in payload["text"]


def test_disabled_webhook(configured, monkeypatch):
    monkeypatch.setattr(bot, "WEBHOOK_SECRET", "")
    with pytest.raises(HTTPException) as err:
        bot.receive_webhook({}, "")
    assert err.value.status_code == 503
    configured.assert_not_called()


def test_register_only_matching_bot(configured):
    configured.return_value = {"username": "OtherBot"}
    bot.configure_menu()
    configured.assert_called_once_with("getMe", {})
    configured.reset_mock()
    configured.return_value = {"username": "KCStore_OrderBot"}
    bot.configure_menu()
    method, payload = configured.call_args.args
    assert method == "setWebhook"
    assert payload["secret_token"] == bot.WEBHOOK_SECRET
    assert payload["url"] == "https://kc-stor.up.railway.app/api/telegram/webhook"


def test_group_only_explicit_public_menu(configured):
    group = {"message": {"chat": {"type": "supergroup", "id": -42}, "text": "/menu@KCStore_OrderBot"}}
    assert bot.receive_webhook(group, bot.WEBHOOK_SECRET) == {"ok": True}
    method, payload = configured.call_args.args
    assert method == "sendMessage" and payload["chat_id"] == -42
    urls = [b["url"] for row in payload["reply_markup"]["inline_keyboard"] for b in row]
    assert "https://t.me/KCStore_OrderBot" in urls
    assert not any("my-account" in url for url in urls)
    configured.reset_mock()
    group["message"]["text"] = "/orders@KCStore_OrderBot"
    bot.receive_webhook(group, bot.WEBHOOK_SECRET)
    configured.assert_not_called()
