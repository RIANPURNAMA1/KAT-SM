import { prisma } from "./db";
import type { Kind, Layout } from "./sm-class-jenis";

type Bagian = { title: string; label?: string; subtitle?: string; description?: string; plannedCount?: number; isReference?: boolean; materi?: string[] };
type Menu = { code: string; alias?: string; labelLama?: string; title: string; description: string; layout: Layout; kind: Kind; materi?: string[]; bagian?: Bagian[]; comingSoon?: boolean };

/**
 * Kerangka SM-Class sesuai dokumen desain 30 Des 2026. Hanya judul yang memang tertulis di dokumen;
 * bab/kategori yang judul materinya belum ada cukup diberi jumlah rencana.
 */
export const MENU_SM_CLASS: Menu[] = [
  { code: "SM-01", comingSoon: true, labelLama: "5 topik", title: "Fundamental Bisnis Sukses Mendunia", description: "Visi, misi, nilai dan budaya bisnis.", layout: "LIST", kind: "ARTICLE", materi: ["Visi", "Misi", "Values", "Think Global, Act Local", "Start Local, Act Global"] },
  { code: "SM-02", comingSoon: true, labelLama: "7 bab • 25 artikel", title: "Sukses Mendunia Learning Program", description: "Mindset, perjalanan dan pengembangan bisnis.", layout: "CHAPTER", kind: "ARTICLE", bagian: [
    { title: "Mulai Dari Sini", plannedCount: 4, materi: ["Pentingnya Niat Dalam Bisnis", "Bisnisku adalah Dakwahku", "Strong WHY Berbisnis", "Jual Beli Nilai"] },
    { title: "Mau Kemana", plannedCount: 2 }, { title: "Pejuang Impian", plannedCount: 3 }, { title: "Bisnis Kesehatan", plannedCount: 3 },
    { title: "Memulai Bisnis", plannedCount: 5 }, { title: "Penguat Bisnis", plannedCount: 4 }, { title: "Akselerasi Bisnis", plannedCount: 4 },
  ] },
  { code: "SM-03", alias: "SM Starter Pack Basic & Advance", labelLama: "13 topik", title: "SM Starter Pack Basic & Advanced", description: "Keterampilan praktis untuk menjalankan bisnis.", layout: "LEVEL", kind: "VIDEO", bagian: [
    { title: "Basic", label: "Mulai dari sini", subtitle: "Bekal Member Baru", description: "Bekal member baru menjalankan bisnis.", materi: ["95% Impian", "Memulai dengan Benar", "Cara Follow-up", "SM Team Player", "Atur Keuangan Capai Impian"] },
    { title: "Advanced", label: "Pengembangan", subtitle: "Pengembangan Bisnis", description: "Strategi bisnis dan keterampilan digital.", materi: ["Strategi pengembangan bisnis", "Membangun Bisnis Internasional", "Content Marketing", "TikTok Marketing & Live Selling", "Meta Ads", "WhatsApp Management"] },
  ] },
  { code: "SM-04", alias: "Business & Product", labelLama: "12 video • 3 referensi", title: "Business & Product Knowledge", description: "Materi pengenalan bisnis dan produk Enagic.", layout: "CATEGORY", kind: "VIDEO", bagian: [
    { title: "Business Knowledge", description: "Pengenalan model bisnis Enagic dan marketing plan.", plannedCount: 3 },
    { title: "Kangen Water", description: "Pengenalan produk, pengoperasian, dan perawatan mesin.", plannedCount: 8 },
    { title: "emGuarde", description: "Materi edukasi produk berdasarkan sumber yang ditinjau.", plannedCount: 6 },
    { title: "Bank konten dan referensi KAT", plannedCount: 3, isReference: true },
  ] },
  { code: "SM-05", title: "E-Book Wajib Baca", description: "5 buku pilihan untuk memperkuat wawasan dan karakter bisnis.", layout: "EBOOK", kind: "EBOOK" },
  { code: "SM-06", alias: "e-FAQ", labelLama: "Tanya & Jawab", title: "FQA", description: "Frequent Questions & Answers. Video wawancara bisnis dan produk.", layout: "FAQ", kind: "VIDEO", materi: ["Bagaimana cara memulai bisnis?", "Apa yang perlu diketahui tentang produk?", "Bagaimana cara menyiapkan presentasi produk?"], bagian: [{ title: "Bisnis" }, { title: "Kangen Water" }, { title: "emGuarde" }] },
  { code: "SM-PANDUAN", title: "Tutorial Website Member", description: "Video panduan memakai fitur dan sistem member.", layout: "GUIDE", kind: "VIDEO", materi: ["Cara Login & Mengatur Profil", "Cara Daftar Program dan Event", "Cara Menggunakan Link Referral", "Cara Melihat Laporan dan Analitik", "Cara Menggunakan SM-Class"] },
];

