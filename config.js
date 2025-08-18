module.exports = {
  PORT: process.env.PORT || 3000,
  MONGO_URI: process.env.MONGO_URI || "mongodb+srv://noxxa:pass1@database.fmpsmzm.mongodb.net/?retryWrites=true&w=majority&appName=Database",
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN || "8357673840:AAG41QODnVe7cedUTtnx0nlw56gAr4auH6g",
  // Ganti sesuai repo kamu yang berisi users.json (format contoh ada di bawah)
  GITHUB_USERS_RAW_URL:
    process.env.GITHUB_USERS_RAW_URL ||
    "https://raw.githubusercontent.com/noxxasoloera/WebDb/main/users.json"
};