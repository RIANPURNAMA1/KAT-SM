/**
 * Dokumentasi fitur dashboard admin. Ditulis manual agar selalu mengikuti kode:
 * saat menambah/mengubah fitur, perbarui entri di sini (dan `diperbarui`).
 */

export type FiturDoc = {
  /** ID stabil; dipakai untuk mengaitkan permintaan perbaikan. */
  id: string;
  menu: string;
  fitur: string;
  penjelasan: string;
  /** Tanggal pembaruan terakhir (YYYY-MM-DD); entri < 14 hari diberi badge "Baru". */
  diperbarui: string;
  /** Catatan perubahan bawaan (terbaru dulu); tampil di riwayat bersama permintaan perbaikan. */
  riwayat?: { tanggal: string; catatan: string }[];
};

export const MENU_DOKUMENTASI: { nama: string; href: string }[] = [
  { nama: "Dashboard", href: "/admin/bdk" },
  { nama: "Data Pendaftar", href: "/admin/bdk/pendaftar" },
  { nama: "Pembayaran", href: "/admin/bdk/pembayaran" },
  { nama: "Keuangan", href: "/admin/bdk/keuangan" },
  { nama: "Kupon", href: "/admin/bdk/kupon" },
  { nama: "Business Presentation", href: "/admin/bdk/jadwal" },
  { nama: "Kelola Video", href: "/admin/bdk/video" },
  { nama: "Pengaturan", href: "/admin/bdk/pengaturan" },
  { nama: "Notifikasi WA", href: "/admin/bdk/notifikasi" },
  { nama: "Notifikasi Email", href: "/admin/bdk/email" },
  { nama: "Dokumentasi", href: "/admin/bdk/dokumentasi" },
  { nama: "Formulir Pendaftaran", href: "/daftar" },
];

