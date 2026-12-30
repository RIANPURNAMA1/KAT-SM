# Deployment KAT SM ke VPS (tanpa Docker) — suksesmendunia.com

Panduan memasang **KAT SM** (portal affiliate + admin) di VPS Ubuntu memakai **Node.js + PM2 + Nginx + MySQL**,
lalu menghubungkannya dengan **LP-BISNIS-DI-KOREA (BDK, bisnisdikorea.com)** yang sudah berjalan di VPS yang sama.

> Dokumen ini mengikuti pola `LP-BISNIS-DI-KOREA/DEPLOYMENT.md`. Semua nilai berformat `GANTI_...` / `<...>` wajib
> diisi sendiri. **Jangan menaruh password, token, atau secret asli di dokumen ini maupun di Git.**

## 0. Gambaran arsitektur

```
Pengunjung ──► Cloudflare/DNS ──► Nginx :443 ─┬─► suksesmendunia.com    → KAT SM  (Next.js, PM2, port 3100)
                                              └─► bisnisdikorea.com     → BDK     (Next.js, PM2, port PORT_BDK)

KAT SM ──(SQL SELECT, user read-only)──────────► MySQL database BDK
KAT SM ──(HTTP + header x-katsm-token)─────────► BDK  http://127.0.0.1:PORT_BDK (aksi tulis lewat API)
BDK    ──(HTTP GET /api/v1/affiliates/<kode>)──► KAT SM http://127.0.0.1:3100 (nama affiliate di form /daftar)
```

| Item | KAT SM | BDK (sudah ada) |
|---|---|---|
| Domain | `suksesmendunia.com` (+ `www`) | `bisnisdikorea.com` |
| Folder | `/var/www/suksesmendunia` | `/var/www/bisnis-korea` |
| Port internal | `3100` | `PORT_BDK` (cek: `ss -lntp \| grep -i next`) |
| Nama proses PM2 | `katsm` | `bisnis-korea` |
| Database | `katsm` | `bisnis_korea` |
| Next.js | 15 | 14 |

> **Cek port dulu.** VPS biasanya menjalankan banyak aplikasi lain. Jalankan `ss -lntp` sebelum memilih port dan jangan
> mengira port BDK = 3002: Next.js tampil dengan nama proses `next-server`, bukan `node`, jadi `grep node` tidak menemukannya.
> Cari port BDK dengan `ss -lntp | grep -i next`, lalu pakai angka itu di setiap `PORT_BDK` di dokumen ini.
> Salah port berakibat 404 dari aplikasi lain (mis. wa-blast di 3002, gaswa-api di 3000).

Kedua aplikasi **berbagi satu server MySQL & satu Nginx**, tetapi database, folder, port, dan user databasenya terpisah.

## 1. Prasyarat

- VPS Ubuntu 22.04/24.04 dengan akses root/sudo (RAM minimal 2 GB; 4 GB disarankan karena dua aplikasi Next.js + `next build`).
- Domain `suksesmendunia.com` sudah dimiliki dan bisa diatur DNS-nya.
- Repository Git KAT SM (private/public) atau cara lain memindahkan kode.
- Node.js 20 LTS, PM2, Nginx, MySQL sudah terpasang dari deployment BDK. Kalau belum, ikuti bagian 2.

## 2. Persiapan server

```bash
ssh root@IP_VPS

apt update && apt upgrade -y
apt install -y curl git nginx mysql-server build-essential

# Node.js 20 + PM2 (lewati bila sudah terpasang untuk BDK)
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs
npm install -g pm2

node -v && npm -v && pm2 -v
```

Disarankan menjalankan aplikasi dengan user non-root (mis. `deploy`):

```bash
adduser --disabled-password --gecos "" deploy
mkdir -p /var/www/suksesmendunia
chown -R deploy:deploy /var/www/suksesmendunia
```

> Perintah `git`, `npm`, dan `pm2` di bawah dijalankan sebagai user `deploy` (`su - deploy`).
> Bila BDK selama ini berjalan sebagai root, boleh dibuat sama — yang penting konsisten, karena folder
> `storage/`, `public/uploads/`, dan `.wa-session/` harus bisa ditulis oleh user yang menjalankan PM2.

## 3. Arahkan DNS domain

Di panel DNS `suksesmendunia.com` buat record berikut:

| Nama | Tipe | Nilai |
|---|---|---|
| `suksesmendunia.com` | A | `IP_VPS` |
| `www.suksesmendunia.com` | CNAME | `suksesmendunia.com` |

