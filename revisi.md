
=====BDK======
-Status Join Program- status peserta 
Semua pendaftar
353
Business Presentation
8
Waitinglist
0
Belum bayar
317  
tambah join program jika sudah bayar 
- status follow up 
- menu finance merekap 
- Join Program - Join BDK

Status Join Program -> status peserta

- kalo sudh isi form masuk status nya leads
- kalo sudah bayar jadi join program 
- kalo sudah isi jadwal konsultasi jadi jadwal BP
- kalo konsultasi penuh dia jadi WAITING lis BP 

=====absensi BP========
- jadi ada url khusus absensi di dalamnya menampilkan data jadwal BP nah pas klik muncul data peserta pesertanya sesuai dengan jadwal bp itu dan ceklis kehadirannya dan masuk ke data peserta masuk absennya 
- ada keterangan tidak hadirnya knapa 
- status hadir bp tidak hadir bp 
- status follow UP ada menu di bawah pendaftar follow up 
1. dari sudah bayar -> status nya belum di hubungi default
2. FU (Follow Up) 1 ,2,3 
3. tidak ada respon pertama 1,2,3
4. Nomor tidak aktif
5. siap ikut BP 





Yang sudah di jadwalin BP maka jadwal bp nya itu sudah tidak bisa di pilih lagi oleh peserta  dan otomatis non activ si jadwal bp nya itu tapi jika orang itu belum memilih bp dan tidak hadir maka orang itu bisa milih jadwal yang lain
shortcut orang yang sudah ikut bp di halaman jadwal 




revisi absensi

revisi tambah di bisnis di korea 
Judul: Catatan hasil Business Presentation dengan Luthfia Herawati

Suhu minat (pilih satu, wajib):

* Cold: baru cari info, belum ada rencana jelas
* Warm: tertarik, masih menimbang
* Hot: siap lanjut ke tahap berikutnya

Keterangan cepat (boleh pilih lebih dari satu):
Siap lanjut, Masih pikir-pikir, Diskusi dulu dengan keluarga, Terkendala modal, Belum punya ijazah S1, Minta meeting lanjutan, Hanya cari informasi, menolak bisnis ini.

Kotak catatan : tulis sendiri gak wajib




====KAT SM======
wana pakai biru langint yang SM
bank materi jadi -> SM - CLASS


di halaman affiliate 
Aktif / lunas - join BDK
pendaftar - jadi jadwal BP
Waiting list - Waiting list BP

- di form pendaftaran tambah id energic-sifat wajib 
- id affiliate ubah jadi id member energic
- corong program jadi funnel Program


fitur ubah bahasa - inggris - indonesia - korea 

menu cepat 
- amunisi dan bank konten jadi tools


di nav bottom tambahkan menu dan pas di klik muncul popup menu lengkap


===============================================================================================
-> event yang berbayar

di halaman ini http://localhost:3100/affiliate/events/1 
- untung hapus di halaman detail event
- sisa tiket yang belum terjual
- waiting list orang penjualan misal ucup beli 5 tiket tapi dia mejual 10 5 masuk waiting list 
- h-3 bisa dan baru kebuka sisa yang belum terjual tiketnya
- random mengambil data tiket dari setiap affiliate nya yang belum terjual
- Beli tiket dulu , lalu bagikan link Anda. Setiap pendaftar yang membeli lewat link Anda memakai tiket yang Anda beli.
- menu penjualan hapus 
- menunggu haous saja di saldo event 
- tiket terjual jadi RP saldo 
- di event langsung saja ke detail program tambahin tanggal di atas 
- filter event kategory - tanggal di hilangkan saja 

- di detail even tambahkan menu amunisi promosi 
- popup comming soon 
- ganti icon ke beranda 
- SM CLASS -> video selamat datang -> DSS tutorials -> Asis ada beberapa video misal 5 video di buat wajib tonton  di buat berurutan dan wajib sampai selesai baru ke urutan selanjutnya 
- di ringkasan gambar nya hide lagi

