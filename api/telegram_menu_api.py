"""Opt-in Telegram customer menu. No customer or payment data is exposed."""
from __future__ import annotations

import hmac
import html
import json
import logging
import os
import re
import urllib.request
import urllib.error
from typing import Any
from pathlib import Path
from urllib.parse import urlparse

from fastapi import APIRouter, Header, HTTPException
from utils.telegram_shop_assistant import answer as shop_answer
from utils import telegram_voice as voice_service
from api import telegram_admin_api as admin_reports

from config import (
    PUBLIC_BASE_URL, TELEGRAM_BOT_TOKEN, TELEGRAM_BOT_USERNAME, TELEGRAM_ENABLED,
)

router = APIRouter(prefix="/api/telegram", tags=["telegram"])
logger = logging.getLogger(__name__)
WEBHOOK_SECRET = os.getenv("TELEGRAM_WEBHOOK_SECRET", "").strip()
WEBHOOK_PATH = "/api/telegram/webhook"


def public_store_url() -> str:
    base = PUBLIC_BASE_URL.rstrip("/")
    if urlparse(base).scheme != "https":
        domain = os.getenv("RAILWAY_PUBLIC_DOMAIN", "").strip()
        base = f"https://{domain}" if domain else ""
    parsed = urlparse(base)
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
        return ""
    return base


def menu_configured() -> bool:
    return bool(
        TELEGRAM_ENABLED and TELEGRAM_BOT_TOKEN and TELEGRAM_BOT_USERNAME
        and re.fullmatch(r"[A-Za-z0-9_-]{16,256}", WEBHOOK_SECRET)
        and public_store_url()
    )


def telegram_call(method: str, payload: dict[str, Any]) -> Any:
    # Never put the bot token or raw API response in logs/errors.
    request = urllib.request.Request(
        f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/{method}",
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=8) as response:
            result = json.load(response)
        if not result.get("ok"):
            raise RuntimeError("Telegram API rejected request")
        return result.get("result")
    except urllib.error.HTTPError as exc:
        raise RuntimeError(f"Telegram API {method} failed (HTTP {exc.code})") from None
    except Exception as exc:
        raise RuntimeError(f"Telegram API {method} failed ({type(exc).__name__})") from None


COMMANDS = [
    {"command": "start", "description": "ម៉ឺនុយដើម · Main menu"},
    {"command": "menu", "description": "បង្ហាញម៉ឺនុយ · Show menu"},
    {"command": "shop", "description": "ទិញទំនិញ · Shop"},
    {"command": "voice", "description": "សួរជាសំឡេង · Voice question"},
    {"command": "payment", "description": "ការទូទាត់ · Payments"},
    {"command": "search", "description": "ស្វែងរកទំនិញ · Search stock"},
    {"command": "invoice", "description": "វិក្កយបត្រ · My invoices"},
    {"command": "orders", "description": "ការបញ្ជាទិញ · My orders"},
    {"command": "contact", "description": "ទំនាក់ទំនង · Contact"},
    {"command": "sales", "description": "លក់ថ្ងៃនេះ · Admin only"},
    {"command": "stock", "description": "ស្តុកទំនិញ · Admin only"},
    {"command": "expiry", "description": "ផុតកំណត់ និងខាតបង់ · Admin only"},
    {"command": "analysis", "description": "វិភាគហាង · Admin only"},
    {"command": "help", "description": "ជំនួយ · Help"},
    {"command": "english", "description": "English menu"},
    {"command": "khmer", "description": "ភាសាខ្មែរ"},
]


def keyboard(base: str, english: bool = False) -> dict[str, Any]:
    labels = (
        ["🛒 Shop now", "📦 My orders", "📚 Farming lessons", "☎️ Contact us"]
        if english else
        ["🛒 ទិញទំនិញ", "📦 ការបញ្ជាទិញរបស់ខ្ញុំ", "📚 មេរៀនកសិកម្ម", "☎️ ទំនាក់ទំនង"]
    )
    return {"inline_keyboard": [
        [{"text": "🛍 Open Store" if english else "🛍 បើកហាង", "web_app": {"url": base + "/"}, "style": "success"}],
        [{"text": "💳 Payment" if english else "💳 ការទូទាត់", "callback_data": "payment_en" if english else "payment_km", "style": "primary"}],
        [{"text": labels[0], "url": base + "/"}],
        [{"text": labels[1], "url": base + "/my-account.html", "style": "primary"}],
        [{"text": "🧾 My invoices" if english else "🧾 វិក្កយបត្ររបស់ខ្ញុំ", "url": base + "/history.html"}],
        [{"text": labels[2], "url": base + "/guides.html"},
         {"text": labels[3], "url": base + "/contact.html"}],
        [{"text": "🇰🇭 ខ្មែរ", "callback_data": "menu_km"},
         {"text": "🇬🇧 English", "callback_data": "menu_en"}],
    ]}


