# 🚀 Database 3D + Telegram Bot

Project ini adalah **Website Dashboard 3D** dengan backend **Express.js + MongoDB** serta integrasi **Telegram Bot**.  
Dibuat untuk mengelola **Users** (Owner, Partner, Reseller) dan **Tokens** dengan role-based access control.  


## ✨ Fitur
- **Website 3D (Frontend)**:
  - Login dengan **username + password**
  - Dashboard interaktif dengan tema **ungu, biru, hitam**
  - Kelola **Token** (Add, List, Delete)
  - Menu **Profile** (lihat username, password, role, exp)
  - Hak akses sesuai role:
    - **Owner**: Add Partner, Reseller, Token + List/Delete User
    - **Partner**: Add Reseller, Token
    - **Reseller**: Add Token
- **Backend (Express + MongoDB)**:
  - API untuk login, user management, token management
  - Penyimpanan data di MongoDB (`User`, `Token`)
- **Telegram Bot**:
  - Command `/start` untuk menampilkan menu
  - `/createuser <username> <password> <role> <30d>` → Buat user baru dengan exp
  - `/listuser` → List semua user
  - `/deluser <id>` → Hapus user
  - `/addtoken`, `/listtoken`, `/deltoken` → Kelola token via bot



## 📂 Struktur Project

. ├── login.html        # Halaman login ├── index.html        # Dashboard utama ├── server.js         # Backend Express + API ├── bot.js            # Telegram Bot handler ├── config.js         # Konfigurasi (Mongo URI, Bot Token, dll) ├── package.json      # Dependency Node.js └── README.md         # Dokumentasi ini



## ⚙️ Instalasi
1. Clone repository:
   ```bash
   git clone https://github.com/username/repo-name.git
   cd repo-name

2. Install dependency:

npm install


3. Konfigurasi MongoDB & Token Bot di config.js:

module.exports = {
  mongoURI: "mongodb://127.0.0.1:27017/db3d",
  botToken: "YOUR_TELEGRAM_BOT_TOKEN"
};


4. Jalankan server:

npm run start

atau

node server.js


5. Jalankan bot Telegram:

npm run bot

atau

node bot.js




🌐 Deploy

Frontend bisa dipasang di GitHub Pages / Vercel / Netlify (gunakan raw GitHub link untuk asset).

Backend bisa di-deploy ke Render / Railway / Heroku / VPS.

Pastikan MongoDB (Atlas atau self-hosted) sudah aktif.





👤 Roles

Owner → kontrol penuh (user & token)

Partner → bisa buat reseller & token

Reseller → bisa buat token

Semua Role → bisa add/list/del token via web




📌 Catatan

Gunakan username/password dari MongoDB User collection untuk login di login.html.

Exp user otomatis ditambahkan sesuai input (30d, 60d, dll) ketika membuat user via bot.

Tampilan dashboard sudah 3D + HD dengan warna ungu, biru, hitam.



🖼️ Preview



📜 License

MIT License © 2025
