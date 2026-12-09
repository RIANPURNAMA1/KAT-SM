# Integrasi Sistem BDK (bisnisdikorea.com) → KAT SM

Dokumen ini menjelaskan kontrak webhook antara sistem pendaftaran **BDK** (`LP-BISNIS-DI-KOREA`) dan **KAT SM**.
Tujuannya: setiap pendaftar BDK yang datang dari link affiliate KAT SM tercatat sebagai **lead**, dan setiap
pembayaran yang valid otomatis menghasilkan **komisi** yang masuk ke **saldo iklan** affiliate.

## 1. Alur

```mermaid
sequenceDiagram
    participant V as Pengunjung
    participant K as KAT SM
    participant B as BDK (bisnisdikorea.com)
    V->>K: klik /r/AFF001/bdk
    K->>K: catat kunjungan (visitor ID pseudonim)
    K-->>V: redirect bisnisdikorea.com/daftar?ref=AFF001&vid=<visitorId>
    V->>B: isi formulir pendaftaran
    B->>B: simpan ref & vid bersama data pendaftaran
    B->>K: webhook registration.created
    K->>K: buat lead + order (atribusi first eligible touch)
    V->>B: bayar
    B->>K: webhook payment.paid
    K->>K: order PAID → komisi 70% → COMMISSION_CREDIT ke saldo iklan
```

Perubahan yang dibutuhkan di sisi BDK:

1. Halaman `/daftar` membaca query `ref` dan `vid`, lalu menyimpannya (mis. kolom baru `katsm_ref`, `katsm_vid`
   di tabel `pendaftaran`, atau cookie yang ikut terkirim saat submit).
2. Setelah pendaftaran tersimpan → kirim `registration.created`.
3. Setelah pembayaran dikonfirmasi (admin / AI screening) → kirim `payment.paid`.
4. Jika pembayaran di-refund → kirim `payment.refunded`.

Kirim webhook untuk **semua** pendaftar (dengan atau tanpa `ref`). Pendaftar tanpa affiliate tetap tercatat
sebagai lead pusat dan tidak menghasilkan komisi.

## 2. Endpoint & keamanan

| | |
|---|---|
| URL | `POST {KATSM_URL}/api/v1/webhooks/bdk` |
| Content-Type | `application/json` |
| Header wajib | `X-KATSM-Signature: sha256=<hex>` |
| Signature | `HMAC-SHA256(raw_body, BDK_WEBHOOK_SECRET)` dalam hex huruf kecil |

- `BDK_WEBHOOK_SECRET` diset sama di `.env` KAT SM dan BDK.
- Signature dihitung dari **string body mentah** yang dikirim (jangan parse-lalu-stringify ulang).
- Signature tidak valid → `401`.

### Idempotensi

Setiap event wajib punya `event_id` unik (mis. `reg-<id pendaftaran>`, `pay-<id pembayaran>`).
Event dengan `event_id` yang sudah diproses dibalas `200 {"duplicate": true}` tanpa diproses ulang —
aman untuk retry. Event yang sebelumnya **gagal** (`FAILED`) akan diproses ulang saat dikirim lagi.

### Kode respons

| Kode | Arti | Tindakan BDK |
|---|---|---|
| 200 | Diterima (diproses / duplikat / diabaikan) | selesai |
| 400 | JSON / envelope tidak valid | perbaiki payload |
| 401 | Signature salah | cek secret |
| 422 | Field `data` tidak valid | perbaiki payload |
| 500 | Gagal diproses (mis. order belum ada) | **retry** dengan backoff |

## 3. Format event

Envelope:

```json
{ "event_id": "reg-1234", "type": "registration.created", "data": { } }
```

### `registration.created`

| Field | Wajib | Keterangan |
|---|---|---|
| `external_id` | ✔ | ID pendaftaran di BDK (unik, dipakai untuk mencocokkan pembayaran) |
| `name` | ✔ | Nama lengkap |
| `whatsapp` | ✔ | Nomor WA (format bebas, dinormalisasi ke `62…`) |
| `email` | | |
| `city` | | Kota/kabupaten |
| `ref` | | Kode affiliate dari query `?ref=` |
| `vid` | | Visitor ID dari query `?vid=` (prioritas utama untuk atribusi) |
| `product_code` | | Default `BDK` |
| `gross_amount` | | Harga sebelum diskon (rupiah). Default harga produk di KAT SM |
| `discount` | | Diskon/kupon (rupiah). Default 0 |

