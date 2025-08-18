const path = require("path");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const axios = require("axios");
const { PORT, MONGO_URI, GITHUB_USERS_RAW_URL, GITHUB } = require("./config");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ===== Mongo Schemas (TOKEN only) =====
const tokenSchema = new mongoose.Schema(
  {
    value: { type: String, required: true },
    createdBy: { type: String, default: "web" }
  },
  { timestamps: true }
);
const Token = mongoose.model("Token", tokenSchema);

// ===== GitHub Helpers (Users via GitHub) =====
const GH_API_BASE = `https://api.github.com/repos/${GITHUB.OWNER}/${GITHUB.REPO}/contents`;

async function fetchUsersRaw() {
  const { data } = await axios.get(GITHUB_USERS_RAW_URL, { timeout: 15000 });
  return Array.isArray(data) ? data : [];
}

async function getUsersFileSha() {
  const url = `${GH_API_BASE}/${encodeURIComponent(GITHUB.FILE_PATH)}?ref=${GITHUB.BRANCH}`;
  const { data } = await axios.get(url, {
    headers: { Authorization: `Bearer ${GITHUB.TOKEN}` }
  });
  return data.sha;
}

function base64Encode(obj) {
  const json = JSON.stringify(obj, null, 2);
  return Buffer.from(json).toString("base64");
}

async function saveUsersToGitHub(newUsers, message = "chore: update users.json") {
  const url = `${GH_API_BASE}/${encodeURIComponent(GITHUB.FILE_PATH)}`;
  const sha = await getUsersFileSha();
  const content = base64Encode(newUsers);
  const payload = {
    message,
    content,
    sha,
    branch: GITHUB.BRANCH,
    committer: { name: "webdb3d-bot", email: "noreply@webdb3d.local" }
  };
  const { data } = await axios.put(url, payload, {
    headers: { Authorization: `Bearer ${GITHUB.TOKEN}` }
  });
  return data;
}

// ===== Utils =====
function generatePassword(username = "usr") {
  // 3 karakter acak dari huruf username
  const chars = username.replace(/\s+/g, "").split("");
  if (chars.length === 0) return "usr";
  const pick = [...chars]
    .sort(() => Math.random() - 0.5)
    .slice(0, Math.min(3, chars.length))
    .join("");
  return pick;
}

function parseExp(str) {
  if (!str) return new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // default 30d
  const m = String(str).trim().match(/^(\d+)([dhm])$/i);
  const now = new Date();
  if (!m) return new Date(now.getTime() + 30 * 86400000);
  const val = parseInt(m[1]);
  const unit = m[2].toLowerCase();
  if (unit === "d") now.setDate(now.getDate() + val);
  if (unit === "h") now.setHours(now.getHours() + val);
  if (unit === "m") now.setMinutes(now.getMinutes() + val);
  return now;
}

// ===== Static (login.html, index.html) =====
app.use(express.static(path.join(__dirname)));

// ===== Health =====
app.get("/health", (_req, res) => res.json({ ok: true }));

// ===== LOGIN — via GitHub Raw =====
app.post("/api/login", async (req, res) => {
  try {
    const { username, password } = req.body || {};
    const users = await fetchUsersRaw();
    const found = users.find(
      (u) => String(u.username) === String(username) && String(u.password) === String(password)
    );
    if (!found) return res.json({ success: false, message: "Username/Password salah" });
    return res.json({
      success: true,
      user: {
        username: found.username,
        password: found.password,
        role: String(found.role).toLowerCase(),
        exp: found.exp || ""
      }
    });
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message });
  }
});

// ===== USERS (Create/List/Del) — via GitHub =====
app.get("/api/users", async (_req, res) => {
  try {
    const users = await fetchUsersRaw();
    res.json(users);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/users", async (req, res) => {
  try {
    const { username, role, exp } = req.body || {};
    if (!username || !role) return res.status(400).json({ error: "username & role required" });
    const users = await fetchUsersRaw();
    if (users.find((u) => u.username === username)) {
      return res.status(400).json({ error: "username already exists" });
    }
    const password = generatePassword(username);
    const expDate = parseExp(exp);
    const newUser = { username, password, role: String(role).toLowerCase(), exp: expDate.toISOString() };
    users.push(newUser);
    await saveUsersToGitHub(users, `feat: create user ${username}`);
    res.json({ success: true, user: newUser });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/users/:username", async (req, res) => {
  try {
    const uname = req.params.username;
    const users = await fetchUsersRaw();
    const next = users.filter((u) => u.username !== uname);
    if (next.length === users.length) return res.status(404).json({ error: "user not found" });
    await saveUsersToGitHub(next, `chore: delete user ${uname}`);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ===== TOKENS — via MongoDB =====
app.get("/api/tokens", async (_req, res) => {
  const tokens = await Token.find().sort({ createdAt: -1 });
  res.json(tokens);
});

app.post("/api/tokens", async (req, res) => {
  const { value, createdBy } = req.body || {};
  if (!value) return res.status(400).json({ error: "value required" });
  const doc = await Token.create({ value, createdBy: createdBy || "web" });
  res.json(doc);
});

app.delete("/api/tokens/:id", async (req, res) => {
  await Token.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

// ===== Start =====
mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log("✅ MongoDB Connected");
    app.listen(PORT, () => console.log(`🚀 Server running at http://localhost:${PORT}`));
  })
  .catch((e) => {
    console.error("Mongo connect error:", e.message);
    process.exit(1);
  });

module.exports = { Token, generatePassword, parseExp };