import Link from "next/link";
import { BarChart3, Briefcase, CalendarDays, ChevronDown, GraduationCap, LayoutGrid, Link2, Settings, UserRound, Wallet, Wrench, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui";

export const metadata = { title: "Bantuan" };

const GUIDES: { icon: LucideIcon; tone: string; title: string; href: string; intro: string; steps: string[] }[] = [
  {
    icon: LayoutGrid, tone: "bg-primary/10 text-primary", title: "Dashboard", href: "/member",
    intro: "Ringkasan performa promosi Anda dalam satu layar.",
    steps: [
      "Data Join Program: jumlah peserta yang bergabung lewat link Anda, dirinci per program (misalnya BDK) dan per event. Tekan Lihat grafik untuk tampilan diagram.",
      "Tracking peserta: posisi tiap pendaftar BDK, mulai isi form, bayar, video materi, pilih posisi, jadwal BP, sampai konsultasi lanjutan. Gunakan cari dan filter tahap kalau pendaftar banyak.",
      "Saldo Anda: Saldo Iklan (Ads) dari komisi program dan Saldo Event dari margin tiket. Tombol Sembunyikan menyamarkan angka.",
      "Link Promosi Saya: salin link per program dan event, termasuk link dengan sumber trafik seperti Facebook.",
      "Analitik Dashboard: funnel klik, leads, transaksi lunas, tren 30 hari, dan performa program serta event.",
    ],
  },
  {
    icon: Link2, tone: "bg-sky-50 text-sky-600", title: "Link Promosi & Atribusi", href: "/member",
    intro: "Cara kerja link yang Anda bagikan.",
    steps: [
      "Setiap link membawa kode member Anda, jadi pendaftar atau pembeli yang datang lewat link itu tercatat atas nama Anda.",
      "Klik adalah jumlah kunjungan ke link. Leads adalah orang yang mengisi form pendaftaran, walau belum bayar. Join adalah yang sudah membayar.",
      "Tambahkan sumber trafik (misalnya Facebook atau Instagram) supaya Anda tahu kanal mana yang paling efektif.",
      "Klik berulang dari perangkat yang sama dalam waktu singkat tidak dihitung ganda.",
    ],
  },
  {
    icon: Briefcase, tone: "bg-emerald-50 text-emerald-600", title: "Program", href: "/member/program",
    intro: "Program yang boleh Anda promosikan, misalnya Bisnis di Korea (BDK) dan Akademi Jadi Sajang (AJS).",
    steps: [
      "Buka sebuah program untuk melihat link, materi, daftar leads, dan tracking pesertanya.",
      "Komisi dihitung otomatis ketika pendaftar sudah membayar dan masuk ke Saldo Iklan Anda.",
      "Saldo Iklan dipakai untuk beriklan, bukan untuk dicairkan ke rekening.",
    ],
  },
  {
    icon: CalendarDays, tone: "bg-violet-50 text-violet-600", title: "Event Mendunia", href: "/member/events",
    intro: "Seminar dan acara yang bisa Anda jual tiketnya.",
    steps: [
      "Lihat daftar event beserta tanggal, lokasi, dan harga tiket khusus member.",
      "Bagikan link tiket event. Setiap pembelian lewat link Anda menghasilkan margin yang masuk ke Saldo Event.",
      "Pembeli mengisi form data diri (yang bisa berbeda tiap event) lalu membayar. Tiket terkirim setelah pembayaran lunas.",
      "Event dan jumlah tiket terjual juga tampil di Data Join Program.",
    ],
  },
  {
    icon: Wrench, tone: "bg-amber-50 text-amber-600", title: "Tools Marketing", href: "/member/tools",
    intro: "Bahan promosi siap pakai.",
    steps: [
      "Bank Konten: kumpulan gambar dan video untuk diunggah ke media sosial Anda.",
      "Amunisi Promosi: contoh caption, naskah, dan materi yang bisa disalin lalu dipakai langsung.",
    ],
  },
  {
    icon: GraduationCap, tone: "bg-rose-50 text-rose-600", title: "Kelas Materi", href: "/member/kelas",
    intro: "Pembelajaran untuk member, diatur oleh admin.",
    steps: [
      "Pilih kelas lalu tonton pelajaran berurutan. Video tidak bisa dipercepat, dan pelajaran ditandai selesai setelah ditonton sampai habis.",
      "Beberapa kelas menyediakan berkas pendukung (PDF atau dokumen) yang bisa diunduh.",
      "Progres tiap kelas tampil sebagai persen di daftar kelas.",
    ],
  },
  {
    icon: Wallet, tone: "bg-cyan-50 text-cyan-600", title: "Saldo & Komisi", href: "/member",
    intro: "Dari mana saldo Anda berasal.",
    steps: [
      "Saldo Iklan (Ads): komisi dari pendaftar program yang sudah membayar. Digunakan sebagai dana beriklan.",
      "Saldo Event: margin dari penjualan tiket event lewat link Anda.",
      "Jika pembayaran dibatalkan atau dikembalikan (refund), komisi terkait ikut dibatalkan secara otomatis.",
    ],
  },
  {
    icon: BarChart3, tone: "bg-slate-100 text-slate-600", title: "Ads Report", href: "/member/laporan-iklan",
    intro: "Pantauan performa iklan Anda.",
    steps: ["Fitur ini sedang disiapkan dan akan segera tersedia (Coming Soon)."],
  },
  {
    icon: UserRound, tone: "bg-indigo-50 text-indigo-600", title: "Profil Saya", href: "/member/profil",
    intro: "Data akun Anda.",
    steps: [
      "Unggah foto profil, perbarui data pribadi, dan ganti password.",
      "Foto profil tampil di pojok atas dan menjadi tombol cepat menuju halaman ini.",
    ],
  },
  {
    icon: Settings, tone: "bg-slate-100 text-slate-600", title: "Pengaturan", href: "/member/pengaturan",
    intro: "Atur notifikasi WhatsApp pendaftar.",
    steps: [
      "Secara bawaan Anda dikabari lewat WhatsApp setiap ada yang mendaftar program, event, atau memesan tiket lewat link Anda.",
      "Matikan saklar utama untuk berhenti menerima semua notifikasi, atau matikan per jenis (program, event gratis, pesanan tiket, tiket lunas).",
      "Notifikasi dikirim ke nomor WhatsApp di Profil Saya.",
    ],
  },
];

const FAQ: [string, string][] = [
  ["Kenapa leads saya banyak tapi join sedikit?", "Leads mencakup semua yang mengisi form, sedangkan join hanya yang sudah membayar. Pantau di Tracking peserta untuk melihat siapa yang berhenti di tahap bayar."],
  ["Kapan komisi saya masuk?", "Otomatis setelah pembayaran pendaftar berstatus lunas dan terverifikasi."],
  ["Kenapa angka di dashboard belum berubah?", "Muat ulang halaman. Data pembayaran program BDK diambil langsung dari sistem BDK, jadi bisa ada jeda singkat setelah pembayaran diverifikasi."],
  ["Bagaimana kalau lupa password?", "Hubungi admin untuk dibuatkan tautan reset, lalu ganti password baru di menu Profil Saya."],
];

export default function AffiliateHelp() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-ink lg:text-[28px]">Bantuan</h1>
        <p className="mt-0.5 text-sm text-ink-500">Penjelasan fitur-fitur di portal member. Ketuk judul untuk membuka.</p>
      </div>

      <div className="grid items-start gap-3 xl:grid-cols-2">
        {GUIDES.map((g) => (
          <Card key={g.title} className="overflow-hidden">
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${g.tone}`}><g.icon className="h-5 w-5" strokeWidth={1.9} /></span>
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block text-[15px] font-semibold text-ink">{g.title}</span>
                  <span className="block truncate text-xs text-ink-500">{g.intro}</span>
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-ink-500 transition-transform group-open:rotate-180" />
              </summary>
              <div className="border-t border-slate-100 px-4 pb-4 pt-3">
                <ul className="list-disc space-y-2 pl-5 text-[13px] leading-relaxed text-ink-700">
                  {g.steps.map((s) => <li key={s}>{s}</li>)}
                </ul>
                <Link href={g.href} className="mt-3 inline-flex h-8 items-center rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-primary hover:border-primary">Buka {g.title}</Link>
              </div>
            </details>
          </Card>
        ))}
      </div>

      <Card className="p-4">
        <h2 className="text-[15px] font-semibold text-ink">Pertanyaan yang sering diajukan</h2>
        <div className="mt-2 divide-y divide-slate-100">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group py-2.5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[13px] font-medium text-ink [&::-webkit-details-marker]:hidden">
                {q}<ChevronDown className="h-4 w-4 shrink-0 text-ink-500 transition-transform group-open:rotate-180" />
              </summary>
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-500">{a}</p>
            </details>
          ))}
        </div>
      </Card>
    </div>
  );
}
