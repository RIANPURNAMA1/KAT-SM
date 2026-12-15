// Template prompt Poster AI (bahasa Indonesia). Ganti bagian dalam [KURUNG SIKU] sesuai kebutuhan.
// Teks yang wajib tampil di poster ditulis dalam tanda kutip agar AI menulisnya persis.

export type TemplatePrompt = { judul: string; kategori: string; ikon: string; teks: string };

export const TEMPLATE_PROMPT: TemplatePrompt[] = [
  {
    kategori: "Event", ikon: "🎤", judul: "Seminar / Business Presentation",
    teks: `Buat poster promosi seminar bisnis yang profesional dan elegan.
Judul besar: "[JUDUL SEMINAR, mis. BISNIS DI KOREA]"
Sub-judul: "[KALIMAT PENDUKUNG, mis. Biz Intro & Start-up Class]"
Pembicara: "[NAMA PEMBICARA]" dengan keterangan "[JABATAN / PENCAPAIAN]" — tampilkan sosok pembicara di sisi kanan (pakai foto yang saya lampirkan bila ada).
Hari & tanggal: "[HARI, TANGGAL]"
Jam: "[JAM] WIB"
Lokasi: "[NAMA TEMPAT, KOTA]"
Harga: coret "[HARGA NORMAL]" lalu "[HARGA PROMO / GRATIS]"
Keterangan kuota: "[mis. Terbatas hanya untuk 20 orang]"
Ajakan di bawah: "DAFTAR SEKARANG"
Gaya: korporat premium, latar biru tua dengan suasana kota [SEOUL / JAKARTA] malam hari, aksen kuning dan merah, kartu info rapi dengan ikon kalender, jam, dan lokasi.`,
  },
  {
    kategori: "Event", ikon: "💻", judul: "Webinar / Zoom",
    teks: `Buat poster webinar online yang modern dan bersih.
Judul: "[JUDUL WEBINAR]"
Tema singkat: "[1 KALIMAT MANFAAT, mis. Siapkan dirimu kerja & bisnis di Korea]"
Narasumber: "[NAMA]" — "[KETERANGAN SINGKAT]"
Hari & tanggal: "[HARI, TANGGAL]", Jam: "[JAM] WIB"
Platform: "Zoom Meeting" (tampilkan ikon video/laptop)
Biaya: "[GRATIS / HARGA]"
Ajakan: "Daftar sekarang, link di bio"
Gaya: biru dan putih, ilustrasi laptop/layar video call, ruang kosong yang cukup, mudah dibaca di HP.`,
  },
  {
    kategori: "Event", ikon: "⏰", judul: "Pengingat H-1 / Countdown",
    teks: `Buat poster pengingat acara yang mendesak dan menarik perhatian.
Teks besar: "[H-1 / BESOK! / TINGGAL 3 HARI LAGI]"
Nama acara: "[NAMA ACARA]"
Tanggal & jam: "[TANGGAL], [JAM] WIB"
Lokasi: "[LOKASI / ZOOM]"
Teks kecil: "Sisa kursi terbatas, amankan tempatmu sekarang!"
Gaya: kontras tinggi, angka hitung mundur sangat besar, warna merah-kuning di atas latar biru tua, ikon jam.`,
  },
  {
    kategori: "Program", ikon: "🚀", judul: "Promosi program / pendaftaran",
    teks: `Buat poster iklan media sosial untuk program [NAMA PROGRAM].
Judul: "[HEADLINE UTAMA, mis. MULAI BISNISMU DI KOREA]"
Sub-judul: "[JANJI / MANFAAT UTAMA]"
3 poin keunggulan (pakai ikon centang):
"[KEUNGGULAN 1]"
"[KEUNGGULAN 2]"
"[KEUNGGULAN 3]"
Ajakan: "DAFTAR SEKARANG" dan "[NOMOR WA / LINK]"
Tampilkan [ILUSTRASI, mis. pengusaha muda percaya diri dengan latar gedung modern].
Gaya: premium dan terpercaya, warna biru tua dan emas.`,
  },
  {
    kategori: "Program", ikon: "📊", judul: "Pencapaian / angka hasil",
    teks: `Buat poster yang menonjolkan pencapaian dengan angka besar.
Judul: "[mis. Jualan di Korea dalam 2-3 Tahun]"
Kotak angka 1: "[LABEL, mis. Omzet]" — "[ANGKA, mis. 40 Miliar Lebih]"
Kotak angka 2: "[LABEL, mis. Profit]" — "[ANGKA, mis. 20-40%]"
Kalimat ajakan: "[mis. Gimana caranya? Saya bongkar dalam sehari!]"
Gaya: kartu angka putih membulat dengan ikon grafik & koin, angka berwarna merah, latar biru tua, tipografi tebal.`,
  },
  {
    kategori: "Program", ikon: "💸", judul: "Promo harga / diskon",
    teks: `Buat poster promo harga yang menggoda dan jelas.
Label promo: "[mis. PROMO AKHIR TAHUN / EARLY BIRD]"
Nama produk/program: "[NAMA]"
Harga normal dicoret: "[HARGA NORMAL]"
Harga promo besar di kotak merah: "[HARGA PROMO]"
Batas waktu: "[mis. Berlaku sampai 31 Desember 2026]"
Ajakan: "Ambil promonya sekarang!"
Gaya: tegas dan meriah, harga promo paling menonjol, aksen kuning-merah, tanpa terlalu ramai.`,
  },
  {
    kategori: "Konten", ikon: "💬", judul: "Testimoni peserta",
    teks: `Buat poster testimoni peserta yang hangat dan meyakinkan.
Kutipan besar dalam tanda petik: "[ISI TESTIMONI SINGKAT]"
Nama: "[NAMA PESERTA]" — "[KOTA / PROFESI]"
Tampilkan foto peserta yang saya lampirkan dalam bingkai bulat (bila ada), bintang 5 di bawah nama.
Teks kecil: "Program [NAMA PROGRAM]"
Gaya: bersih, latar biru muda lembut, ikon tanda kutip besar, nuansa positif.`,
  },
  {
    kategori: "Konten", ikon: "📌", judul: "Tips / edukasi (carousel)",
    teks: `Buat poster edukasi berisi tips yang mudah dibaca.
Judul: "[mis. 5 Persiapan Sebelum Bisnis di Korea]"
Daftar bernomor:
1. "[TIPS 1]"
2. "[TIPS 2]"
3. "[TIPS 3]"
4. "[TIPS 4]"
5. "[TIPS 5]"
Penutup kecil: "Simpan & bagikan ke temanmu!"
Gaya: rapi seperti infografis, ikon kecil di setiap poin, warna biru dan kuning, banyak ruang kosong.`,
  },
  {
    kategori: "Konten", ikon: "🎉", judul: "Ucapan hari besar",
    teks: `Buat poster ucapan [HARI BESAR, mis. Selamat Tahun Baru 2027] dari [NAMA BRAND / TIM].
Teks utama: "[UCAPAN UTAMA]"
Teks kecil: "[DOA / HARAPAN SINGKAT]"
Pasang logo yang saya lampirkan di bagian bawah tengah.
Gaya: elegan dan meriah sesuai tema [HARI BESAR], warna [WARNA TEMA], ornamen dekoratif secukupnya.`,
  },
  {
    kategori: "Format", ikon: "📱", judul: "Story / Reels vertikal",
    teks: `Buat desain story Instagram vertikal yang energik untuk [TUJUAN, mis. ajakan daftar seminar].
Teks besar di tengah: "[HEADLINE PENDEK]"
Teks kecil: "[INFO SINGKAT: TANGGAL / LOKASI / HARGA]"
Stiker ajakan di bawah: "[mis. SWIPE UP / KLIK LINK DI BIO]"
Sisakan ruang aman di atas dan bawah (untuk tampilan story).
Gaya: dinamis, gradasi [WARNA 1] ke [WARNA 2], elemen grafis bergerak, nuansa anak muda.`,
  },
  {
    kategori: "Format", ikon: "🖼️", judul: "Banner lanskap (header / thumbnail)",
    teks: `Buat banner lanskap untuk [header event / thumbnail YouTube / cover grup].
Judul kiri: "[JUDUL]"
Sub-judul: "[SUB-JUDUL]"
Info: "[TANGGAL] · [LOKASI]"
Sisi kanan: [ILUSTRASI / FOTO PEMBICARA YANG DILAMPIRKAN]
Gaya: bersih dan profesional, teks besar terbaca dari jauh, warna biru tua dan putih.`,
  },
];

/** Instruksi revisi cepat (dipakai saat merevisi gambar terakhir). */
export const REVISI_CEPAT = [
  "Perbesar judul utama dan buat lebih tebal.",
  "Perbaiki ejaan semua teks agar persis sesuai yang saya tulis.",
  "Ganti warna latar menjadi [WARNA], aksen tetap.",
  "Ganti tanggal menjadi \"[TANGGAL BARU]\" dan jam menjadi \"[JAM BARU] WIB\".",
  "Pindahkan logo ke pojok kanan atas dan perkecil sedikit.",
  "Pakai foto yang saya lampirkan sebagai pembicara, wajah harus sama persis.",
  "Kurangi teks dan elemen agar lebih lega dan mudah dibaca.",
  "Buat versi ini dalam format story vertikal tanpa mengubah isinya.",
];