export const FITUR_DOKUMENTASI: FiturDoc[] = [
  // Dashboard
  { id: "dash-ringkasan", menu: "Dashboard", fitur: "Ringkasan statistik", penjelasan: "Menampilkan jumlah pendaftar, pembayaran, dan aktivitas terkini sebagai gambaran cepat kondisi program.", diperbarui: "2026-11-20" },

  // Data Pendaftar
  { id: "daftar-tabel", menu: "Data Pendaftar", fitur: "Daftar & pencarian pendaftar", penjelasan: "Tabel seluruh pendaftar. Cari berdasarkan nama/email/WhatsApp dan saring berdasarkan status.", diperbarui: "2026-11-20" },
  { id: "daftar-detail", menu: "Data Pendaftar", fitur: "Detail pendaftar", penjelasan: "Klik satu pendaftar untuk melihat data lengkap: profil, domisili, pendidikan terakhir, tujuan, dan status akun.", diperbarui: "2026-12-04", riwayat: [{ tanggal: "2026-12-04", catatan: "Menambahkan kolom Pendidikan terakhir." }] },
  { id: "daftar-status-join", menu: "Data Pendaftar", fitur: "Status Join Program", penjelasan: "Tandai apakah pendaftar belum ikut atau sudah join bisnis. Opsi status dapat dikelola (tambah/ubah label dan warna).", diperbarui: "2026-12-01" },
  { id: "daftar-export", menu: "Data Pendaftar", fitur: "Ekspor data", penjelasan: "Unduh data pendaftar ke file untuk dianalisis di spreadsheet.", diperbarui: "2026-12-04" },

  // Pembayaran
  { id: "bayar-daftar", menu: "Pembayaran", fitur: "Daftar bukti pembayaran", penjelasan: "Menampilkan bukti transfer aktivasi dari peserta beserta nominal unik, batas waktu, dan status verifikasi.", diperbarui: "2026-11-25" },
  { id: "bayar-verifikasi", menu: "Pembayaran", fitur: "Verifikasi manual", penjelasan: "Admin menyetujui atau menolak bukti. Saat disetujui, akun peserta aktif dan WA/email konfirmasi terkirim otomatis.", diperbarui: "2026-12-04" },
  { id: "bayar-ai", menu: "Pembayaran", fitur: "Screening bukti oleh AI", penjelasan: "Bukti transfer yang jelas dan sesuai nominal dapat disetujui otomatis oleh screening AI.", diperbarui: "2026-11-25" },

  // Keuangan
  { id: "keu-lihat", menu: "Keuangan", fitur: "Ringkasan keuangan (baca saja)", penjelasan: "Uang masuk, uang keluar, laba/rugi, saldo rekening, dan daftar transaksi BDK. Hanya untuk admin dengan izin Keuangan BDK. Pencatatan, laporan Excel/PDF, dan Asisten AI ada di admin BDK.", diperbarui: "2026-12-30" },

  // Kupon
  { id: "kupon-buat", menu: "Kupon", fitur: "Buat kupon", penjelasan: "Buat kode kupon (otomatis atau manual) dengan kuota dan tanggal berlaku. Peserta yang memakai kupon mendapat akses tanpa membayar.", diperbarui: "2026-12-03" },
  { id: "kupon-kelola", menu: "Kupon", fitur: "Kelola kupon", penjelasan: "Ubah kuota/masa berlaku, nonaktifkan, hapus, salin kode, dan lihat siapa saja yang sudah memakainya.", diperbarui: "2026-12-03" },

  // Jadwal
  { id: "jadwal-slot", menu: "Business Presentation", fitur: "Slot jadwal", penjelasan: "Buat slot Business Presentation per kategori dengan kuota peserta. Peserta memilih slot dari halaman member.", diperbarui: "2026-12-03" },
  { id: "jadwal-manual", menu: "Business Presentation", fitur: "Tambah peserta manual", penjelasan: "Masukkan peserta ke slot secara manual: cari nama dan ceklis banyak peserta sekaligus.", diperbarui: "2026-12-04", riwayat: [{ tanggal: "2026-12-04", catatan: "Fitur dibuat: cari peserta dan ceklis banyak sekaligus." }] },
  { id: "jadwal-waitinglist", menu: "Business Presentation", fitur: "Waitinglist", penjelasan: "Daftar peserta yang menunggu slot. Admin diberi notifikasi WA saat ada yang masuk waitinglist.", diperbarui: "2026-11-28" },

  // Video
  { id: "video-kelola", menu: "Kelola Video", fitur: "Video lanjutan", penjelasan: "Tambah, ubah, urutkan, dan hapus video lanjutan yang tampil di halaman peserta.", diperbarui: "2026-12-04" },
  { id: "video-thumbnail", menu: "Kelola Video", fitur: "Upload thumbnail", penjelasan: "Unggah thumbnail video. Ukuran disarankan 1280×720 (16:9), maksimal 5 MB.", diperbarui: "2026-12-04", riwayat: [{ tanggal: "2026-12-04", catatan: "Menambahkan petunjuk ukuran thumbnail 1280x720, maks 5 MB; thumbnail peserta tidak lagi terpotong." }] },

  // Tracking video
  { id: "track-tonton", menu: "Tracking Video", fitur: "Pelacakan tontonan", penjelasan: "Melihat peserta mana yang sudah menonton video dan sampai seberapa jauh.", diperbarui: "2026-11-20" },

  // Pengaturan
  { id: "set-harga", menu: "Pengaturan", fitur: "Harga aktivasi", penjelasan: "Atur biaya aktivasi akun. Perubahan langsung dipakai di form pembayaran, pesan WA, dan email.", diperbarui: "2026-12-02", riwayat: [{ tanggal: "2026-12-02", catatan: "Harga aktivasi dibuat dinamis dan diatur admin." }] },
  { id: "set-konten", menu: "Pengaturan", fitur: "Pengaturan konten", penjelasan: "Atur teks/tautan yang tampil di halaman peserta dan pembayaran.", diperbarui: "2026-12-04" },

  // Notifikasi WA
  { id: "wa-koneksi", menu: "Notifikasi WA", fitur: "Koneksi WhatsApp", penjelasan: "Hubungkan nomor WhatsApp pengirim dengan scan QR dan pantau status koneksinya.", diperbarui: "2026-11-28" },
  { id: "wa-admin", menu: "Notifikasi WA", fitur: "Notifikasi ke admin", penjelasan: "Atur nomor admin penerima kabar pendaftar baru, pembayaran masuk, dan waitinglist; bisa dikirim pesan uji.", diperbarui: "2026-11-28" },
  { id: "wa-template", menu: "Notifikasi WA", fitur: "Pesan ke peserta (dinamis)", penjelasan: "Edit isi pesan WA untuk pendaftaran baru, pembayaran dikonfirmasi, dan waktu bayar habis. Pakai variabel seperti {nama}; tersedia pratinjau.", diperbarui: "2026-12-04", riwayat: [{ tanggal: "2026-12-04", catatan: "Template pesan pembayaran dikonfirmasi dan waktu bayar habis dibuat dinamis." }, { tanggal: "2026-12-03", catatan: "Template pesan pendaftaran baru dibuat dinamis." }] },

  // Email
  { id: "email-smtp", menu: "Notifikasi Email", fitur: "Pengaturan pengiriman email", penjelasan: "Atur akun pengirim email dan kirim email uji.", diperbarui: "2026-11-25" },
  { id: "email-isi", menu: "Notifikasi Email", fitur: "Isi email", penjelasan: "Edit isi email pendaftaran dan konfirmasi pembayaran yang dikirim ke peserta.", diperbarui: "2026-11-25" },

  // Profil
  { id: "profil-akun", menu: "Profil", fitur: "Profil & kata sandi admin", penjelasan: "Ubah nama, email, dan kata sandi akun admin.", diperbarui: "2026-11-20" },

  // Formulir Pendaftaran (halaman publik /daftar)
  { id: "form-alur", menu: "Formulir Pendaftaran", fitur: "Formulir 3 langkah", penjelasan: "Calon peserta mengisi pendaftaran bertahap: 1) Data Diri, 2) Profil Bisnis, 3) Tujuan dan konfirmasi. Ada indikator progres dan validasi di tiap langkah.", diperbarui: "2026-12-04" },
  { id: "form-data-diri", menu: "Formulir Pendaftaran", fitur: "Data diri", penjelasan: "Nama lengkap, jenis kelamin, dan pendidikan terakhir (SD sampai S3). Jenis kelamin juga menentukan foto profil bawaan di ruang member.", diperbarui: "2026-12-04", riwayat: [{ tanggal: "2026-12-04", catatan: "Menambahkan isian Pendidikan terakhir." }] },
  { id: "form-domisili", menu: "Formulir Pendaftaran", fitur: "Domisili & grup WhatsApp", penjelasan: "Pilih provinsi dan kabupaten/kota, atau centang domisili luar negeri lalu isi negara, provinsi/state, dan kota. Domisili menentukan wilayah (Jabodetabek, luar Jabodetabek, luar negeri) dan grup WhatsApp yang diterima.", diperbarui: "2026-11-20" },
  { id: "form-kontak", menu: "Formulir Pendaftaran", fitur: "Kontak & akun", penjelasan: "Nomor WhatsApp aktif (dengan kode negara untuk luar negeri), email, serta password untuk login ke ruang member.", diperbarui: "2026-11-20" },
  { id: "form-profil-bisnis", menu: "Formulir Pendaftaran", fitur: "Profil & kesiapan bisnis", penjelasan: "Status saat ini, kesiapan bisnis, cerita bisnis atau rencana, dan pendapatan pribadi. Sebagian pilihan bisa ditulis sendiri.", diperbarui: "2026-11-20" },
  { id: "form-tujuan", menu: "Formulir Pendaftaran", fitur: "Tujuan & sumber informasi", penjelasan: "Pilih satu atau lebih tujuan mengikuti program, dan dari mana peserta mengetahui program ini.", diperbarui: "2026-11-20" },
  { id: "form-notif", menu: "Formulir Pendaftaran", fitur: "Notifikasi setelah mendaftar", penjelasan: "Begitu pendaftaran terkirim, peserta menerima WA berisi nominal transfer unik dan link pembayaran, admin menerima notifikasi pendaftar baru, dan data masuk ke menu Data Pendaftar. Isi pesan WA dapat diatur di Notifikasi WA.", diperbarui: "2026-12-04" },

  // Dokumentasi
  { id: "dok-permintaan", menu: "Dokumentasi", fitur: "Permintaan perbaikan", penjelasan: "Ajukan bug, perbaikan, atau fitur baru dan pantau statusnya.", diperbarui: "2026-12-05" },
];

const HARI_BARU = 14;

export function fiturBaru(f: FiturDoc, sekarang = Date.now()) {
  const t = Date.parse(`${f.diperbarui}T00:00:00+07:00`);
  return Number.isFinite(t) && sekarang - t <= HARI_BARU * 86400000;
}