- menu top 10 sales board->montly click unit dan omset di bulan itu  buat di paling atas dan 0 dulu saja 
- menu kelas materi ubah jadi e form enegic
- menu cepat -> Enagic Rank - masih cs



promt 
" di halaman detail event itu tambahkan menu sisa tiket belum terjual nah atau apa sesuikan saja jadi di sana itu tampilkan kuota tiket tiket 
yang belum terjual oleh si affiliate yang lain gtu nah bisa di beli tiketnya itu oleh si affiliate itu misal gini ceritanya buat gini jadi 
misal si affiliate ucup beli 5 tiket dan si riki beli 10 tiket dari event itu nah si ucup berhasil mengajak atau menjual 7 tiket misal nah 
sedangkan si ucup itu dia hanya beli 5 tiket berarti sisa 2 tuh nah masuk nya ke waiting list saja yang 2 itu tapi masih dari si affiliate 
ucup saja yang dua itu dari link ucup nah sedanglan si riki dia baru mengajak 5 nah berarti 5 lagi tiket nya belum terjual tu nah buat gini
 yang belum terjual itu bisa tampil di menu tiket belum terjual di setiap affiliate dan bisa di beli tiketnya itu jika si affiliate lain dia 
mempunyai peserta yang waitingg list nah gtu bisa di beli dan di menu sisa tiket yang belum terjual itu kan bisa di beli tuh sama affiliate 
yang mempunyai peserta yang waiting list nah di buat ngurang atau di beli tiketnya itu random jadi bisa ngebeli dari yang tiket tiket lain
 belum terjual nah gtu saja implementasikan seperti apa dan buat rapih nah berarti jika membeli tiketnya kan random tu nah berarti otomatis 
ngurang jika ada yang beli dan saldo tiket bertambah di si affiliate nya nah gtu"






Penyebabnya sudah ketemu: saldo Rp0 itu bukan bug hitungan. Komisi BDK tidak pernah dibuat di KAT SM, karena sistem BDK belum pernah mengirim webhook ke KAT SM.

Penyebabnya
- Daftar pendaftar di halaman /affiliate/program/BDK dibaca langsung dari database BDK, jadi peserta yang Anda daftarkan tampil dan statusnya mutakhir.
- Saldo iklan hanya bertambah lewat satu jalur. BDK mengirim registration.created lalu payment.paid ke /api/v1/webhooks/bdk. KAT SM lalu membuat order, menandainya lunas, menghitung komisi 70%, dan memasukkannya ke saldo.
- Sisi penerima di KAT SM sudah jadi. Di sisi BDK (LP-BISNIS-DI-KOREA), kode pengirimnya belum ada. Saya cari kata webhook dan BDK_WEBHOOK di sana dan tidak menemukan apa pun.
- BDK sudah menyimpan kode affiliate (katsmRef, katsmVid) saat peserta mendaftar. Jadi atribusinya sudah tercatat. Yang belum ada hanya pengiriman datanya ke KAT SM.
- Dokumen docs/INTEGRASI-BDK.md menyebut bagian ini sebagai "perubahan yang dibutuhkan di sisi BDK", dan sepertinya belum dikerjakan.

Yang perlu ditambahkan di BDK
1. Fungsi kecil yang menandatangani body dengan HMAC-SHA256 memakai BDK_WEBHOOK_SECRET, lalu mengirimnya ke {KATSM_URL}/api/v1/webhooks/bdk dengan header X-KATSM-Signature.
2. Panggil fungsi itu dengan registration.created setelah pendaftaran tersimpan di app/api/pendaftaran/route.ts.
3. Panggil dengan payment.paid saat pembayaran terkonfirmasi, baik lewat admin maupun AI screening, di lib/pembayaran-verifikasi.ts dan app/api/admin/pembayaran/route.ts.
4. Panggil dengan payment.refunded saat ada refund.
5. Set BDK_WEBHOOK_SECRET dan KATSM_URL di .env BDK. Secret-nya harus sama dengan yang di KAT SM.

