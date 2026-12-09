# KAT SM — Centralized Affiliate & Business Management System

Implementasi SRS KAT SM v1.0. Web dashboard untuk Admin Pusat dan Tim Operasional. Dashboard ini mengelola affiliate, produk (BDK/AJS), referral tracking, leads, penjualan, pembayaran, komisi, saldo iklan, event, tiket, landing page, iklan, business presentation, laporan, dan audit log.

## Stack

| Lapisan | Teknologi |
|---|---|
| Framework | Next.js 15 (App Router) + TypeScript + React 19 |
| Database | MySQL 8 / MariaDB 10.6+ via Prisma 6 |
| Auth | Sesi JWT (jose) di cookie httpOnly + bcrypt, RBAC per modul × aksi |
| UI | Tailwind CSS 3, lucide-react, Recharts |
| Ekspor | ExcelJS (XLSX) |

## Menjalankan secara lokal

```bash
cp .env.example .env          # isi DATABASE_URL, AUTH_SECRET, dll.
npm install
npx prisma db push            # buat tabel
npm run db:seed               # role, Super Admin, produk BDK & AJS, pengaturan
# opsional, data demo:
SEED_DEMO=1 npm run db:seed
npm run dev                   # http://localhost:3100
```

Login awal memakai `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` dari `.env`. **Segera ganti password setelah login pertama.**

## Struktur

```
app/
  admin/...            Dashboard admin (semua modul)
  login, lupa-password, reset-password/[token]
  daftar-affiliate     Form publik pendaftaran affiliate
  r/[code]/[product]   Referral link → catat kunjungan → redirect
  p/[slug]             Landing page publik (template)
  tiket/[slug]         Pembelian tiket publik (kuota affiliate / pusat)
  bayar/[orderNo]      Invoice + upload bukti / payment gateway
  api/v1/webhooks/bdk  Webhook integrasi bisnisdikorea.com
  api/v1/webhooks/payment/[provider]  Webhook Xendit / Midtrans
  api/v1/leads         API publik pembuatan leads
lib/
  services/            Logika bisnis (wallet ledger, komisi, order, pembayaran, tracking, leads)
  auth.ts, permissions.ts, audit.ts, notify.ts
prisma/schema.prisma   Skema database seluruh modul
```

## Prinsip penting

- **Uang** disimpan sebagai integer rupiah.
- **Saldo iklan** dihitung dari `wallet_ledger`, yang hanya bisa ditambah (append-only), lewat `postLedger()`. Saldo dibedakan menjadi *tersedia*, *dialokasikan*, dan *terpakai*.
- **Komisi** dibuat otomatis saat order berstatus `PAID`. Persentase dan dasar hitung disimpan sebagai snapshot. Unik per order, sehingga tidak bisa tercatat ganda. Refund membuat pembalikan komisi.
- **Atribusi** memakai *first eligible affiliate touch* berdasarkan visitor ID pseudonim (cookie `katsm_vid`), bukan nomor WA/email.
- **Kuota tiket** dikurangi secara atomik (`UPDATE ... WHERE remaining >= n`). Bila kuota habis, penjualan dialihkan ke pusat.
- **Audit log** mencatat aktor, aksi, modul, record, data sebelum/sesudah, dan IP.

## Integrasi BDK

Lihat `docs/INTEGRASI-BDK.md`. Ringkasnya:

1. Affiliate membagikan link `https://<domain-katsm>/r/AFF001/bdk`.
2. KAT SM mencatat klik, lalu mengarahkan ke `bisnisdikorea.com/daftar?ref=AFF001&vid=...`.
3. Sistem BDK mengirim webhook bertanda tangan HMAC ke `/api/v1/webhooks/bdk` saat ada pendaftaran, pembayaran lunas, atau refund.
4. KAT SM membuat lead dan order, menghitung komisi, lalu mengkredit saldo iklan affiliate.

## Deployment (VPS, sama seperti BDK)

```bash
npm ci && npx prisma db push && npm run build
pm2 start npm --name katsm -- start
```

Pasang Nginx sebagai reverse proxy ke port 3100. Folder `public/uploads/` harus dapat ditulis dan ikut di-backup.
