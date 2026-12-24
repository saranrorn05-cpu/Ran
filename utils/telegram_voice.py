"""Opt-in Telegram voice transcription. Disabled until owner provisions Google Speech credentials.

No audio or transcripts are persisted. Only private, explicitly authorized short voice notes
are processed; the caller uses the existing read-only shop answer.
"""
from __future__ import annotations

import base64
import json
import os
import re
import threading
import time
from urllib.parse import quote

MAX_BYTES = 1_000_000
MAX_DURATION = 30
MAX_DAILY_REQUESTS = 30
LOCK = threading.Lock()
_consents = {}
_day = None
_count = 0

class VoiceError(Exception):
    pass

def enabled():
    return os.getenv("TELEGRAM_VOICE_ENABLED", "").lower() == "true" and bool(os.getenv("GOOGLE_SPEECH_SERVICE_ACCOUNT_JSON", "").strip())

def consent(chat_id, language):
    if language not in {"km-KH", "en-US"} or not enabled():
        raise VoiceError("Voice is disabled")
    now = time.monotonic()
    with LOCK:
        for key, (until, _) in list(_consents.items()):
            if until < now:
                _consents.pop(key, None)
        if len(_consents) >= 500:
            raise VoiceError("Voice service is busy")
        _consents[chat_id] = (now + 300, language)

def take_consent(chat_id):
    global _day, _count
    now = time.monotonic()
    today = time.strftime("%Y-%m-%d", time.gmtime())
    with LOCK:
        item = _consents.pop(chat_id, None)
        if not item or item[0] < now:
            raise VoiceError("Consent required")
        if _day != today:
            _day, _count = today, 0
        if _count >= MAX_DAILY_REQUESTS:
            raise VoiceError("Voice daily limit reached")
        _count += 1
        return item[1]

def _download(file_id, token, telegram_call):
    import requests
    info = telegram_call("getFile", {"file_id": file_id})
    if not isinstance(info, dict):
        raise VoiceError("Voice download unavailable")
    path = info.get("file_path", "")
    if not isinstance(path, str) or not re.fullmatch(r"voice/[A-Za-z0-9_.-]+", path) or ".." in path:
        raise VoiceError("Unexpected voice path")
    if info.get("file_size") is not None and not (0 < int(info["file_size"]) <= MAX_BYTES):
        raise VoiceError("Voice file too large")
    url = "https://api.telegram.org/file/bot" + token + "/" + quote(path, safe="/")
    with requests.get(url, stream=True, timeout=(5, 10), allow_redirects=False) as response:
        if response.status_code != 200:
            raise VoiceError("Voice download unavailable")
        data = bytearray()
        for chunk in response.iter_content(16_384):
            data.extend(chunk)
            if len(data) > MAX_BYTES:
                raise VoiceError("Voice file too large")
    if not data.startswith(b"OggS") or b"OpusHead" not in data[:200]:
        raise VoiceError("Unsupported audio format")
    return bytes(data)

def _recognize(audio, language):
    import requests
    from google.oauth2 import service_account
    from google.auth.transport.requests import Request
    info = json.loads(os.environ["GOOGLE_SPEECH_SERVICE_ACCOUNT_JSON"])
    if info.get("type") != "service_account" or info.get("token_uri") != "https://oauth2.googleapis.com/token":
        raise VoiceError("Speech credential configuration not supported")
    credentials = service_account.Credentials.from_service_account_info(
        info, scopes=["https://www.googleapis.com/auth/cloud-platform"]
    )
    credentials.refresh(Request())
    payload = {
        "config": {"encoding": "OGG_OPUS", "sampleRateHertz": 48000, "languageCode": language,
                   "model": "default", "maxAlternatives": 1},
        "audio": {"content": base64.b64encode(audio).decode("ascii")},
    }
    response = requests.post(
        "https://speech.googleapis.com/v1/speech:recognize",
        json=payload, headers={"Authorization": "Bearer " + credentials.token},
        timeout=(5, 20), allow_redirects=False,
    )
    if response.status_code != 200:
        raise VoiceError("Speech recognition unavailable")
    data = response.json()
    return " ".join(str(result["alternatives"][0].get("transcript", "")) for result in data.get("results", []) if result.get("alternatives")).strip()[:200]

def transcribe(chat_id, voice, token, telegram_call):
    if not enabled():
        raise VoiceError("Voice is disabled")
    if not isinstance(voice, dict) or not isinstance(voice.get("file_id"), str):
        raise VoiceError("Invalid voice message")
    duration = voice.get("duration")
    size = voice.get("file_size")
    if not isinstance(duration, int) or not 0 < duration <= MAX_DURATION:
        raise VoiceError("Max 30 seconds")
    if size is not None and (not isinstance(size, int) or not 0 < size <= MAX_BYTES):
        raise VoiceError("Voice file too large")
    language = take_consent(chat_id)
    try:
        audio = _download(voice["file_id"], token, telegram_call)
        result = _recognize(audio, language)
        if not result:
            raise VoiceError("No speech detected")
        return result
    except VoiceError:
        raise
    except Exception:
        # Never log raw request errors, credentials, audio or transcript.
        raise VoiceError("Speech recognition unavailable") from None
