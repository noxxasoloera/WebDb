# 🚀 RBAC Web + Telegram Bot

Project ini adalah **Website Database + Telegram Bot** dengan sistem **Role-Based Access Control (RBAC)** terhubung MongoDB & JWT Authentication.

## 📌 Fitur Utama
- 🔑 **Login dengan JWT** (username + password dari bot)
- 👥 **Role Hierarchy**
  - Reseller → add/del nomor/token
  - Partner → tambah reseller + add/del nomor/token
  - Moderator → tambah partner + add/del nomor/token
  - Owner → tambah moderator + list nomor/token + add/del
  - Developer → tambah owner + full akses
- 🤖 **Telegram Bot** integrasi
  - `/addreseller`, `/addpartner`, `/addmoderator`, `/addowner`
  - `/addnomor`, `/addtoken`, `/delnomor`, `/deltoken`, `/listnomor`, `/listtoken`
- 🌐 **Website Dashboard** (HD + 3D UI, ungu + biru + hitam)
  - Login
  - Tambah/Hapus Nomor & Token
  - List (khusus Owner)

## 📂 Struktur Project

├── index.html   # Frontend login + dashboard UI (HD + 3D) ├── server.js    # Backend Express + JWT + MongoDB ├── bot.js       # Telegram Bot Handler ├── models.js    # Mongoose Schema (User, Nomor, Token) ├── package.json # Dependencies & scripts

## ⚙️ Instalasi
1. Clone repository
```bash
git clone <repo-url>
cd <repo-folder>

2. Install dependencies



npm install

3. Buat file .env



MONGO_URI=mongodb://localhost:27017/rbacdb
JWT_SECRET=secretjwtkey
TELEGRAM_TOKEN=your-telegram-bot-token
DEV_ID=123456789  # telegram user id developer

4. Jalankan server



node server.js

5. Jalankan bot



node bot.js

📖 Alur Penggunaan

1. Developer buat Owner via bot (/addowner username).


2. Owner bisa buat Moderator, moderator buat Partner, dst.


3. User login di website pakai username + password dari bot.


4. Website akan memberi akses menu sesuai role.



🛠 Dependencies

express

mongoose

bcryptjs

jsonwebtoken

node-telegram-bot-api

dotenv


📜 Lisensi

MIT License © 2025
