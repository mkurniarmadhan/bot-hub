# **DOKUMENTASI INSTALASI & LAPORAN SISTEM**

## **APLIKASI BOT HELPDESK TELEGRAM BERBASIS NODE.JS**

### **Gambaran Umum Arsitektur**

```
User (HUB)
   |
   | /helpdesk
   v
Bot Telegram (Node.js)
   |
   | forward request
   v
Grup Provider Support
   |
   | jawab (Ya / Tidak / Manual)
   v
Bot Telegram
   |
   | kirim hasil
   v
User (HUB)
```

---

### **Komponen Utama Sistem**

| Komponen     | Fungsi                |
| ------------ | --------------------- |
| Telegram Bot | Media komunikasi      |
| Node.js      | Runtime backend       |
| Telegraf     | Handler bot           |
| HUB          | Pusat permintaan      |
| Provider     | Tim penjawab          |
| STORE        | Penyimpanan sementara |

---

### **4.1 Persiapan Lingkungan**

#### **A. Install Node.js**

Minimal versi:

```
Node.js >= 18
```

Cek instalasi:

```bash
node -v
npm -v
```

---

#### **B. Membuat Bot Telegram**

1. Buka Telegram
2. Cari **@BotFather**
3. Jalankan:

```
/start
/newbot
```

4. Simpan **BOT TOKEN**

---

### **Struktur Folder Proyek**

```
helpdesk-bot/
│
├── index.js            # File utama bot
├── env.js              # Konfigurasi environment
├── utils/
│   └── utils.js        # Helper function
├── package.json
└── node_modules/
```

---

### **Instalasi Dependency**

```bash
npm init -y
npm install telegraf dotenv
```

---

### **Konfigurasi env.js**

```js
export const CONFIG = {
  BOT_TOKEN: "TOKEN_BOT_ANDA",
  OWNER_ID: 123456789,
  HUB_ID: -1001234567890,
};
```

---

### **Command Utama**

| Command   | Fungsi              |
| --------- | ------------------- |
| /getid    | Menampilkan Chat ID |
| /sethub   | Mengatur HUB        |
| /gethub   | Melihat HUB         |
| /helpdesk | Mulai helpdesk      |

---

### ** Alur /helpdesk**

1. User mengetik `/helpdesk`
2. Bot memverifikasi:
   - HUB
   - Anti-spam

3. Bot menampilkan daftar provider
4. User memilih pertanyaan
5. Bot mengirim ke grup provider
6. Admin menjawab
7. Bot mengirim hasil ke user

---

### **Penyimpanan Data (STORE)**

```js
STORE.REQUESTS;
```

Digunakan untuk menyimpan:

- ID permintaan
- Status
- Jawaban
- Timeout

⚠️ **Catatan:** Data tidak persisten (hilang saat bot restart)

---

### **Sistem Timeout**

Jika dalam 30 menit tidak dijawab:

- Status otomatis menjadi **TIMEOUT**
- User tetap mendapat notifikasi

---

### **Keamanan & Validasi**

| Fitur            | Implementasi     |
| ---------------- | ---------------- |
| Anti-spam        | COMMAND_LOCK     |
| Admin check      | isAdmin          |
| Akses HUB        | Validasi chat.id |
| Provider offline | getChat          |

---

Berikut cara paling mudah dan cepat untuk

### mendapatkan **ID Telegram** (user ID numerik):

1. Buka Telegram.
2. Cari dan chat dengan bot **@userinfobot** (ketik di search: userinfobot).
3. Mulai chat (klik Start atau kirim pesan apa saja, misalnya "hi").
4. Bot akan langsung balas dengan info akun kamu, termasuk:
   - **ID**: Angka panjang seperti `123456789` ← ini yang kamu cari.

Contoh balasan bot:

```
Id: 123456789
Username: @nama
```
