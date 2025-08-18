const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const { User, Nomor, Token } = require("./models");
const { BOT_TOKEN, DEV_ID, MONGO_URI, GITHUB_TOKEN } = require("./config");
const TelegramBot = require("node-telegram-bot-api");
const mongoose = require("mongoose");
const axios = require("axios");

// koneksi MongoDB
mongoose.connect(MONGO_URI)
  .then(() => console.log("✅ MongoDB connected"))
  .catch(console.error);

// buat bot
const bot = new TelegramBot(BOT_TOKEN, { polling: true });

// repo GitHub config
const REPO = "noxxasoloera/WebDb"; // ganti sesuai repo-mu
const BRANCH = "main";            // ganti jika bukan main

// fungsi sinkronisasi ke GitHub
async function syncToGitHub(filePath, content) {
  const url = `https://api.github.com/repos/${REPO}/contents/${filePath}`;
  let sha = null;

  try {
    const res = await axios.get(url, {
      headers: { Authorization: `token ${GITHUB_TOKEN}` }
    });
    sha = res.data.sha;
  } catch (e) {
    console.log("ℹ️ File baru, belum ada di repo");
  }

  await axios.put(url, {
    message: "update users.json from bot",
    content: Buffer.from(JSON.stringify(content, null, 2)).toString("base64"),
    branch: BRANCH,
    sha
  }, {
    headers: { Authorization: `token ${GITHUB_TOKEN}` }
  });

  console.log("✅ Data users synced to GitHub");
}

// generator password => username + 3 huruf/angka acak
function genPass(username) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let suffix = "";
  for (let i = 0; i < 3; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return username + suffix;
}

// fungsi buat user
async function createUser(role, msg, args, allowed) {
  const callerTG = msg.from;
  const caller = await User.findOne({ username: callerTG.username });
  const isDev = callerTG.id === DEV_ID;

  if (!caller && !isDev)
    return bot.sendMessage(msg.chat.id, "❌ Kamu belum terdaftar.");
  if (!isDev && !allowed.includes(caller.role))
    return bot.sendMessage(msg.chat.id, "❌ Kamu tidak punya akses.");

  if (args.length < 2)
    return bot.sendMessage(msg.chat.id, `Format: /add${role.toLowerCase()} <username> <telegramId>`);

  const username = args[0];
  const tgId = args[1];
  const plain = genPass(username);
  const hash = await bcrypt.hash(plain, 10);

  const exists = await User.findOne({ username });
  if (exists) return bot.sendMessage(msg.chat.id, "⚠️ Username sudah ada.");

  await User.create({ username, password: hash, telegramId: tgId, role });

  // sync GitHub
  const allUsers = await User.find().lean();
  await syncToGitHub("users.json", allUsers);

  bot.sendMessage(msg.chat.id,
`✅ ${role} berhasil dibuat
Username   : ${username}
Password   : ${plain}
TelegramID : ${tgId}
Role       : ${role}`);
}

// start
bot.onText(/\/start/, msg => {
  bot.sendMessage(msg.chat.id, "👋 Selamat datang di Bot Website Database!\nGunakan /help untuk melihat perintah.");
});

// help
bot.onText(/\/help/, msg => {
  bot.sendMessage(msg.chat.id, `
📌 Role Chain
/addreseller <username> <telegramId>   (oleh Partner)
/addpartner <username> <telegramId>    (oleh Moderator)
/addmoderator <username> <telegramId>  (oleh Owner)
/addowner <username> <telegramId>      (oleh DEV saja)

📌 Database (semua role bisa add/del, list hanya Owner/Dev)
/addnomor <628xx>
/delnomor <id>
/listnomor

/addtoken <123456:ABC-xxx>
/deltoken <id>
/listtoken
`);
});

// role chain
bot.onText(/\/addreseller (.+)/, (msg, m) =>
  createUser("Reseller", msg, m[1].trim().split(/\s+/), ["Partner"])
);
bot.onText(/\/addpartner (.+)/, (msg, m) =>
  createUser("Partner", msg, m[1].trim().split(/\s+/), ["Moderator"])
);
bot.onText(/\/addmoderator (.+)/, (msg, m) =>
  createUser("Moderator", msg, m[1].trim().split(/\s+/), ["Owner"])
);
bot.onText(/\/addowner (.+)/, (msg, m) => {
  if (msg.from.id !== DEV_ID)
    return bot.sendMessage(msg.chat.id, "❌ Hanya Developer yang bisa menambah Owner.");
  createUser("Owner", msg, m[1].trim().split(/\s+/), ["Owner"]);
});

// nomor ops
bot.onText(/\/addnomor (.+)/, async (msg, m) => {
  const nomor = m[1].trim();
  if (!nomor) return bot.sendMessage(msg.chat.id, "Format: /addnomor 62812xxxx");
  await Nomor.create({ nomor });
  bot.sendMessage(msg.chat.id, `✅ Nomor ${nomor} ditambahkan.`);
});

bot.onText(/\/delnomor (.+)/, async (msg, m) => {
  await Nomor.findByIdAndDelete(m[1].trim());
  bot.sendMessage(msg.chat.id, "🗑️ Nomor dihapus.");
});

bot.onText(/\/listnomor/, async (msg) => {
  const u = await User.findOne({ username: msg.from.username });
  if (!u || (u.role !== "Owner" && msg.from.id !== DEV_ID))
    return bot.sendMessage(msg.chat.id, "❌ Hanya Owner/Dev yang bisa list nomor.");

  const list = await Nomor.find().sort({ createdAt: -1 });
  const txt = list.map(x => `${x._id} | ${x.nomor}`).join("\n") || "📭 Kosong.";
  bot.sendMessage(msg.chat.id, txt);
});

// token ops
bot.onText(/\/addtoken (.+)/, async (msg, m) => {
  const token = m[1].trim();
  if (!token) return bot.sendMessage(msg.chat.id, "Format: /addtoken 123456:ABC-xxx");
  await Token.create({ token });
  bot.sendMessage(msg.chat.id, "✅ Token ditambahkan.");
});

bot.onText(/\/deltoken (.+)/, async (msg, m) => {
  await Token.findByIdAndDelete(m[1].trim());
  bot.sendMessage(msg.chat.id, "🗑️ Token dihapus.");
});

bot.onText(/\/listtoken/, async (msg) => {
  const u = await User.findOne({ username: msg.from.username });
  if (!u || (u.role !== "Owner" && msg.from.id !== DEV_ID))
    return bot.sendMessage(msg.chat.id, "❌ Hanya Owner/Dev yang bisa list token.");

  const list = await Token.find().sort({ createdAt: -1 });
  const txt = list.map(x => `${x._id} | ${x.token}`).join("\n") || "📭 Kosong.";
  bot.sendMessage(msg.chat.id, txt);
});