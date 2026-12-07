// Telegram botga xabar yuborish
// TELEGRAM_BOT_TOKEN  — bot tokeni (@BotFather)
// TELEGRAM_CHAT_ID    — xabar boradigan chat ID(lar), vergul bilan bir nechtasini yozish mumkin

let discoveredChats = null;

function escapeHtml(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

async function api(token, method, payload) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload || {}),
    signal: AbortSignal.timeout(8000),
  });
  return res.json();
}

// Agar TELEGRAM_CHAT_ID berilmagan bo'lsa, botga /start bosgan chatlarni topishga urinadi
async function discoverChats(token) {
  if (discoveredChats && discoveredChats.length) return discoveredChats;
  try {
    const data = await api(token, "getUpdates", { limit: 100 });
    const ids = new Set();
    for (const u of data.result || []) {
      const chat = (u.message || u.channel_post || u.my_chat_member || {}).chat;
      if (chat && chat.id) ids.add(String(chat.id));
    }
    discoveredChats = [...ids];
  } catch {
    discoveredChats = [];
  }
  return discoveredChats;
}

async function sendTelegram(html) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.error("[telegram] TELEGRAM_BOT_TOKEN o'rnatilmagan");
    return false;
  }
  let chats = String(process.env.TELEGRAM_CHAT_ID || "")
    .split(",").map((s) => s.trim()).filter(Boolean);
  if (!chats.length) chats = await discoverChats(token);
  if (!chats.length) {
    console.error("[telegram] Chat ID topilmadi. Botga /start yuboring yoki TELEGRAM_CHAT_ID ni o'rnating.");
    return false;
  }

  const results = await Promise.allSettled(
    chats.map((chat_id) =>
      api(token, "sendMessage", { chat_id, text: html, parse_mode: "HTML", disable_web_page_preview: true })
    )
  );
  let success = false;
  results.forEach((r, i) => {
    if (r.status === "fulfilled" && r.value && r.value.ok) success = true;
    else console.error(`[telegram] ${chats[i]} ga yuborilmadi:`, r.status === "fulfilled" ? r.value?.description : r.reason?.message);
  });
  return success;
}

module.exports = { sendTelegram, escapeHtml };