Kalau memakai Cloudflare, lihat catatan khusus di bagian 12. Untuk penerbitan sertifikat pertama (bagian 9), paling mudah
set **DNS only** (awan abu-abu) dulu, lalu boleh diaktifkan Proxied setelah SSL jadi.

Cek propagasi:

```bash
dig +short suksesmendunia.com
```

## 4. Database MySQL

```bash
sudo mysql
```

```sql
-- Database & user utama KAT SM (baca-tulis)
CREATE DATABASE katsm CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'katsm_user'@'localhost' IDENTIFIED BY 'GANTI_PASSWORD_KUAT_1';
GRANT ALL PRIVILEGES ON katsm.* TO 'katsm_user'@'localhost';

-- User READ-ONLY ke database BDK (untuk fitur "Data BDK" di KAT SM)
CREATE USER 'katsm_ro'@'localhost' IDENTIFIED BY 'GANTI_PASSWORD_KUAT_2';
GRANT SELECT ON bisnis_korea.* TO 'katsm_ro'@'localhost';

FLUSH PRIVILEGES;
EXIT;
```

- `katsm_ro` **hanya SELECT**. Kode KAT SM memang menolak query selain SELECT, tetapi hak akses database tetap harus dibatasi.
- Nama database BDK (`bisnis_korea`) disesuaikan dengan `DATABASE_URL` di `.env` BDK.
- Jangan membuka port 3306 ke publik (lihat firewall, bagian 10).

## 5. Ambil kode & install dependency

```bash
su - deploy
cd /var/www/suksesmendunia
git clone <REPO_URL_KAT_SM> .
npm ci
```

> Repository yang di-clone harus berisi isi folder `KAT-SM` (ada `package.json` di root). Jika `KAT-SM` adalah
> subfolder monorepo, clone ke folder lain lalu arahkan `cwd` PM2 ke subfolder tersebut.

## 6. Konfigurasi environment (`.env`)

```bash
cp .env.example .env
nano .env
chmod 600 .env
```

Isi untuk production:

```dotenv
# --- Database ---
DATABASE_URL="mysql://katsm_user:GANTI_PASSWORD_KUAT_1@127.0.0.1:3306/katsm"

# --- Sesi (JWT) --- wajib acak & panjang. Buat: node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
AUTH_SECRET="GANTI_HASIL_GENERATE"

# --- URL publik (dipakai untuk link referral, invoice, email, WA). DIBACA SAAT BUILD ---
NEXT_PUBLIC_APP_URL="https://suksesmendunia.com"

# --- Akun Super Admin awal (hanya dipakai `npm run db:seed`) ---
SEED_ADMIN_EMAIL="admin@suksesmendunia.com"
SEED_ADMIN_PASSWORD="GANTI_PASSWORD_ADMIN_KUAT"

# --- Integrasi BDK ---
# Baca data pendaftar BDK (user read-only dari bagian 4)
BDK_DATABASE_URL="mysql://katsm_ro:GANTI_PASSWORD_KUAT_2@127.0.0.1:3306/bisnis_korea"
# Aksi tulis ke BDK lewat API. Same-VPS → pakai alamat lokal (tidak lewat Cloudflare)
BDK_API_URL="http://127.0.0.1:PORT_BDK"
BDK_API_TOKEN="GANTI_TOKEN_MIN_16_KARAKTER"     # HARUS sama dengan KATSM_API_TOKEN di .env BDK
BDK_PUBLIC_URL="https://bisnisdikorea.com"
# Secret HMAC webhook (cuma dipakai bila BDK mengirim webhook; lihat docs/INTEGRASI-BDK.md)
BDK_WEBHOOK_SECRET="GANTI_SECRET_WEBHOOK"

# --- Link referral/landing eksternal yang boleh memanggil POST /api/v1/leads (pisahkan koma) ---
LEADS_API_ALLOWED_ORIGINS="https://bisnisdikorea.com,https://www.bisnisdikorea.com"

# --- Opsional ---
XENDIT_SECRET_KEY=""
XENDIT_CALLBACK_TOKEN=""
MIDTRANS_SERVER_KEY=""
MIDTRANS_IS_PRODUCTION="true"
OPENAI_API_KEY=""
OPENAI_SCREENING_MODEL=""
AI_AUTO_APPROVE=""
# Lokasi sesi WhatsApp (default: <folder app>/.wa-session)
WA_SESSION_DIR="/var/www/suksesmendunia/.wa-session"
```

Penting:

- `NEXT_PUBLIC_APP_URL` ikut **ditanam saat `npm run build`**. Bila diubah, wajib build ulang.
- `AUTH_SECRET` jangan diganti setelah dipakai, karena semua sesi login akan tidak valid.
- Token `BDK_API_TOKEN` dibuat sendiri (min. 16 karakter), lalu **nilai yang sama** dimasukkan ke `KATSM_API_TOKEN` di BDK (bagian 11).
- Jangan commit `.env` ke Git.