/**
 * Lima e-book wajib baca (menu SM-05), sesuai urutan yang disarankan. Sampul ada di public/sm-class/ebook/.
 * PDF-nya diunggah admin di Kelola Materi (hanya file yang sudah mendapat izin distribusi), lalu diterbitkan.
 */
export const EBOOK_WAJIB = [
  { title: "Berpikir dan Berjiwa Besar", author: "David J. Schwartz", description: "Pola pikir & tujuan hidup", coverUrl: "/sm-class/ebook/01.jpg" },
  { title: "Personality Plus", author: "Florence Littauer", description: "Kenali karakter & komunikasi", coverUrl: "/sm-class/ebook/02.jpg" },
  { title: "Bagaimana Mencari Kawan dan Mempengaruhi Orang", author: "Dale Carnegie", description: "Keterampilan membangun relasi", coverUrl: "/sm-class/ebook/03.jpg" },
  { title: "Cashflow Quadrant", author: "Robert T. Kiyosaki", description: "Memahami arus kas & aset", coverUrl: "/sm-class/ebook/04.jpg" },
  { title: "Rich Dad’s Business School", author: "Robert T. Kiyosaki", description: "Fondasi dan wawasan bisnis", coverUrl: "/sm-class/ebook/05.jpg" },
];

const judulBuku = (s: string) => s.replace(/[’']/g, "'").trim().toLowerCase();

/** Jumlah e-book wajib yang belum ada (atau belum lengkap penulis/sampulnya) di menu SM-05. null = menu SM-05 belum ada. */
export async function ebookBelumSiap() {
  const c = await prisma.course.findFirst({ where: { code: "SM-05" }, select: { lessons: { select: { title: true, author: true, coverUrl: true } } } });
  if (!c) return null;
  return EBOOK_WAJIB.filter((b) => !c.lessons.some((l) => judulBuku(l.title) === judulBuku(b.title) && l.author && l.coverUrl)).length;
}

/**
 * Siapkan lima e-book wajib di menu SM-05. Yang belum ada dibuat sebagai Coming Soon (tanpa PDF); yang sudah ada
 * hanya dilengkapi penulis, sampul, dan deskripsi yang masih kosong, isi dan status terbitnya tidak diubah.
 */
export async function siapkanEbookWajib() {
  const c = await prisma.course.findFirst({ where: { code: "SM-05" }, select: { id: true, lessons: { select: { id: true, title: true, author: true, coverUrl: true, description: true } } } });
  if (!c) return { dibuat: 0, dilengkapi: 0 };
  let dibuat = 0, dilengkapi = 0;
  await prisma.$transaction(async (tx) => {
    // Deskripsi bawaan versi lama diganti teks baru; deskripsi buatan admin tidak disentuh.
    await tx.course.updateMany({ where: { id: c.id, description: "Kumpulan bacaan wajib untuk member Sukses Mendunia." }, data: { description: MENU_SM_CLASS.find((m) => m.code === "SM-05")!.description } });
    for (const [i, b] of EBOOK_WAJIB.entries()) {
      const l = c.lessons.find((x) => judulBuku(x.title) === judulBuku(b.title));
      if (!l) {
        await tx.lesson.create({ data: { ...b, courseId: c.id, kind: "EBOOK", url: "", isPublished: false, sortOrder: i + 1 } });
        dibuat++;
      } else if (!l.author || !l.coverUrl || !l.description) {
        await tx.lesson.update({ where: { id: l.id }, data: { kind: "EBOOK", author: l.author || b.author, coverUrl: l.coverUrl || b.coverUrl, description: l.description || b.description, sortOrder: i + 1 } });
        dilengkapi++;
      }
    }
  });
  return { dibuat, dilengkapi };
}

/** Menu bawaan yang belum ada di database. */
export async function menuBelumAda() {
  const ada = new Set((await prisma.course.findMany({ where: { code: { in: MENU_SM_CLASS.map((m) => m.code) } }, select: { code: true } })).map((c) => c.code));
  return MENU_SM_CLASS.filter((m) => !ada.has(m.code));
}

/** "Bab 1: Jual Beli Nilai" atau "Basic: Cara Follow-up" (isian versi lama yang belum punya bab/level) → judul aslinya. */
const kunci = (judul: string) => judul.replace(/^(bab \d+|basic|advanced)\s*:\s*/i, "").trim().toLowerCase();

/**
 * Siapkan menu bawaan yang belum ada. Kelas lama berjudul sama dipakai kembali: materi yang judulnya cocok
 * dipindahkan ke bab/level-nya beserta isinya, materi lain tidak disentuh. Materi tanpa isi berstatus Coming Soon.
 */
export async function siapkanMenuSmClass() {
  const belum = await menuBelumAda();
  if (!belum.length) return [];
  await prisma.$transaction(async (tx) => {
    for (const m of belum) {
      const lama = await tx.course.findFirst({ where: { code: null, title: { in: [m.title, ...(m.alias ? [m.alias] : [])] } }, include: { lessons: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }, _count: { select: { sections: true } } } });
      const sisa = [...(lama?.lessons ?? [])];
      const judulBawaan = new Set([...(m.materi ?? []), ...(m.bagian ?? []).flatMap((b) => [b.title, ...(b.materi ?? [])])].map(kunci));
      const susun = !lama?._count.sections && (!sisa.length || sisa.some((l) => judulBawaan.has(kunci(l.title))));
      const data = { code: m.code, title: m.title, layout: m.layout, ...(susun ? { description: m.description, requireSequence: false } : {}), ...(lama?.badge && lama.badge === m.labelLama ? { badge: null } : {}) };
      const c = lama ? await tx.course.update({ where: { id: lama.id }, data }) : await tx.course.create({ data: { ...data, description: m.description, comingSoon: m.comingSoon ?? false } });
      if (!susun) continue;

      const ambil = (judul: string) => { const i = sisa.findIndex((l) => kunci(l.title) === kunci(judul)); return i < 0 ? null : sisa.splice(i, 1)[0]; };
      const berisi = (l: { url: string; body: string | null; fileId: number | null; description: string | null }) => !!(l.url || l.body || l.fileId || l.description);
      // Bacaan versi lama disimpan di deskripsi; di versi ini menjadi artikel.
      const isi = (l: { url: string; body: string | null; fileId: number | null; description: string | null }) =>
        !berisi(l) ? { kind: m.kind, isPublished: false } : !l.url && !l.body && !l.fileId ? { kind: "ARTICLE", body: l.description, description: null } : {};
      const materi = async (judul: string[] = [], sectionId: number | null = null, mulai = 0) => {
        for (const [i, title] of judul.entries()) {
          const l = ambil(title), tempat = { title, sectionId, sortOrder: mulai + i + 1 };
          if (l) await tx.lesson.update({ where: { id: l.id }, data: { ...tempat, ...isi(l) } });
          else await tx.lesson.create({ data: { ...tempat, courseId: c.id, kind: m.kind, url: "", isPublished: false } });
        }
      };
      await materi(m.materi);
      for (const [i, b] of (m.bagian ?? []).entries()) {
        const { materi: judul, ...rest } = b;
        const s = await tx.courseSection.create({ data: { ...rest, courseId: c.id, sortOrder: i + 1 } });
        await materi(judul, s.id);
        // Materi bernama sama dengan bab-nya: penanda kosong diganti oleh bab ini, yang sudah berisi dipindahkan ke dalamnya.
        const penanda = ambil(b.title);
        if (penanda && berisi(penanda)) await tx.lesson.update({ where: { id: penanda.id }, data: { sectionId: s.id, sortOrder: (judul?.length ?? 0) + 1, ...isi(penanda) } });
        else if (penanda) await tx.lesson.delete({ where: { id: penanda.id } });
      }
      for (const [i, l] of sisa.entries()) await tx.lesson.update({ where: { id: l.id }, data: { sortOrder: 500 + i, ...isi(l) } });
    }
    // Menu bawaan di urutan depan (01-06), kelas lain mengikuti dengan urutan semula.
    const semua = await tx.course.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { id: true, code: true } });
    const urut = (code: string | null) => { const i = MENU_SM_CLASS.findIndex((m) => m.code === code); return i < 0 ? MENU_SM_CLASS.length : i; };
    semua.sort((a, b) => urut(a.code) - urut(b.code));
    for (const [i, c] of semua.entries()) await tx.course.update({ where: { id: c.id }, data: { sortOrder: i + 1 } });
  }, { timeout: 30_000 });
  return belum.map((m) => m.title);
}