def menu_message(base: str, english: bool = False, command: str = "/start") -> tuple[str, dict[str, Any]]:
    if english:
        text = (
            "🌿 <b>K&amp;C Store</b>\n"
            "<i>Welcome to your food &amp; farming marketplace.</i>\n\n"
            "🛍 <b>Explore our store</b>\n"
            "🌱 Seeds, plants &amp; fertilizers\n"
            "🐓 Livestock &amp; farm equipment\n"
            "🍽 Food &amp; drinks\n\n"
            "🔎 Type a product name to check price and stock.\n"
            "📦 Shop and view your orders on our website.\n"
            "☎️ Customer support: <b>087 515 222</b>\n\n"
            "👇 <b>Where would you like to go?</b>"
        )
    else:
        intro = "🌿 <b>K&amp;C Store</b>\n<i>សូមស្វាគមន៍មកកាន់ទីផ្សារកសិកម្ម និងម្ហូបអាហារ</i>"
        if command == "/orders":
            intro = "📦 <b>ការបញ្ជាទិញរបស់ខ្ញុំ</b>"
        elif command == "/contact":
            intro = "☎️ <b>ទំនាក់ទំនង K&amp;C Store</b>"
        elif command == "/help":
            intro = "💬 <b>ជំនួយ K&amp;C Store</b>"
        elif command == "/shop":
            intro = "🛒 <b>ទិញទំនិញ K&amp;C Store</b>"
        text = (
            intro + "\n\n"
            "🛍 <b>ប្រភេទទំនិញ</b>\n"
            "🌱 គ្រាប់ពូជ កូនដំណាំ និងជី\n"
            "🐓 សត្វចិញ្ចឹម និងឧបករណ៍កសិកម្ម\n"
            "🍽 ម្ហូបអាហារ និងភេសជ្ជៈ\n\n"
            "🔎 វាយឈ្មោះទំនិញ ដើម្បីឆែកតម្លៃ និងស្តុក។\n"
            "📦 ទិញទំនិញ និងតាមដានការបញ្ជាទិញលើគេហទំព័រ។\n"
            "☎️ ជំនួយអតិថិជន៖ <b>087 515 222</b>\n\n"
            "👇 <b>សូមជ្រើសរើសម៉ឺនុយ</b>"
        )
    return text, keyboard(base, english)


def payment_menu(base: str, english: bool) -> tuple[str, dict[str, Any]]:
    caption = ("💳 <b>Payment center</b>\n\n"
               "Choose a payment option in K&amp;C Store. The precise amount and available QR are confirmed in Checkout."
               if english else
               "💳 <b>មជ្ឈមណ្ឌលទូទាត់ប្រាក់</b>\n\n"
               "ជ្រើសរើសវិធីទូទាត់ក្នុង K&amp;C Store។ តម្លៃ និង QR ត្រូវផ្ទៀងនៅទំព័របញ្ជាទិញ។")
    return caption, {"inline_keyboard":[
        [{"text":"🔴 Pay by Bakong KHQR" if english else "🔴 ទូទាត់តាម Bakong KHQR", "web_app":{"url":base + "/checkout.html?payment=khqr" + ("&lang=en" if english else "")}, "style":"danger"}],
        [{"text":"💳 Other payment options" if english else "💳 ជម្រើសទូទាត់ផ្សេងទៀត", "web_app":{"url":base + "/telegram-payment.html" + ("?lang=en" if english else "")}, "style":"primary"}],
        [{"text":"🛒 Checkout" if english else "🛒 បញ្ជាទិញ", "url":base + "/checkout.html", "style":"success"}],
        [{"text":"🧾 Invoices" if english else "🧾 វិក្កយបត្រ", "url":base + "/history.html"}],
        [{"text":"« Back to menu" if english else "« ត្រឡប់ម៉ឺនុយ", "callback_data":"back_en" if english else "back_km"}],
    ]}


def send_payment_menu(chat_id: int, base: str, english: bool = False) -> None:
    caption, keys = payment_menu(base, english)
    try:
        telegram_call("sendPhoto", {"chat_id":chat_id, "photo":base + "/static/images/kc-telegram-payment.jpg", "caption":caption,
                                    "parse_mode":"HTML", "reply_markup":keys})
    except RuntimeError:
        telegram_call("sendMessage", {"chat_id":chat_id, "text":caption, "parse_mode":"HTML", "reply_markup":keys,
                                      "disable_web_page_preview":True})


