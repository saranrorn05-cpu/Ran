import os
import json
from unittest.mock import patch, Mock
from utils import telegram_voice as v
from api import telegram_menu_api as b

VOICE = {"file_id":"fixture", "duration":7, "file_size":300}
ENV = {"TELEGRAM_VOICE_ENABLED":"true","GOOGLE_SPEECH_SERVICE_ACCOUNT_JSON":json.dumps({"type":"service_account","token_uri":"https://oauth2.googleapis.com/token","private_key":"-----BEGIN PRIVATE KEY----- fixture","client_email":"fixture@project.iam.gserviceaccount.com"})}
def test_disabled_no_download():
    with patch.dict(os.environ,{},clear=True), patch.object(v,"_download") as download:
        try: v.transcribe(123, VOICE, "fixture", Mock())
        except v.VoiceError: pass
        else: raise AssertionError("voice enabled without config")
        download.assert_not_called()
def test_consent_single_use():
    with patch.dict(os.environ,ENV,clear=True), patch.object(v,"_download",return_value=b"fixture") as dl, patch.object(v,"_recognize",return_value="កូនមាន់") as recognize, patch.object(v,"validate_ogg_duration"), patch.object(v,"reserve_monthly_voice"):
        v.consent(1001,"km-KH")
        assert v.transcribe(1001,VOICE,"fixture",Mock()) == "កូនមាន់"
        assert recognize.call_args.args[1] == "km-KH"
        try: v.transcribe(1001,VOICE,"fixture",Mock())
        except v.VoiceError: pass
        else: raise AssertionError("consent reused")
        dl.assert_called_once()
def test_long_voice_blocked_before_network():
    with patch.dict(os.environ,ENV,clear=True), patch.object(v,"_download") as download:
        v.consent(1002,"en-US")
        try: v.transcribe(1002,dict(VOICE,duration=60),"fixture",Mock())
        except v.VoiceError: pass
        else: raise AssertionError("long audio accepted")
        download.assert_not_called()
def test_group_voice_not_processed():
    with patch.object(v,"transcribe") as transcribe, patch.object(b,"telegram_call") as send:
        b.handle_update({"message":{"chat":{"type":"group","id":-123},"voice":VOICE}})
        transcribe.assert_not_called()
        send.assert_not_called()
def test_private_voice_transcript_answers():
    with patch.object(v,"transcribe",return_value="កូនមាន់") as transcribe, patch.object(b,"shop_answer",return_value=("Stock: 50", {"inline_keyboard":[]})) as answer, patch.object(b,"telegram_call") as call, patch.object(b,"PUBLIC_BASE_URL","https://kc-stor.up.railway.app"):
        b.handle_update({"message":{"chat":{"type":"private","id":42},"voice":VOICE}})
        assert call.call_args.args[0] == "sendMessage" and "Stock: 50" in call.call_args.args[1]["text"]
        assert "កូនមាន់" in call.call_args.args[1]["text"]
        assert answer.call_args.args[0] == "កូនមាន់"

def test_monthly_cap_refuses_after_100_reservations():
    from types import SimpleNamespace
    from database import database
    state = {}
    settings = Mock()
    settings.find_one.side_effect = lambda query: state.get(query["_id"])
    settings.update_one.side_effect = lambda query, change, **kw: state.update({query["_id"]:change["$set"]})
    with patch.object(database,"get_db",return_value=SimpleNamespace(settings=settings)), patch.object(database,"run_in_transaction",side_effect=lambda cb:cb()):
        for _ in range(100): v.reserve_monthly_voice()
        try: v.reserve_monthly_voice()
        except v.VoiceError: pass
        else: raise AssertionError("monthly budget exceeded")
    assert next(iter(state.values()))["reserved_seconds"] == 3000

def test_invalid_credentials_do_not_enable():
    with patch.dict(os.environ,{"TELEGRAM_VOICE_ENABLED":"true","GOOGLE_SPEECH_SERVICE_ACCOUNT_JSON":"not JSON"},clear=True):
        assert not v.enabled()

def test_ogg_duration_and_mono_guard():
    def page(granule, payload):
        return (b"OggS" + b"\x00\x00" + granule.to_bytes(8,"little") + b"abcd" + b"\x00"*8
                + b"\x01" + bytes([len(payload)]) + payload)
    header = b"OpusHead\x01\x01"
    short = page(0,header) + page(7*48000,b"z")
    v.validate_ogg_duration(short)
    for bad in (page(0,header)+page(31*48000,b"z"), page(0,b"OpusHead\x01\x02")+page(48000,b"z")):
        try: v.validate_ogg_duration(bad)
        except v.VoiceError: pass
        else: raise AssertionError("Unsafe audio accepted")

def test_configuration_reports_safe_reason():
    with patch.dict(os.environ,{"TELEGRAM_VOICE_ENABLED":"true","GOOGLE_SPEECH_SERVICE_ACCOUNT_JSON":"bad"},clear=True):
        assert v.configuration_status() == "invalid JSON"
    with patch.dict(os.environ,{"TELEGRAM_VOICE_ENABLED":"true","GOOGLE_SPEECH_SERVICE_ACCOUNT_JSON":json.dumps(ENV["GOOGLE_SPEECH_SERVICE_ACCOUNT_JSON"])},clear=True):
        assert v.configuration_status() == "credential format ready"
        assert v.enabled()
