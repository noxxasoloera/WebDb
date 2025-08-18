const path = require("path");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { User, Nomor, Token } = require("./models");

const app = express();
const PORT = process.env.PORT || 3000;
const MONGO = process.env.MONGO_URI || "mongodb+srv://noxxa:pass1@database.fmpsmzm.mongodb.net/?retryWrites=true&w=majority&appName=Database";
const JWT_SECRET = process.env.JWT_SECRET || "super-secret-demo";

app.use(cors());
app.use(express.json());

mongoose.connect(MONGO).then(()=>console.log("✅ MongoDB connected")).catch(console.error);

// ===== Auth helpers =====
function auth(req, res, next){
  const h = req.headers.authorization || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : null;
  if(!token) return res.status(401).json({error:"Unauthorized"});
  try{
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload; // { id, role, username }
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

// ===== Seed minimal users =====
(async()=>{
  const dev = await User.findOne({ username: "dev" });
  if(!dev){
    const hash = await bcrypt.hash("dev", 10);
    await User.create({ username: "dev", password: hash, role: "Developer" });
    console.log("👨‍💻 Seed Developer: dev/dev");
  }
  const owner = await User.findOne({ username: "owner" });
  if(!owner){
    const hash = await bcrypt.hash("owner", 10);
    await User.create({ username: "owner", password: hash, role: "Owner" });
    console.log("👑 Seed Owner: owner/owner");
  }
})();

// ===== Auth routes =====
app.post("/api/auth/login", async (req, res)=>{
  const { username, password } = req.body;
  const u = await User.findOne({ username });
  if(!u) return res.status(401).json({ error: "User tidak ditemukan" });
  const ok = await bcrypt.compare(password, u.password);
  if(!ok) return res.status(401).json({ error: "Password salah" });
  const token = jwt.sign({ id: u._id, role: u.role, username: u.username }, JWT_SECRET, { expiresIn: "8h" });
  res.json({ token, role: u.role, username: u.username });
});

app.get("/api/auth/me", auth, (req, res)=>{
  res.json({ id: req.user.id, role: req.user.role, username: req.user.username });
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