def voice_prompt(base: str) -> tuple[str, dict[str, Any]]:
    if not voice_service.enabled():
        return ("មុខងារសំណួរជាសំឡេងមិនទាន់បើកទេ។ សូមវាយឈ្មោះទំនិញជាអក្សរសិន។\nVoice is not enabled; please type your question.", keyboard(base))
    return ("🎙 <b>សួរជាសំឡេង / Voice question</b>\n"
            "សូមជ្រើសភាសា ហើយផ្ញើសារសំឡេងមិនលើស ៣០ វិនាទី។ សំឡេងនឹងផ្ញើទៅ Google Speech-to-Text ដើម្បីបម្លែងជាអក្សរ។ កុំផ្ញើព័ត៌មានសម្ងាត់។\n"
            "Choose a language to allow one short voice note to be processed by Google Speech-to-Text. Do not send private account or payment details.",
            {"inline_keyboard": [[{"text":"🇰🇭 ខ្មែរ", "callback_data":"voice_km"}, {"text":"🇬🇧 English", "callback_data":"voice_en"}]]})


def send_admin_report(message: dict[str, Any], kind: str, base: str) -> None:
    try:
        text, keys = admin_reports.reply(message,kind,base)
    except Exception:
        logger.warning("Telegram admin report unavailable")
        text,keys="មិនអាចទាញរបាយការណ៍បានឥឡូវនេះ។ សូមសាកម្ដងទៀត។",{"inline_keyboard":[[{"text":"Admin Reports","url":base+"/dashboard/reports"}]]}
    telegram_call("sendMessage", {"chat_id":message["chat"]["id"],"text":text,"parse_mode":"HTML","reply_markup":keys,"disable_web_page_preview":True})


