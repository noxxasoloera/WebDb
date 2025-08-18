const TelegramBot = require("node-telegram-bot-api");
const mongoose = require("mongoose");
const axios = require("axios");
const { TELEGRAM_BOT_TOKEN, MONGO_URI, GITHUB_USERS_RAW_URL } = require("./config");

// ===== Mongo Models (simple inline) =====
const userSchema = new mongoose.Schema(
  {
    username: { type: String, unique: true },
    password: String,
    role: { type: String, enum: ["owner", "partner", "reseller"] },
    exp: { type: Date, default: null },
    telegramId: { type: Number, default: null },
    source: { type: String, default: "mongo" }
  },
  { timestamps: true }
);
const tokenSchema = new mongoose.Schema(
  { value: String, createdBy: String },
  { timestamps: true }
);
const User = mongoose.model("User", userSchema);
const Token = mongoose.model("Token", tokenSchema);

// ===== Helpers =====
const ROLE = { OWNER: "owner", PARTNER: "partner", RESELLER: "reseller" };

function parseDurationToDate(spec) {
  // "30d" / "12h" / "45m"
  const m = String(spec || "").match(/^(\d+)\s*([dhm])$/i);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  const unit = m[2].toLowerCase();
  const d = new Date();
  if (unit === "d") d.setDate(d.getDate() + n);
  if (unit === "h") d.setHours(d.getHours() + n);
  if (unit === "m") d.setMinutes(d.getMinutes() + n);
  return d;
}

function roleCanCreate(targetRole, senderRole) {
  if (senderRole === ROLE.OWNER) return [ROLE.OWNER, ROLE.PARTNER, ROLE.RESELLER].includes(targetRole);
  if (senderRole === ROLE.PARTNER) return targetRole === ROLE.RESELLER;
  return false;
}

async function seedFromGitHub() {
  try {
    const { data } = await axios.get(GITHUB_USERS_RAW_URL, { timeout: 15000 });
    if (!Array.isArray(data)) return;
    for (const u of data) {
      if (!u.username || !u.password || !u.role) continue;
      const exp = u.exp ? new Date(u.exp) : null;
      await User.updateOne(
        { username: u.username },
        {
          $set: {
            username: u.username,
            password: u.password,
            role: String(u.role).toLowerCase(),
            exp,
            source: "github"
          }
        },
        { upsert: true }
      );
    }
    console.log(`✅ Bot: seed users dari GitHub Raw: ${data.length} record`);
  } catch (e) {
    console.warn("⚠️ Bot: gagal seed GitHub Raw:", e.message);
  }
}

async function getSenderUser(msg) {
  // Prioritas: telegramId, lalu username handle
  const byId = await User.findOne({ telegramId: msg.from.id });
  if (byId) return byId;
  if (msg.from.username) {
    const byUname = await User.findOne({ username: msg.from.username });
    if (byUname) return byUname;
  }
  return null;
}

// ===== Start =====
(async () => {
  await mongoose.connect(MONGO_URI);
  await seedFromGitHub();
})();

const bot = new TelegramBot(TELEGRAM_BOT_TOKEN, { polling: true });

// ===== /start (menu by role) =====
bot.onText(/^\/start$/, async (msg) => {
  const u = await getSenderUser(msg);
  const role = u?.role || "guest";
  let menu = ["👋 Selamat datang di *Database 3D*"];
  if (u) menu.push(`Akun: *${u.username}* (Role: *${u.role}*)`);
  else menu.push("_Kamu belum terkait ke sistem. Gunakan_ `/link <username> <password>`.");

  menu.push("", "🔗 Perintah tersedia:");

  // Umum (semua role)
  menu.push("• `/addtoken <value>`", "• `/listtoken`", "• `/deltoken <id>`");

  // Partner/Owner: create reseller
  if (role === ROLE.PARTNER || role === ROLE.OWNER) {
    menu.push("• `/createuser <username> <password> reseller <durasi>`  (cth: 30d, 12h, 45m)");
  }
  // Owner: create partner/owner + manajemen user
  if (role === ROLE.OWNER) {
    menu.push(
      "• `/createuser <username> <password> partner <durasi>`",
      "• `/createuser <username> <password> owner <durasi>`",
      "• `/listuser`",
      "• `/deluser <userId>`"
    );
  }

  menu.push("", "• `/link <username> <password>` untuk kaitkan akun Telegram");

  bot.sendMessage(msg.chat.id, menu.join("\n"), { parse_mode: "Markdown" });
});

// ===== Link akun telegram =====
bot.onText(/^\/link\s+(\S+)\s+(\S+)$/, async (msg, m) => {
  const chatId = msg.chat.id;
  const username = m[1];
  const password = m[2];
  const u = await User.findOne({ username, password });
  if (!u) return bot.sendMessage(chatId, "❌ Username/Password salah / belum tersinkron dari GitHub.");
  u.telegramId = msg.from.id;
  await u.save();
  bot.sendMessage(chatId, `✅ Terkait ke ${u.username} (role: ${u.role}).`);
});

