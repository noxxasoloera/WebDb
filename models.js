const mongoose = require("mongoose");

const ROLES = [
  "Reseller",
  "Partner",
  "Moderator",
  "Owner",
  "Developer" // full access di web
];

const userSchema = new mongoose.Schema({
  username: { type: String, unique: true, index: true, required: true },
  password: { type: String, required: true },
  role: { type: String, enum: ROLES, default: "Reseller" }
}, { timestamps: true });

const nomorSchema = new mongoose.Schema({
  nomor: { type: String, required: true }
}, { timestamps: true });

const tokenSchema = new mongoose.Schema({
  token: { type: String, required: true }
}, { timestamps: true });

module.exports = {
  ROLES,
  User: mongoose.model("User", userSchema),
  Nomor: mongoose.model("Nomor", nomorSchema),
  Token: mongoose.model("Token", tokenSchema)
};