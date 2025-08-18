const TelegramBot = require("node-telegram-bot-api");
const mongoose = require("mongoose");
const axios = require("axios");
const { TELEGRAM_BOT_TOKEN, MONGO_URI, GITHUB, GITHUB_USERS_RAW_URL } = require("./config");
const { Token, generatePassword, parseExp } = require("./server");

const bot = new TelegramBot(TELEGRAM_BOT_TOKEN, { polling: true });

// Mongo for tokens
mongoose.connect(MONGO_URI).then(() => console.log("✅ Bot connected to MongoDB"));

// GitHub helpers (same as server)
const GH_API_BASE = `https://api.github.com/repos/${GITHUB.OWNER}/${GITHUB.REPO}/contents`;
async function fetchUsersRaw() {
  const { data } = await axios.get(GITHUB_USERS_RAW_URL, { timeout: 15000 });
  return Array.isArray(data) ? data : [];
}
async function getUsersFileSha() {
  const url = `${GH_API_BASE}/${encodeURIComponent(GITHUB.FILE_PATH)}?ref=${GITHUB.BRANCH}`;
  const { data } = await axios.get(url, { headers: { Authorization: `Bearer ${GITHUB.TOKEN}` } });
  return data.sha;
}
function b64(obj) { return Buffer.from(JSON.stringify(obj, null, 2)).toString("base64"); }
async function saveUsersToGitHub(newUsers, message) {
  const url = `${GH_API_BASE}/${encodeURIComponent(GITHUB.FILE_PATH)}`;
  const sha = await getUsersFileSha();
  const payload = { message, content: b64(newUsers), sha, branch: GITHUB.BRANCH };
  const { data } = await axios.put(url, payload, { headers: { Authorization: `Bearer ${GITHUB.TOKEN}` } });
  return data;
}

// Role helper (Owner can create all; Partner → reseller; Reseller → none)
function canCreate(creatorRole, newRole) {
  if (creatorRole === "owner") return true;
  if (creatorRole === "partner" && newRole === "reseller") return true;
  return false;
}

// ===== /start =====
bot.onText(/\/start/, async (msg) => {
  const chatId = msg.chat.id;
  bot.sendMessage(chatId, `✨ *Database 3D Bot*\n\n` +
    `Role-based user & token manager.\n\n` +
    `🧑‍💼 *User* (GitHub):\n` +
    `• /createuser <username> <role> <exp>\n` +
    `• /listuser\n` +
    `• /deluser <username>\n\n` +
    `🧩 *Token* (MongoDB):\n` +
    `• /addtoken <value>\n` +
    `• /listtoken\n` +
    `• /deltoken <id>\n`, { parse_mode: "Markdown" });
});

// ===== createuser =====
bot.onText(/\/createuser\s+(\S+)\s+(owner|partner|reseller)\s*(\S+)?/i, async (msg, m) => {
  const chatId = msg.chat.id;
  const username = m[1];
  const role = m[2].toLowerCase();
  const expStr = m[3];

  try {
    const users = await fetchUsersRaw();

    // Identify creator via telegramId if mapped; fallback owner if not found
    const creator = users.find((u) => String(u.telegramId || "") === String(msg.from.id));
    const creatorRole = creator ? String(creator.role).toLowerCase() : "owner"; // default owner for convenience
    if (!canCreate(creatorRole, role)) return bot.sendMessage(chatId, "❌ Kamu tidak bisa membuat role ini.");

    if (users.find((u) => u.username === username)) return bot.sendMessage(chatId, "❌ Username sudah ada.");

    const password = generatePassword(username);
    const expDate = parseExp(expStr);
    const newUser = { username, password, role, exp: expDate.toISOString() };

    users.push(newUser);
    await saveUsersToGitHub(users, `feat(bot): create user ${username}`);

    bot.sendMessage(chatId, `✅ User dibuat\n\n👤 Username: ${username}\n🔑 Password: ${password}\n🎭 Role: ${role}\n⏳ Exp: ${newUser.exp}`);
  } catch (e) {
    bot.sendMessage(chatId, `⚠️ Gagal create user: ${e.message}`);
  }
});

// ===== listuser =====
bot.onText(/\/listuser/, async (msg) => {
  try {
    const users = await fetchUsersRaw();
    if (!users.length) return bot.sendMessage(msg.chat.id, "(kosong)");
    const text = users
      .map((u, i) => `${i + 1}. ${u.username} | ${u.role} | exp: ${u.exp || '-'}${u.telegramId ? ` | tg:${u.telegramId}` : ''}`)
      .join("\n");
    bot.sendMessage(msg.chat.id, `📋 *Users*\n${text}`, { parse_mode: "Markdown" });
  } catch (e) {
    bot.sendMessage(msg.chat.id, `⚠️ ${e.message}`);
  }
});

// ===== deluser =====
bot.onText(/\/deluser\s+(\S+)/, async (msg, m) => {
  const uname = m[1];
  try {
    const users = await fetchUsersRaw();
    const next = users.filter((u) => u.username !== uname);
    if (next.length === users.length) return bot.sendMessage(msg.chat.id, "❌ user tidak ditemukan");
    await saveUsersToGitHub(next, `chore(bot): delete user ${uname}`);
    bot.sendMessage(msg.chat.id, `🗑️ User ${uname} dihapus`);
  } catch (e) {
    bot.sendMessage(msg.chat.id, `⚠️ ${e.message}`);
  }
});

// ===== token commands (Mongo) =====
bot.onText(/\/addtoken\s+(.+)/, async (msg, m) => {
  const value = m[1];
  try {
    const doc = await Token.create({ value, createdBy: msg.from?.username || `tg:${msg.from.id}` });
    bot.sendMessage(msg.chat.id, `✅ Token ditambahkan: ${doc.value}`);
  } catch (e) {
    bot.sendMessage(msg.chat.id, `⚠️ ${e.message}`);
  }
});

bot.onText(/\/listtoken/, async (msg) => {
  const list = await Token.find().sort({ createdAt: -1 });
  if (!list.length) return bot.sendMessage(msg.chat.id, "(kosong)");
  const text = list.map((t) => `${t._id} | ${t.value} | by ${t.createdBy}`).join("\n");
  bot.sendMessage(msg.chat.id, `🔑 *Tokens*\n${text}`, { parse_mode: "Markdown" });
});

bot.onText(/\/deltoken\s+(\S+)/, async (msg, m) => {
  const id = m[1];
  await Token.findByIdAndDelete(id);
  bot.sendMessage(msg.chat.id, `🗑️ Token ${id} dihapus`);
});