// ===== User Commands =====
// /createuser <username> <password> <role> <durasi> (cth: 30d)
bot.onText(/^\/createuser\s+(\S+)\s+(\S+)\s+(owner|partner|reseller)\s+(\d+\s*[dhm])$/i, async (msg, m) => {
  const chatId = msg.chat.id;
  const sender = await getSenderUser(msg);
  if (!sender) return bot.sendMessage(chatId, "❌ Kamu belum terkait. /link dulu.");
  const [ , username, password, roleRaw, duration ] = m;
  const targetRole = roleRaw.toLowerCase();
  if (!roleCanCreate(targetRole, sender.role)) {
    return bot.sendMessage(chatId, "❌ Kamu tidak punya izin membuat role tersebut.");
  }
  const expDate = parseDurationToDate(duration);
  if (!expDate) return bot.sendMessage(chatId, "❌ Format durasi salah. Gunakan 30d / 12h / 45m.");

  try {
    const created = await User.create({
      username,
      password,                 // DEMO: simpan plaintext sesuai permintaan (agar bisa ditampilkan)
      role: targetRole,
      exp: expDate,
      source: "mongo"
    });
    bot.sendMessage(
      chatId,
      [
        "✅ *User berhasil dibuat:*",
        `Username: ${created.username}`,
        `Password: ${password}`,
        `Role: ${created.role}`,
        `Exp: ${expDate.toISOString().slice(0,10)}`,
        `User ID: ${created._id}`
      ].join("\n"),
      { parse_mode: "Markdown" }
    );
  } catch (e) {
    if (e.code === 11000) return bot.sendMessage(chatId, "⚠️ Username sudah ada.");
    console.error(e);
    return bot.sendMessage(chatId, "❌ Gagal membuat user.");
  }
});

// /listuser (Owner only)
bot.onText(/^\/listuser$/, async (msg) => {
  const chatId = msg.chat.id;
  const sender = await getSenderUser(msg);
  if (!sender || sender.role !== ROLE.OWNER) return bot.sendMessage(chatId, "❌ Hanya untuk Owner.");
  const users = await User.find().sort({ createdAt: -1 });
  if (!users.length) return bot.sendMessage(chatId, "📭 Tidak ada user.");
  const lines = users.map((u, i) =>
    `${i+1}. ${u.username} | ${u.role} | Exp: ${u.exp ? u.exp.toISOString().slice(0,10) : "-"} | ID: ${u._id}`
  );
  bot.sendMessage(chatId, "📜 Daftar User:\n" + lines.join("\n"));
});

// /deluser <id> (Owner only)
bot.onText(/^\/deluser\s+([a-fA-F0-9]{24})$/, async (msg, m) => {
  const chatId = msg.chat.id;
  const sender = await getSenderUser(msg);
  if (!sender || sender.role !== ROLE.OWNER) return bot.sendMessage(chatId, "❌ Hanya untuk Owner.");
  const id = m[1];
  const deleted = await User.findByIdAndDelete(id);
  if (!deleted) return bot.sendMessage(chatId, "⚠️ User tidak ditemukan.");
  bot.sendMessage(chatId, `🗑️ User ${deleted.username} dihapus.`);
});

// ===== Token Commands (semua role) =====
bot.onText(/^\/addtoken\s+(.+)$/i, async (msg, m) => {
  const sender = await getSenderUser(msg);
  if (!sender) return bot.sendMessage(msg.chat.id, "❌ Kamu belum terkait. /link dulu.");
  const value = m[1].trim();
  if (!value) return bot.sendMessage(msg.chat.id, "❌ Token kosong.");
  const doc = await Token.create({ value, createdBy: sender.username });
  bot.sendMessage(msg.chat.id, `✅ Token ditambahkan (ID: ${doc._id}).`);
});

bot.onText(/^\/listtoken$/i, async (msg) => {
  const list = await Token.find().sort({ createdAt: -1 });
  if (!list.length) return bot.sendMessage(msg.chat.id, "📭 Tidak ada token.");
  const lines = list.map((t, i) => `${i+1}. ${t.value} | by ${t.createdBy || '-'} | ID: ${t._id}`);
  bot.sendMessage(msg.chat.id, "📜 Daftar Token:\n" + lines.join("\n"));
});

bot.onText(/^\/deltoken\s+([a-fA-F0-9]{24})$/i, async (msg, m) => {
  const id = m[1];
  const found = await Token.findByIdAndDelete(id);
  if (!found) return bot.sendMessage(msg.chat.id, "⚠️ Token tidak ditemukan.");
  bot.sendMessage(msg.chat.id, "🗑️ Token dihapus.");
});

console.log("🤖 Bot Telegram berjalan… /start untuk memulai");