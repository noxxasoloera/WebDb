module.exports = {
  PORT: process.env.PORT || 3000,
  MONGO_URI: process.env.MONGO_URI || "mongodb+srv://noxxa:pass1@database.fmpsmzm.mongodb.net/?retryWrites=true&w=majority&appName=Database",

  // ===== GitHub (untuk users.json) =====
  GITHUB: {
    OWNER: process.env.GH_OWNER || "noxxasoloera",
    REPO: process.env.GH_REPO || "WebDb",
    BRANCH: process.env.GH_BRANCH || "main",
    FILE_PATH: process.env.GH_FILE || "users.json", // letak users.json di repo
    TOKEN: process.env.GH_TOKEN || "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" // wajib: repo scope
  },

  // Raw URL untuk login cepat dari frontend (baca-only)
  GITHUB_USERS_RAW_URL:
    process.env.GH_RAW ||
    "https://github.com/noxxasoloera/WebDb/blob/main/users.json",

  // Telegram
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN || "8357673840:AAG41QODnVe7cedUTtnx0nlw56gAr4auH6g"
};