## 7. Buat tabel & akun admin

KAT SM belum memakai folder `prisma/migrations`, sehingga struktur tabel dibuat dengan `db push`:

```bash
npx prisma generate
npx prisma db push
npm run db:seed          # jalankan SEKALI untuk Super Admin awal
```

- Segera login ke `/admin` lalu **ganti password admin** yang dipakai saat seed.
- `db push` aman untuk instalasi pertama. Untuk update yang mengubah skema pada data produksi, **backup dulu** (bagian 13) dan
  perhatikan peringatan Prisma — jangan menjawab ya pada perintah yang menghapus kolom/tabel berisi data.

## 8. Build & uji jalan

```bash
npm run build

# uji manual (Ctrl+C untuk berhenti)
npm run start            # sudah memakai port 3100 (lihat script di package.json)
```

Di terminal lain:

```bash
curl -I http://127.0.0.1:3100
```

## 9. PM2

Buat `/var/www/suksesmendunia/ecosystem.config.js`:

```js
module.exports = {
  apps: [
    {
      name: "katsm",
      cwd: "/var/www/suksesmendunia",
      script: "npm",
      args: "run start",          // = next start -p 3100
      env: { NODE_ENV: "production" },
      instances: 1,               // JANGAN lebih dari 1: koneksi WhatsApp (Baileys) & job terjadwal berjalan di proses ini
      exec_mode: "fork",
      autorestart: true,
      max_memory_restart: "800M",
      time: true,
    },
  ],
};
```

```bash
pm2 start ecosystem.config.js
pm2 save
pm2 startup               # jalankan perintah sudo yang ditampilkan, lalu `pm2 save` lagi

pm2 status
pm2 logs katsm --lines 100
```

> Sengaja **1 instance fork**. Aplikasi menyimpan sesi WhatsApp dan menjalankan job kedaluwarsa invoice di dalam proses;
> mode cluster akan membuat keduanya berjalan ganda.

## 10. Nginx + HTTPS + firewall

### 10.1 Virtual host