Respons: `{ "received": true, "leadId": 12, "orderNo": "ORD-251207-ABCDE", "isNew": true, "affiliate": "AFF001" }`

### `payment.paid`

| Field | Wajib | Keterangan |
|---|---|---|
| `external_id` | ✔ | Sama dengan `registration.created` |
| `amount` | ✔ | Nominal yang dibayar (rupiah, ≥ total order) |
| `method` | | Info metode (opsional) |

### `payment.refunded`

| Field | Wajib | Keterangan |
|---|---|---|
| `external_id` | ✔ | |
| `reason` | | Alasan refund — komisi affiliate akan dibalik (`COMMISSION_REVERSAL`) |

## 4. Contoh kode sisi BDK (Node.js / Next.js)

```ts
// lib/katsm.ts (di project LP-BISNIS-DI-KOREA)
import crypto from "node:crypto";

const URL = process.env.KATSM_WEBHOOK_URL!;      // https://katsm.example.com/api/v1/webhooks/bdk
const SECRET = process.env.KATSM_WEBHOOK_SECRET!; // = BDK_WEBHOOK_SECRET di KAT SM

export async function sendToKatsm(eventId: string, type: string, data: Record<string, unknown>) {
  const body = JSON.stringify({ event_id: eventId, type, data });
  const signature = "sha256=" + crypto.createHmac("sha256", SECRET).update(body, "utf8").digest("hex");
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-KATSM-Signature": signature },
        body,
      });
      if (res.ok || (res.status >= 400 && res.status < 500)) return res.json(); // 4xx tidak perlu retry
    } catch (e) {
      console.error("[katsm] gagal kirim", type, e);
    }
    await new Promise((r) => setTimeout(r, attempt * 2000));
  }
  // Jangan gagalkan proses utama BDK; catat untuk dikirim ulang (mis. via cron).
}

// Contoh pemakaian setelah pendaftaran tersimpan:
// await sendToKatsm(`reg-${p.id}`, "registration.created", {
//   external_id: String(p.id), name: p.nama, whatsapp: p.whatsapp, email: p.email,
//   city: p.kabupaten, ref: p.katsmRef, vid: p.katsmVid, gross_amount: harga, discount: potonganKupon,
// });
//
// Setelah pembayaran dikonfirmasi:
// await sendToKatsm(`pay-${bayar.id}`, "payment.paid", { external_id: String(p.id), amount: bayar.nominal });
```

## 5. Uji coba lokal

```bash
SECRET=isi_BDK_WEBHOOK_SECRET
BODY='{"event_id":"reg-test-1","type":"registration.created","data":{"external_id":"9001","name":"Uji Coba","whatsapp":"081234567890","ref":"AFF001"}}'
SIG="sha256=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$SECRET" -hex | sed 's/^.* //')"
curl -X POST http://localhost:3100/api/v1/webhooks/bdk -H "Content-Type: application/json" -H "X-KATSM-Signature: $SIG" -d "$BODY"
```

Semua event tercatat di tabel `webhook_events` (status `RECEIVED` / `PROCESSED` / `FAILED` / `IGNORED`) untuk audit.

## 6. API leads publik (landing page eksternal)

`POST /api/v1/leads` — untuk landing page di luar KAT SM yang ingin mendaftarkan lead langsung.

```json
{ "product_code": "BDK", "name": "Budi", "whatsapp": "0812...", "email": "b@x.com", "city": "Bandung", "ref": "AFF001", "vid": "<visitorId>", "website": "" }
```

- `website` adalah honeypot dan harus kosong.
- Origin yang boleh memanggil diatur lewat env `LEADS_API_ALLOWED_ORIGINS` (dipisah koma, `*` untuk semua).
- Respons: `{ ok, lead_id, order_no, amount, invoice_url }` — arahkan pengguna ke `invoice_url` untuk membayar.
