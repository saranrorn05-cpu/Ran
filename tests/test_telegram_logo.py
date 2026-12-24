import json, sys
from types import SimpleNamespace
from unittest.mock import Mock, patch
from api import telegram_menu_api as bot

def test_logo_upload_once_for_verified_bot():
    send = Mock(side_effect=[{"total_count":0},{"total_count":1}])
    post = Mock(return_value=SimpleNamespace(status_code=200,json=lambda:{"ok":True,"result":True}))
    with patch.object(bot,"TELEGRAM_BOT_USERNAME","KCStore_OrderBot"),patch.object(bot,"TELEGRAM_BOT_TOKEN","fixture"),patch.object(bot,"telegram_call",send),patch.dict(sys.modules,{"requests":SimpleNamespace(post=post)}):
        bot.install_profile_logo({"id":123})
    post.assert_called_once()
    assert post.call_args.args[0].endswith("/setMyProfilePhoto")
    assert json.loads(post.call_args.kwargs["data"]["photo"]) == {"type":"static","photo":"attach://logo"}
    assert send.call_count == 2

def test_existing_photo_is_not_replaced():
    send = Mock(return_value={"total_count":1})
    post = Mock()
    with patch.object(bot,"TELEGRAM_BOT_USERNAME","KCStore_OrderBot"),patch.object(bot,"telegram_call",send),patch.dict(sys.modules,{"requests":SimpleNamespace(post=post)}):
        bot.install_profile_logo({"id":123})
    post.assert_not_called()

def test_wrong_bot_is_not_modified():
    with patch.object(bot,"TELEGRAM_BOT_USERNAME","anotherbot"),patch.object(bot,"telegram_call") as send:
        bot.install_profile_logo({"id":123})
    send.assert_not_called()