```bash
nano /etc/nginx/sites-available/suksesmendunia.com
```

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name suksesmendunia.com www.suksesmendunia.com;

    # Upload video affiliate / file kelas / bukti bayar
    client_max_body_size 210M;
    client_body_timeout 300s;

    location / {
        proxy_pass http://127.0.0.1:3100;
        proxy_http_version 1.1;

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";

        proxy_connect_timeout 300s;
        proxy_send_timeout 300s;
        proxy_read_timeout 300s;
    }
}
```

```bash
ln -s /etc/nginx/sites-available/suksesmendunia.com /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
```

### 10.2 SSL (Let's Encrypt)

```bash
apt install -y certbot python3-certbot-nginx
certbot --nginx -d suksesmendunia.com -d www.suksesmendunia.com
# pilih redirect HTTP → HTTPS
certbot renew --dry-run
```

(Opsional) arahkan `www` ke domain utama — tambahkan di blok `server` HTTPS yang dibuat certbot:

```nginx
if ($host = www.suksesmendunia.com) { return 301 https://suksesmendunia.com$request_uri; }
```

### 10.3 Firewall

```bash
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw enable
ufw status
```

**Jangan** membuka port `3100`, `PORT_BDK`, atau `3306` ke publik. Ketiganya hanya diakses lewat `127.0.0.1`.

## 11. Integrasi dengan LP-BISNIS-DI-KOREA (bisnisdikorea.com)

Ada tiga jalur yang aktif di kode saat ini.

### 11.1 Jalur referral: KAT SM → BDK

1. Affiliate membagikan link `https://suksesmendunia.com/r/<KODE>/<produk>` (mis. `/r/DSS00001/bdk`).
2. KAT SM mencatat kunjungan (visitor ID pseudonim di cookie), lalu **redirect 302**:
   - bila produk punya **landing page berstatus Published** di KAT SM → ke `/p/<slug>?ref=<KODE>`;
   - bila tidak, ke **URL eksternal produk** → `https://bisnisdikorea.com/?ref=<KODE>&vid=<visitorId>` (+ `utm_*` bila ada).
3. Form `/daftar` di BDK membaca `ref`, `vid`, dan `utm_source`, lalu menyimpannya di kolom `katsm_ref`, `katsm_vid`,
   `katsm_source` pada tabel pendaftaran BDK.

Agar link affiliate BDK menuju beranda BDK: di **Admin KAT SM → Products**, produk berkode `BDK` harus mengisi
**External URL** = `https://bisnisdikorea.com/` (beranda; `ref` disimpan di cookie 30 hari lalu dipakai saat peserta mengisi `/daftar`) dan **tidak** memiliki landing page Published.
Selain itu cukup pastikan `NEXT_PUBLIC_APP_URL` KAT SM sudah benar.

### 11.2 Nama affiliate di form `/daftar`: BDK → KAT SM

Server BDK memanggil `GET {KATSM_URL}/api/v1/affiliates/<KODE>` untuk menampilkan nama affiliate di form pendaftaran.
Edit `.env` BDK (`/var/www/bisnis-korea/.env`) — tambahkan/ubah:

```dotenv
# Alamat KAT SM (server-ke-server, cukup lokal karena satu VPS)
KATSM_URL="http://127.0.0.1:3100"

# Token server-ke-server (min. 16 karakter). NILAI SAMA dengan BDK_API_TOKEN di .env KAT SM.
KATSM_API_TOKEN="GANTI_TOKEN_MIN_16_KARAKTER"
```

Lalu muat ulang BDK:

```bash
cd /var/www/bisnis-korea
pm2 restart bisnis-korea --update-env
```

> Bila KAT SM dan BDK nanti berada di server berbeda, ganti `KATSM_URL` menjadi `https://suksesmendunia.com`
> dan `BDK_API_URL` (di KAT SM) menjadi `https://bisnisdikorea.com`.

### 11.3 Data pendaftar & aksi: KAT SM → BDK

- **Baca**: KAT SM membaca tabel BDK lewat `BDK_DATABASE_URL` (user `katsm_ro`, SELECT saja) untuk halaman Data BDK dan
  perhitungan join/komisi.
- **Keuangan BDK** (`/admin/bdk/keuangan`): baca saja dari tabel `keuangan_*`. BDK harus sudah memakai versi dengan fitur
  Keuangan dan migrasinya sudah dijalankan. Aksesnya diatur di Admin & Role lewat modul **Keuangan BDK** (izin Lihat);
  selain Super Admin, role lain tidak punya izin ini sampai dicentang.
- **Tulis**: aksi admin (mis. mengelola status/akses) dikirim ke API BDK memakai header `x-katsm-token`
  (`BDK_API_URL` + `BDK_API_TOKEN`). Token ini tidak pernah dikirim ke browser.

### 11.4 Webhook (opsional / belum diaktifkan di BDK)

KAT SM menyediakan `POST /api/v1/webhooks/bdk` (HMAC `X-KATSM-Signature`), tetapi **kode BDK saat ini belum mengirim webhook**.
Kontrak lengkapnya ada di `docs/INTEGRASI-BDK.md`. Jika nanti diaktifkan, isi `BDK_WEBHOOK_SECRET` yang sama di kedua sisi
dan arahkan URL webhook BDK ke `https://suksesmendunia.com/api/v1/webhooks/bdk`.

### 11.5 Uji integrasi setelah deploy

```bash
# 1) KAT SM hidup
curl -I https://suksesmendunia.com/login

# 2) Redirect referral menuju BDK (ganti DSS00001 dengan kode affiliate nyata)
curl -sI https://suksesmendunia.com/r/DSS00001/bdk | grep -i '^location'
#   → location: https://bisnisdikorea.com/?ref=DSS00001&vid=...   (tujuan = External URL produk BDK)

# 3) BDK bisa mengambil nama affiliate dari KAT SM
curl -s "https://bisnisdikorea.com/api/katsm/affiliate?ref=DSS00001"
#   → {"found":true,"name":"...","code":"DSS00001"}

# 4) Dari VPS, KAT SM bisa menjangkau API BDK
curl -s -o /dev/null -w "%{http_code}\n" -H "x-katsm-token: ISI_TOKEN" http://127.0.0.1:PORT_BDK/api/status-join   # harus 200
```

Lalu uji manual: buka link referral, daftar di BDK, dan pastikan pendaftar muncul di **Admin KAT SM → Data BDK**
dengan kode affiliate yang benar.

## 12. Catatan Cloudflare (jika DNS Proxied)

- Pasang SSL mode **Full (strict)** setelah sertifikat Let's Encrypt terpasang.
- Cloudflare membatasi body ±100 MB dan timeout origin ±100 detik. Upload video besar di admin (`/admin/affiliate-videos`)
  bisa gagal; gunakan link YouTube/URL atau set sementara **DNS only**.
- Panggilan server-ke-server antar aplikasi **jangan lewat domain publik** bila bisa — pakai `127.0.0.1` seperti di atas.

## 13. Update / redeploy

```bash
su - deploy
cd /var/www/suksesmendunia

git pull
npm ci
npx prisma generate
# Hanya bila skema berubah — BACKUP DULU (bagian 14), baca peringatan Prisma:
npx prisma db push

npm run build          # pastikan sukses sebelum restart
pm2 restart katsm --update-env
pm2 logs katsm --lines 100
```

**Video tutorial member** tidak ada di repo. Salin `tutorial-member.mp4` dan `tutorial-member.jpg` ke
`/var/www/suksesmendunia/public/tutorial/` **sebelum** restart (`next start` hanya melayani file `public/` yang sudah ada saat
aplikasi dijalankan). Bila file belum ada, halaman tutorial tetap terbuka tetapi videonya tidak bisa diputar.

Setelah mengubah `.env` cukup `pm2 restart katsm --update-env` (kecuali `NEXT_PUBLIC_*` → wajib `npm run build` ulang).
Bila build gagal, **jangan restart** — versi lama tetap melayani pengunjung.

## 14. Backup

Yang perlu dibackup (bukan hanya database):

| Data | Lokasi |
|---|---|
| Database | MySQL `katsm` |
| Upload (bukti bayar, materi promo, dll.) | `/var/www/suksesmendunia/public/uploads/` |
| Video affiliate & file kelas | `/var/www/suksesmendunia/storage/` |
| Sesi WhatsApp (agar tak perlu scan QR ulang) | `/var/www/suksesmendunia/.wa-session/` |
| Konfigurasi | `/var/www/suksesmendunia/.env` (simpan di tempat aman, bukan di Git) |

```bash
mkdir -p /root/backup
mysqldump --single-transaction --routines --triggers katsm | gzip > /root/backup/katsm_$(date +%F).sql.gz
tar czf /root/backup/katsm_files_$(date +%F).tar.gz -C /var/www/suksesmendunia public/uploads storage .wa-session
```

Jadwalkan harian lewat cron (`crontab -e`) dan salin hasilnya ke luar VPS secara berkala. Uji proses restore sebelum mengandalkannya.

## 15. Checklist go-live

- [ ] DNS `suksesmendunia.com` mengarah ke VPS & HTTPS aktif
- [ ] `.env` terisi (secret acak, `NEXT_PUBLIC_APP_URL` = domain https) dan `chmod 600`
- [ ] `npx prisma db push` + `npm run db:seed` sukses, password admin sudah diganti
- [ ] `pm2 status` → `katsm` **online**, `pm2 save` + `pm2 startup` dijalankan
- [ ] Token `BDK_API_TOKEN` (KAT SM) = `KATSM_API_TOKEN` (BDK), BDK sudah `pm2 restart --update-env`
- [ ] Uji referral `/r/<KODE>/bdk` → `bisnisdikorea.com/?ref=...`, lalu buka `/daftar` dari tombol beranda dan pastikan pendaftar tercatat atas kode member
- [ ] Data BDK tampil di admin KAT SM (user `katsm_ro` bekerja)
- [ ] Port 3100/PORT_BDK/3306 tidak terbuka ke publik
- [ ] Backup harian terjadwal

## 16. Troubleshooting

| Gejala | Pemeriksaan |
|---|---|
| 502 Bad Gateway | `pm2 status`, `pm2 logs katsm`, pastikan port 3100 (`ss -lntp \| grep 3100`) |
| Redirect/link referral masih `localhost` | `NEXT_PUBLIC_APP_URL` salah saat build → perbaiki `.env`, `npm run build`, restart |
| Login admin terus kembali ke `/login` | `AUTH_SECRET` kosong/berubah; hapus cookie browser lalu login ulang |
| Prisma gagal konek | cek `DATABASE_URL`, `systemctl status mysql`, user/password |
| Halaman Data BDK kosong / error | cek `BDK_DATABASE_URL`, hak SELECT user `katsm_ro`, nama database BDK |
| Nama affiliate tidak muncul di `/daftar` BDK | `KATSM_URL` di `.env` BDK, restart dengan `--update-env`, uji `curl http://127.0.0.1:3100/api/v1/affiliates/KODE` |
| Aksi tulis ke BDK ditolak (401/403) | token `BDK_API_TOKEN` ≠ `KATSM_API_TOKEN` |
| Upload besar gagal (413/504) | `client_body_timeout`, `client_max_body_size` Nginx; batas Cloudflare (bagian 12) |
| WhatsApp minta scan QR lagi | folder `.wa-session` hilang/tidak bisa ditulis user PM2 |
| Build kehabisan memori | tambah swap 2 GB (`fallocate -l 2G /swapfile` …) atau build di mesin lain |
