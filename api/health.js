const { send } = require("../lib/http");

module.exports = (req, res) => {
  send(res, 200, {
    ok: true,
    telegramToken: Boolean(process.env.TELEGRAM_BOT_TOKEN),
    telegramChat: Boolean(process.env.TELEGRAM_CHAT_ID),
    time: new Date().toISOString(),
  });
};