Peserta yang sudah terlanjur bayar
Peserta tes Anda (Test rian developer) tidak akan ikut terkreditkan otomatis. Pendaftaran dan pembayarannya terjadi sebelum webhook ada. Sesudah webhook dipasang, saya bisa menambahkan skrip sekali jalan. Skrip itu mengirim ulang registration.created dan payment.paid untuk pendaftar BDK yang punya katsmRef dan sudah lunas. Webhook ini idempoten, jadi aman diulang.

Satu hal perlu dicek dulu: apakah BDK_WEBHOOK_SECRET sudah terisi di .env KAT SM di production. Kalau kosong, semua webhook ditolak dengan 401.

Mau saya kerjakan perubahan di sisi BDK sekarang, termasuk skrip backfill-nya? Perubahan ini menyentuh aplikasi BDK yang sudah live dan alur pembayarannya. Saya minta persetujuan Anda dulu sebelum mengerjakannya.



REVISI DI 
ubah bulan di daftar member 



di splash screen 
ada logo mendunia
di bawahnya digital support system



/affiliate ->jadi member
tombol main dashboard di ganti dengan text leader board
SM-CLASS Coming soon
JNGN ADA NAMA DI POJOK KIRI ATAS DI BAWAH ID ENERGIC
kode member ubah jangan AFF jadi DSS
di sidebar hilangkan kelas materi
di tools di bank kontent -> salink link hapus saja 
di menu cepat ubah group KAT SM jadi group Member
ketikasi member klik group member ada pilihan tools ada group umum -> ada group 
hilangin di seminar offline hilangkan offline nya 
tambahin star-up Class
icon analitik jngn icon filter 
admindss@sm.com


POP UP login admin katsm di ganti dengan DSS SUKSES MENDUNIA 
di link promosi ubah jngn terlalu panjang pas buat link itu buat kepotong saja 

ajs di buat coming soon kuning di card 
Perbaikan di server (/var/www/KAT-SM):
1. Cek nilainya sekarang:
grep NEXT_PUBLIC_APP_URL .env
2. Isi dengan domain production, tanpa garis miring di akhir. Di dokumen deploy tercatat https://suksesmendunia.com. Sesuaikan kalau domain Anda berbeda.
NEXT_PUBLIC_APP_URL="https://suksesmendunia.com"
3. Build ulang, karena restart saja tidak cukup:
npm run build
pm2 restart katsm

Dengan mendaftar, saya menyetujui syarat & ketentuan digital support system Sukses mendunia 


==================REVISI ADMIN DASHBOARD ======================

DI FORM EVENT DAN BDK HIDE SAJA DARI MEMBER SIAPA SIAPNYA ITU 
DI ADMIN ada link untuk event pusat 
ADA FIUR GENERATE IMAGE DI ADMIN DASHBOARD 
gambar default pas tambah event 
tambah fitur harga coret 
butuh bantuan hilangkan 
dan tambah sukses mendunia 
dss000 nya jadi 3 di kode affiliate 
poster masuk ke amunisi 
amunisi 



======================================================================
revisi
di tracking peserta tambahkan detail nya dalam bentuk popup 
- jadwal bp menampilkan tanggal jadwal nya terus jam nya dan hadir apa ngga nya 
-  konsultasi lanjutan itu  detail popup menampilkan hadir apa ngganya dan keterangannya lengkap nya 


notifikasi wa peserta menjadwalkan BP ada notifikasi ke member 
di web nya ada notifikasi dan segala perubahan dari admin masuk ke notifikasi 
tambahkan kategory jadwal bp onlie apa offline
di bisnis di korea tambahin link zoom dan si member juga bisa mengakses juga 

absensi -> scand qr langsung muncul inputan cocokan email dan langsung muncul data dia klo email nya sama dan klik konfirmasi kehadirannya 

tambah data klik di member 
perlengkap data dari seminar di member 
landing page tracking dari mulai klik link sampai melihat landing page sampai klik daftar program bisa ketracking di dashboard member 








