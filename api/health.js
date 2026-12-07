const { send } = require("../lib/http");
const { dbInfo } = require("../lib/db");

module.exports = async (req, res) => {
  send(res, 200, {
    database: (await dbInfo()) || false,
    admin: Boolean(process.env.ADMIN_PASSWORD),
    ok: true,
    telegramToken: Boolean(process.env.TELEGRAM_BOT_TOKEN),
    telegramChat: Boolean(process.env.TELEGRAM_CHAT_ID),
    time: new Date().toISOString(),
  });
};