def handle_update(update: dict[str, Any]) -> None:
    """Respond privately or to explicitly addressed public menu commands in groups."""
    base = public_store_url()
    message = update.get("message")
    callback = update.get("callback_query")
    if isinstance(callback, dict):
        msg = callback.get("message") or {}
        chat = msg.get("chat") or {}
        data = callback.get("data")
        if chat.get("type") != "private" or data not in {"menu_en", "menu_km", "voice_en", "voice_km", "payment_en", "payment_km", "back_en", "back_km", "admin_sales", "admin_stock", "admin_expiry"}:
            return
        chat_id = chat.get("id")
        callback_id = callback.get("id")
        if not isinstance(chat_id, int) or not isinstance(callback_id, str):
            return
        if data in {"admin_sales", "admin_stock", "admin_expiry"}:
            telegram_call("answerCallbackQuery", {"callback_query_id":callback_id})
            send_admin_report({"chat":chat,"from":callback.get("from") or {}},data.removeprefix("admin_"),base)
            return
        if data in {"payment_en", "payment_km"}:
            telegram_call("answerCallbackQuery", {"callback_query_id":callback_id})
            send_payment_menu(chat_id, base, data == "payment_en")
            return
        if data in {"back_en", "back_km"}:
            telegram_call("answerCallbackQuery", {"callback_query_id":callback_id})
            text, keys = menu_message(base, english=data == "back_en")
            telegram_call("sendMessage", {"chat_id":chat_id,"text":text,"parse_mode":"HTML","reply_markup":keys,"disable_web_page_preview":True})
            return
        if data in {"voice_en", "voice_km"}:
            telegram_call("answerCallbackQuery", {"callback_query_id": callback_id})
            try:
                voice_service.consent(chat_id, "en-US" if data == "voice_en" else "km-KH")
                prompt = "🎙 Send one voice note of up to 30 seconds." if data == "voice_en" else "🎙 សូមផ្ញើសារសំឡេងមួយ មិនលើស ៣០ វិនាទី។"
            except voice_service.VoiceError:
                prompt = "Voice is not available. សូមវាយអក្សរសិន។"
            telegram_call("sendMessage", {"chat_id":chat_id, "text":prompt})
            return
        text, keys = menu_message(base, english=data == "menu_en")
        telegram_call("answerCallbackQuery", {"callback_query_id": callback_id})
        if msg.get("reply_markup") == keys:
            return
        telegram_call("editMessageText", {
            "chat_id": chat_id, "message_id": msg.get("message_id"), "text": text,
            "parse_mode": "HTML", "reply_markup": keys, "disable_web_page_preview": True,
        })
        return
    if not isinstance(message, dict):
        return
    chat = message.get("chat") or {}
    if not isinstance(chat.get("id"), int):
        return
    if chat.get("type") == "private" and isinstance(message.get("voice"), dict):
        voice = message["voice"]
        try:
            question = voice_service.transcribe(chat["id"], voice, TELEGRAM_BOT_TOKEN, telegram_call)
            report_kind = admin_reports.request_kind(question)
            answer, keys = admin_reports.reply(message, report_kind, base) if report_kind else shop_answer(question, base)
            text = "🎙 <b>សំឡេង / Transcript:</b> " + html.escape(question) + "\n\n" + answer
        except voice_service.VoiceError:
            text, keys = voice_prompt(base)
        except Exception:
            text, keys = "សូមអភ័យទោស មិនអាចស្គាល់សំឡេងបាន។ សូមវាយអក្សរសិន។", keyboard(base)
        telegram_call("sendMessage", {"chat_id":chat["id"], "text":text, "parse_mode":"HTML",
                                      "reply_markup":keys, "disable_web_page_preview":True})
        return
    raw = message.get("text")
    if not isinstance(raw, str) or not raw.strip():
        return
    directive = raw.strip().split()[0].lower()
    command, _, addressed_bot = directive.partition("@")
    if chat.get("type") in {"group", "supergroup"}:
        # Shared customer groups must never receive other customers' orders,
        # addresses, payment information, or messages not explicitly requested.
        if addressed_bot != TELEGRAM_BOT_USERNAME.lstrip("@").lower():
            return
        if command not in {"/start", "/menu", "/shop", "/help", "/contact"}:
            return
        bot_url = "https://t.me/" + TELEGRAM_BOT_USERNAME.lstrip("@")
        telegram_call("sendMessage", {
            "chat_id": chat["id"],
            "text": "🌱 <b>K&amp;C Store</b>\n\nសូមជ្រើសរើសមើលទំនិញ ឬមេរៀនកសិកម្ម។ សម្រាប់ការបញ្ជាទិញ និងព័ត៌មានគណនី សូមទាក់ទង Bot ផ្ទាល់ខ្លួន។",
            "parse_mode": "HTML",
            "reply_markup": {"inline_keyboard": [
                [{"text": "🛒 ទិញទំនិញ", "url": base + "/", "style": "success"}],
                [{"text": "📚 មេរៀនកសិកម្ម", "url": base + "/guides.html"},
                 {"text": "☎️ ទំនាក់ទំនង", "url": base + "/contact.html"}],
                [{"text": "💬 ចូល Bot ផ្ទាល់", "url": bot_url, "style": "primary"}],
            ]},
            "disable_web_page_preview": True,
        })
        return
    if chat.get("type") != "private":
        return
    if command == "/start" and raw.strip().partition(" ")[2].startswith("sales_"):
        token = raw.strip().partition(" ")[2].removeprefix("sales_")
        try:
            linked = admin_reports.consume_link(message, token)
        except Exception:
            linked = False
        link_text = "✅ បានភ្ជាប់ Telegram Admin រួច។ សូមប្រើ /sales, /stock, /expiry ឬ /analysis។" if linked else "🔐 តំណ Admin មិនត្រឹមត្រូវ ឬផុតកំណត់។ សូមបង្កើតតំណថ្មីពី Admin Reports។"
        telegram_call("sendMessage", {"chat_id":chat["id"],"text":link_text,"reply_markup":{"inline_keyboard":[[{"text":"Admin Reports","url":base+"/dashboard/reports"}]]}})
        return
    report_kind = admin_reports.request_kind(raw)
    if report_kind:
        send_admin_report(message, report_kind, base)
        return
    if command == "/payment":
        send_payment_menu(chat["id"], base)
        return
    if command == "/voice":
        text, keys = voice_prompt(base)
    elif command == "/invoice":
        text, keys = shop_answer("វិក្កយបត្រ", base)
    elif command == "/search":
        question = raw.strip().partition(" ")[2] or "សួស្តី"
        try:
            text, keys = shop_answer(question, base)
        except Exception:
            logger.warning("Telegram catalog lookup unavailable")
            text, keys = menu_message(base)
    elif not command.startswith("/"):
        try:
            text, keys = shop_answer(raw.strip(), base)
        except Exception:
            logger.warning("Telegram catalog lookup unavailable")
            text, keys = menu_message(base)
    else:
        text, keys = menu_message(base, english=command == "/english", command=command)
    telegram_call("sendMessage", {
        "chat_id": chat["id"], "text": text, "parse_mode": "HTML",
        "reply_markup": keys, "disable_web_page_preview": True,
    })


