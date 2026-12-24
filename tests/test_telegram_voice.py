import os
from unittest.mock import patch, Mock
from utils import telegram_voice as v
from api import telegram_menu_api as b

VOICE = {"file_id":"fixture", "duration":7, "file_size":300}
ENV = {"TELEGRAM_VOICE_ENABLED":"true","GOOGLE_SPEECH_SERVICE_ACCOUNT_JSON":"fixture"}
def test_disabled_no_download():
    with patch.dict(os.environ,{},clear=True), patch.object(v,"_download") as download:
        try: v.transcribe(123, VOICE, "fixture", Mock())
        except v.VoiceError: pass
        else: raise AssertionError("voice enabled without config")
        download.assert_not_called()
def test_consent_single_use():
    with patch.dict(os.environ,ENV,clear=True), patch.object(v,"_download",return_value=b"fixture") as dl, patch.object(v,"_recognize",return_value="កូនមាន់") as recognize:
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
