const path = require("path");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const axios = require("axios");
const { Nomor, Token } = require("./models");

const app = express();
const PORT = process.env.PORT || 3000;
const MONGO = process.env.MONGO_URI || "mongodb+srv://noxxa:pass1@database.fmpsmzm.mongodb.net/?retryWrites=true&w=majority&appName=Database";
const JWT_SECRET = process.env.JWT_SECRET || "super-secret-demo";

// === URL users.json GitHub ===
const USERS_URL = "https://raw.githubusercontent.com/noxxa123/myrepo/main/users.json";

app.use(cors());
app.use(express.json());

mongoose.connect(MONGO)
  .then(() => console.log("✅ MongoDB connected"))
  .catch(console.error);

// ===== Middleware auth =====
function auth(req, res, next){
  const h = req.headers.authorization || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : null;
  if(!token) return res.status(401).json({error:"Unauthorized"});
  try{
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload; // { username, role }
    next();
  }catch(e){
    return res.status(401).json({error:"Invalid token"});
  }
}

function requireRole(...roles){
  return (req, res, next)=>{
    if(!req.user) return res.status(401).json({error:"Unauthorized"});
    if(req.user.role === "Developer") return next();
    if(roles.includes(req.user.role)) return next();
    return res.status(403).json({error:"Forbidden"});
  };
}

// ===== Auth routes (pakai GitHub users.json) =====
app.post("/api/auth/login", async (req, res)=>{
  const { username, password } = req.body;
  try {
    const { data: users } = await axios.get(USERS_URL);
    const u = users.find(x => x.username === username && x.password === password);
    if(!u) return res.status(401).json({ error: "User / Password salah" });

    const token = jwt.sign({ username: u.username, role: u.role }, JWT_SECRET, { expiresIn: "8h" });
    res.json({ token, role: u.role, username: u.username });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal ambil users.json dari GitHub" });
  }
});

app.get("/api/auth/me", auth, (req, res)=>{
  res.json({ username: req.user.username, role: req.user.role });
});

// ===== NOMOR =====
app.get("/api/nomor", auth, requireRole("Owner"), async (req, res)=>{
  const list = await Nomor.find().sort({ createdAt: -1 });
  res.json(list);
});
app.post("/api/nomor", auth, async (req, res)=>{
  const { nomor } = req.body;
  if(!nomor) return res.status(400).json({error:"Nomor diperlukan"});
  const n = await Nomor.create({ nomor });
  res.json(n);
});
app.delete("/api/nomor/:id", auth, async (req, res)=>{
  await Nomor.findByIdAndDelete(req.params.id);
  res.json({ success: true });
});

// ===== TOKEN (Telegram Bot token) =====
app.get("/api/token", auth, requireRole("Owner"), async (req, res)=>{
  const list = await Token.find().sort({ createdAt: -1 });
  res.json(list);
});
app.post("/api/token", auth, async (req, res)=>{
  const { token } = req.body;
  if(!token) return res.status(400).json({error:"Token diperlukan"});
  const t = await Token.create({ token });
  res.json(t);
});
app.delete("/api/token/:id", auth, async (req, res)=>{
  await Token.findByIdAndDelete(req.params.id);
  res.json({ success: true });
});

// ===== static index.html =====
app.use(express.static(path.join(__dirname)));
app.get("/", (req, res)=>{
  res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(PORT, ()=> console.log(`🚀 Server http://localhost:${PORT}`));