@router.post("/webhook", include_in_schema=False)
def receive_webhook(
    update: dict[str, Any],
    x_telegram_bot_api_secret_token: str = Header(default=""),
) -> dict[str, bool]:
    if not menu_configured():
        raise HTTPException(status_code=503, detail="Telegram menu is not configured")
    if not hmac.compare_digest(x_telegram_bot_api_secret_token.encode(), WEBHOOK_SECRET.encode()):
        raise HTTPException(status_code=403, detail="Invalid webhook secret")
    try:
        handle_update(update)
    except RuntimeError:
        logger.warning("Telegram menu delivery failed")
        raise HTTPException(status_code=502, detail="Telegram delivery unavailable") from None
    return {"ok": True}


def configure_mini_app() -> None:
    """Expose the existing HTTPS storefront as the private chat menu button."""
    try:
        web_app = {"type":"web_app","text":"🛍 Store","web_app":{"url":public_store_url() + "/"}}
        telegram_call("setChatMenuButton", {"menu_button":web_app})
        actual = telegram_call("getChatMenuButton", {})
        if isinstance(actual, dict) and actual.get("type") == "web_app" and (actual.get("web_app") or {}).get("url") == public_store_url() + "/":
            logger.warning("Telegram Store Mini App menu button verified")
        else:
            logger.warning("Telegram Store Mini App menu verification pending")
    except RuntimeError:
        logger.warning("Telegram Store Mini App menu unavailable")


def install_profile_logo(bot_info: dict[str, Any]) -> None:
    """Add the owner's existing K&C Store mark if the verified bot has no photo.
    Never overwrite an owner-selected photo on subsequent restarts.
    """
    bot_id = bot_info.get("id")
    if TELEGRAM_BOT_USERNAME.lstrip("@").lower() != "kcstore_orderbot" or not isinstance(bot_id, int):
        return
    try:
        photos = telegram_call("getUserProfilePhotos", {"user_id": bot_id, "limit": 1})
        if not isinstance(photos, dict) or not isinstance(photos.get("total_count"), int):
            logger.warning("Telegram profile logo check unavailable")
            return
        if photos["total_count"] > 0:
            logger.info("Telegram profile photo already present")
            return
        logo = Path(__file__).resolve().parents[1] / "static/images/kc-telegram-profile.jpg"
        import requests
        with logo.open("rb") as image:
            reply = requests.post(
                f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/setMyProfilePhoto",
                data={"photo": json.dumps({"type":"static","photo":"attach://logo"})},
                files={"logo": ("kc-store.jpg", image, "image/jpeg")},
                timeout=(5, 15), allow_redirects=False,
            )
        if reply.status_code != 200 or reply.json().get("result") is not True:
            logger.warning("Telegram profile logo upload rejected")
            return
        updated = telegram_call("getUserProfilePhotos", {"user_id":bot_id, "limit":1})
        if isinstance(updated, dict) and updated.get("total_count", 0) > 0:
            logger.warning("Telegram K&C Store profile logo verified")
        else:
            logger.warning("Telegram profile logo accepted; verification pending")
    except Exception:
        # The token, response, and request URL never appear in diagnostics.
        logger.warning("Telegram profile logo update unavailable")


def configure_menu() -> None:
    """Register only the explicitly configured bot, after the server starts."""
    if not menu_configured():
        return
    logger.warning("Telegram voice configuration: %s", voice_service.configuration_status())
    try:
        info = telegram_call("getMe", {})
        if not isinstance(info, dict) or str(info.get("username", "")).lower() != TELEGRAM_BOT_USERNAME.lstrip("@").lower():
            logger.warning("Telegram menu skipped: bot username mismatch")
            return
        telegram_call("setMyCommands", {"commands": COMMANDS})
        telegram_call("setMyDescription", {"description": "K&C Store | ហាងកសិកម្ម និងម្ហូបអាហារ។ ចុច Start ដើម្បីទិញទំនិញ មើលមេរៀន និងទាក់ទងហាង។"})
        telegram_call("setMyShortDescription", {"short_description": "K&C Store · Agriculture & food marketplace"})
        telegram_call("setWebhook", {
            "url": public_store_url() + WEBHOOK_PATH,
            "secret_token": WEBHOOK_SECRET,
            "allowed_updates": ["message", "callback_query"],
        })
        logger.info("Telegram customer menu registered")
        install_profile_logo(info)
        configure_mini_app()
    except RuntimeError as exc:
        logger.warning("Telegram menu registration failed: %s", exc)
