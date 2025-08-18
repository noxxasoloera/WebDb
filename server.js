const path = require("path");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const axios = require("axios");
const { PORT, MONGO_URI, GITHUB_USERS_RAW_URL } = require("./config");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ===== Schemas =====
const userSchema = new mongoose.Schema(
  {
    username: { type: String, unique: true, required: true },
    password: { type: String, required: true }, // DEMO: plaintext agar bisa ditampilkan (sesuai request)
    role: { type: String, enum: ["owner", "partner", "reseller"], required: true },
    exp: { type: Date, default: null },
    telegramId: { type: Number, default: null }, // optional: di-link via /link
    source: { type: String, default: "mongo" } // "github" saat diseed dari Raw
  },
  { timestamps: true }
);

const tokenSchema = new mongoose.Schema(
  {
    value: { type: String, required: true },
    createdBy: { type: String, default: "web" }
  },
  { timestamps: true }
);

const User = mongoose.model("User", userSchema);
const Token = mongoose.model("Token", tokenSchema);

// ===== Seed dari Raw GitHub =====
async function seedUsersFromGitHub() {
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
    console.log(`✅ Seed users dari GitHub Raw: ${data.length} record`);
  } catch (e) {
    console.warn("⚠️ Gagal seed dari GitHub Raw:", e.message);
  }
}

// ===== Static files (login.html, index.html) =====
app.use(express.static(path.join(__dirname)));

// ===== Login (pakai users di DB — sudah disinkron dari GitHub saat start) =====
app.post("/api/login", async (req, res) => {
  const { username, password } = req.body || {};
  const user = await User.findOne({ username, password });
  if (!user) return res.json({ success: false, message: "Username/Password salah" });
  return res.json({
    success: true,
    user: {
      username: user.username,
      password: user.password,
      role: user.role,
      exp: user.exp ? user.exp.toISOString() : ""
    }
  });
});

// ===== Token APIs =====
app.get("/api/tokens", async (_req, res) => {
  const tokens = await Token.find().sort({ createdAt: -1 });
  res.json(tokens);
});

app.post("/api/tokens", async (req, res) => {
  const { value, createdBy } = req.body;
  if (!value) return res.status(400).json({ error: "value required" });
  const doc = await Token.create({ value, createdBy: createdBy || "web" });
  res.json(doc);
});

app.delete("/api/tokens/:id", async (req, res) => {
  await Token.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

// ===== Optional: Admin user endpoints (dipakai bot juga kalau mau) =====
app.get("/api/users", async (_req, res) => {
  const users = await User.find().sort({ createdAt: -1 });
  res.json(users);
});
app.delete("/api/users/:id", async (req, res) => {
  await User.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

// ===== Start =====
mongoose
  .connect(MONGO_URI)
  .then(async () => {
    console.log("✅ MongoDB Connected");
    await seedUsersFromGitHub();
    app.listen(PORT, () => console.log(`🚀 Server running at http://localhost:${PORT}`));
  })
  .catch((e) => {
    console.error("Mongo connect error:", e.message);
    process.exit(1);
  });