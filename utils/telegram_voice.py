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
MONTHLY_SECONDS = 50 * 60
RESERVED_SECONDS_PER_VOICE = 30
LOCK = threading.Lock()
_consents = {}
_day = None
_count = 0

class VoiceError(Exception):
    pass

def _credential_state():
    raw = os.getenv("GOOGLE_SPEECH_SERVICE_ACCOUNT_JSON", "").strip().lstrip("\ufeff")
    if not raw:
        return "missing credential", None
    try:
        info = json.loads(raw)
        # Railway text editors may produce a JSON-encoded string; accept one wrapper.
        if isinstance(info, str):
            info = json.loads(info.strip().lstrip("\ufeff"))
    except (ValueError, TypeError):
        return "invalid JSON", None
    if not isinstance(info, dict) or info.get("type") != "service_account":
        return "not a service account JSON", None
    if info.get("token_uri") != "https://oauth2.googleapis.com/token":
        return "unexpected token endpoint", None
    if not (isinstance(info.get("private_key"), str) and "BEGIN PRIVATE KEY" in info["private_key"]
            and isinstance(info.get("client_email"), str) and info["client_email"].endswith(".iam.gserviceaccount.com")):
        return "service account fields missing", None
    return "credential format ready", info

def credential_info():
    return _credential_state()[1]

def configuration_status():
    if os.getenv("TELEGRAM_VOICE_ENABLED", "").lower() != "true":
        return "disabled"
    return _credential_state()[0]

def enabled():
    return os.getenv("TELEGRAM_VOICE_ENABLED", "").lower() == "true" and credential_info() is not None

def reserve_monthly_voice():
    """Reserve the maximum billed seconds per request, across process restarts.
    A failure must stop the request before Google is contacted.
    """
    from database.database import get_db, run_in_transaction
    # Google billing months use America/Los_Angeles. Reserve against that month.
    from datetime import datetime
    from zoneinfo import ZoneInfo
    month = datetime.now(ZoneInfo("America/Los_Angeles")).strftime("%Y-%m")
    key = "telegram_voice_monthly_usage:" + month
    def reserve():
        settings = get_db().settings
        record = settings.find_one({"_id": key}) or {}
        used = int(record.get("reserved_seconds", 0))
        if used < 0 or used + RESERVED_SECONDS_PER_VOICE > MONTHLY_SECONDS:
            raise VoiceError("Monthly voice limit reached")
        settings.update_one({"_id": key}, {"$set": {"reserved_seconds": used + RESERVED_SECONDS_PER_VOICE}}, upsert=True)
    try:
        run_in_transaction(reserve)
    except VoiceError:
        raise
    except Exception:
        raise VoiceError("Monthly voice quota unavailable") from None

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

def validate_ogg_duration(audio):
    # Read the Ogg page headers without decoding or storing the audio. Reject
    # chained streams, invalid granules, more than one channel and long inputs.
    offset, last_granule, serial = 0, 0, None
    while offset < len(audio):
        if audio[offset:offset+4] != b"OggS" or offset + 27 > len(audio):
            raise VoiceError("Invalid Ogg data")
        pageserial = audio[offset+14:offset+18]
        if serial is None:
            serial = pageserial
        elif serial != pageserial:
            raise VoiceError("Multiple audio streams")
        granule = int.from_bytes(audio[offset+6:offset+14], "little")
        n = audio[offset+26]
        end = offset+27+n
        if end > len(audio):
            raise VoiceError("Invalid Ogg data")
        size = sum(audio[offset+27:end])
        if end+size > len(audio):
            raise VoiceError("Invalid Ogg data")
        if offset == 0 and (audio[end:end+8] != b"OpusHead" or audio[end+9:end+10] != b"\x01"):
            raise VoiceError("Mono Opus voice required")
        if granule != 2**64-1:
            last_granule = max(last_granule, granule)
        offset = end+size
    # Allow 1s max Opus pre-skip overhead; reserve 30 s by requiring <= 29s.
    if not 0 < last_granule <= 29 * 48_000:
        raise VoiceError("Voice audio too long or invalid")

def _recognize(audio, language):
    import requests
    from google.oauth2 import service_account
    from google.auth.transport.requests import Request
    info = credential_info() or {}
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
        # Ogg Opus granules represent 48kHz samples: cap actual duration and channels.
        validate_ogg_duration(audio)
        reserve_monthly_voice()
        result = _recognize(audio, language)
        if not result:
            raise VoiceError("No speech detected")
        return result
    except VoiceError:
        raise
    except Exception:
        # Never log raw request errors, credentials, audio or transcript.
        raise VoiceError("Speech recognition unavailable") from None
