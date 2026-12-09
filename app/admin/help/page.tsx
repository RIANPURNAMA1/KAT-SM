import { Card, CardBody, CardHeader, PageHeader } from "@/components/ui";

export const metadata = { title: "Bantuan" };

const FLOWS: { title: string; steps: string[] }[] = [
  {
    title: "1. Affiliate",
    steps: [
      "Calon affiliate mendaftar melalui formulir publik /daftar-affiliate, status menjadi PENDING.",
      "Admin Affiliate memeriksa data di menu Affiliate lalu menyetujui (APPROVE) atau menolak (REJECT). Kode affiliate dibuat otomatis saat disetujui.",
      "Tetapkan produk (BDK/AJS) yang boleh dipromosikan; referral link unik dibuat per kombinasi affiliate dan produk.",
    ],
  },
  {
    title: "2. Referral, Leads & Atribusi",
    steps: [
      "Setiap klik referral link dicatat (visitor ID pseudonim, UTM, perangkat). Klik ulang kurang dari 30 menit atau lonjakan klik dari IP yang sama tidak dihitung.",
      "Atribusi memakai aturan first eligible affiliate touch: affiliate valid pertama pada perjalanan pengunjung.",
      "Setiap pengisi formulir menjadi lead (1 nomor WhatsApp per produk). Status follow-up dan status pembayaran dikelola terpisah.",
    ],
  },
  {
    title: "3. Order, Pembayaran & Komisi",
    steps: [
      "Formulir pendaftaran membuat order dan invoice. Pelanggan membayar manual (unggah bukti) atau melalui payment gateway.",
      "Pembayaran manual diverifikasi Admin Finance di menu Pembayaran; pembayaran gateway diverifikasi otomatis melalui webhook bertanda tangan.",
      "Saat order PAID: lead menjadi CONVERTED, peserta tercatat join program, dan komisi dihitung otomatis (persentase dan dasar hitung disimpan sebagai snapshot). Komisi tidak pernah dibuat dua kali.",
      "Refund membalik komisi secara otomatis (COMMISSION_REVERSAL).",
    ],
  },
  {
    title: "4. Saldo Iklan (Advertising Wallet)",
    steps: [
      "Seluruh komisi BDK dan AJS masuk ke saldo iklan affiliate, dipisah per produk; tidak ada pencairan ke rekening.",
      "Saldo dihitung dari ledger: Tersedia, lalu Dialokasikan (alokasi ke campaign), lalu Terpakai (spend). Sisa alokasi dapat dikembalikan ke saldo tersedia.",
      "Penyesuaian manual wajib disertai alasan dan tercatat di audit log.",
    ],
  },
  {
    title: "5. Iklan",
    steps: [
      "Buat campaign di menu Iklan & Laporan, lalu alokasikan dana dari saldo tersedia affiliate.",
      "Input laporan secara manual. Spend otomatis mengurangi dana teralokasi. CPL, CPC, CPM, dan ROAS dihitung otomatis (N/A bila pembagi nol).",
    ],
  },
  {
    title: "6. Event, Tiket & Business Presentation",
    steps: [
      "Admin membuat event dan jenis tiket (harga normal dan harga khusus affiliate).",
      "Affiliate membeli kuota tiket; kuota aktif setelah pembayaran valid. Penjualan melalui link affiliate mengurangi kuota secara atomik; bila kuota habis, penjualan dialihkan ke pusat.",
      "Jadwal business presentation mengelola kuota peserta, konfirmasi, kehadiran, hasil, dan follow-up.",
    ],
  },
  {
    title: "7. Keamanan & Akses",
    steps: [
      "Akses diatur per role (Lihat, Tambah, Ubah, Hapus, Setujui, Tolak, Verifikasi, Ekspor). Hanya Super Admin yang dapat mengubah permission role atau memberikan role Super Admin.",
      "Login gagal berulang diblokir sementara 15 menit. Lupa password: Super Admin membuat link reset (berlaku 1 jam) di menu Admin & Role.",
      "Semua aktivitas penting tercatat di Audit Log beserta data sebelum dan sesudah perubahan.",
    ],
  },
];

export default function HelpPage() {
  return (
    <>
      <PageHeader title="Bantuan" subtitle="Ringkasan alur kerja KAT SM untuk tim operasional." />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {FLOWS.map((f) => (
          <Card key={f.title}>
            <CardHeader title={f.title} />
            <CardBody>
              <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-600">
                {f.steps.map((s) => <li key={s}>{s}</li>)}
              </ol>
            </CardBody>
          </Card>
        ))}
      </div>
    </>
  );
}
