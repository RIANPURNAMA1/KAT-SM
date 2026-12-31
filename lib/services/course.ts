import { prisma } from "../db";
import { isKind, isLayout, type Kind, type Layout } from "../sm-class-jenis";
import { getOnboarding, isHttpUrl, isVideoUrl, videoKind } from "./onboarding";

export type Materi = {
  id: number; title: string; kind: Kind; durationMin: number | null; sectionId: number | null;
  /** Sudah terbit dan ada isinya. false = Coming Soon. */
  terbit: boolean; done: boolean;
  /** Kelas berurutan: materi sebelumnya belum selesai. */
  locked: boolean;
  /** E-book: penulis, sampul, deskripsi singkat, dan posisi baca terakhir member. */
  author: string | null; cover: string | null; ringkas: string | null;
  baca: { page: number; pages: number } | null;
};
export type Bagian = { id: number; title: string; label: string | null; subtitle: string | null; description: string | null; isReference: boolean; materi: Materi[]; rencana: number; progres: Progres };
export type Progres = { done: number; total: number; pct: number };
export type Menu = {
  id: number; title: string; description: string | null; badge: string | null; layout: Layout; requireSequence: boolean;
  /** Nomor urut 1, 2, ... ; null untuk panduan sistem. */
  nomor: number | null;
  /** FQA dan panduan hanya referensi: tidak masuk progres. */
  dilacak: boolean;
  /** Ditandai admin Coming Soon: kartu tidak bisa dibuka dan tidak masuk progres. */
  segera: boolean;
  bagian: Bagian[]; tanpaBagian: Materi[];
  /** Semua materi sesuai urutan tampil. */
  semua: Materi[];
  /** Jumlah materi (termasuk yang direncanakan) di luar referensi. */
  rencana: number; progres: Progres;
  files: { id: number; name: string; size: number; href: string }[];
};

const hitung = (list: Materi[]): Progres => {
  const t = list.filter((m) => m.terbit), done = t.filter((m) => m.done).length;
  return { done, total: t.length, pct: t.length ? Math.round((done / t.length) * 100) : 0 };
};

const adaIsi = (l: { kind: string; url: string; fileId: number | null }) =>
  l.kind === "ARTICLE" || (l.kind === "EBOOK" ? l.fileId !== null : l.kind === "LINK" ? isHttpUrl(l.url) : isVideoUrl(l.url));

/** Seluruh isi SM-Class untuk satu member: menu, status materi, progres, dan kunci orientasi. */
export async function smClass(affiliateId: number) {
  const [ob, courses, selesai, bacaan] = await Promise.all([
    getOnboarding(affiliateId),
    prisma.course.findMany({
      where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      include: {
        sections: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] },
        files: { orderBy: { id: "asc" }, include: { _count: { select: { lessons: true } } } },
        lessons: { where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }], omit: { body: true } },
      },
    }),
    prisma.lessonProgress.findMany({ where: { affiliateId }, select: { lessonId: true } }),
    prisma.readPosition.findMany({ where: { affiliateId }, select: { lessonId: true, page: true, pages: true } }),
  ]);
  const doneIds = new Set(selesai.map((d) => d.lessonId));
  const posisiBaca = new Map(bacaan.map((b) => [b.lessonId, { page: b.page, pages: b.pages }]));
  let nomor = 0;
  const menus = courses.map((c): Menu => {
    const layout = isLayout(c.layout) ? c.layout : "LIST";
    const dilacak = layout !== "FAQ" && layout !== "GUIDE" && !c.comingSoon;
    const referensi = new Set(c.sections.filter((s) => s.isReference).map((s) => s.id));
    const urutBagian = new Map(c.sections.map((s, i) => [s.id, i]));
    const kunci = (id: number | null) => (id === null ? c.sections.length : urutBagian.get(id) ?? c.sections.length);
    let tertahan = false;
    const semua = [...c.lessons].sort((a, b) => kunci(a.sectionId) - kunci(b.sectionId)).map((l): Materi => {
      const terbit = l.isPublished && adaIsi(l), done = doneIds.has(l.id);
      const wajib = c.requireSequence && dilacak && terbit && !(l.sectionId && referensi.has(l.sectionId));
      const locked = wajib && tertahan && !done;
      if (wajib && !done) tertahan = true;
      const ebook = l.kind === "EBOOK";
      return {
        id: l.id, title: l.title, kind: isKind(l.kind) ? l.kind : "VIDEO", durationMin: l.durationMin, sectionId: l.sectionId, terbit, done: done && dilacak, locked,
        author: ebook ? l.author : null, cover: ebook ? l.coverUrl : null, ringkas: ebook ? l.description : null, baca: ebook ? posisiBaca.get(l.id) ?? null : null,
      };
    });
    const bagian = c.sections.map((s): Bagian => {
      const materi = semua.filter((m) => m.sectionId === s.id);
      return { id: s.id, title: s.title, label: s.label, subtitle: s.subtitle, description: s.description, isReference: s.isReference, materi, rencana: Math.max(s.plannedCount, materi.length), progres: hitung(materi) };
    });
    const tanpaBagian = semua.filter((m) => m.sectionId === null);
    return {
      id: c.id, title: c.title, description: c.description, badge: c.badge, layout, requireSequence: c.requireSequence,
      nomor: layout === "GUIDE" ? null : ++nomor, dilacak, segera: c.comingSoon, bagian, tanpaBagian, semua,
      rencana: tanpaBagian.length + bagian.filter((b) => !b.isReference).reduce((a, b) => a + b.rencana, 0),
      progres: hitung(dilacak ? semua.filter((m) => !(m.sectionId && referensi.has(m.sectionId))) : []),
      // Berkas yang dipakai e-book dibaca lewat materinya, bukan diunduh dari daftar berkas.
      files: c.files.filter((f) => f._count.lessons === 0).map((f) => ({ id: f.id, name: f.name, size: f.size, href: `/api/media/files/${f.stored}` })),
    };
  });
  const total = menus.reduce((a, m) => a + m.progres.total, 0), done = menus.reduce((a, m) => a + m.progres.done, 0);
  const lanjut = menus.filter((m) => m.dilacak).flatMap((m) => m.semua.filter((x) => !m.bagian.some((b) => b.isReference && b.id === x.sectionId))).find((x) => x.terbit && !x.done && !x.locked) ?? null;
  return { ob, menus, terbuka: ob.selesai, progres: { done, total, pct: total ? Math.round((done / total) * 100) : 0 } as Progres, lanjut };
}

/** Satu materi beserta menunya. Isi (video, artikel, berkas) hanya disertakan bila sudah terbit dan tidak terkunci. */
export async function materiFor(affiliateId: number, id: number) {
  const data = await smClass(affiliateId);
  const menu = data.menus.find((m) => m.semua.some((x) => x.id === id));
  if (!menu) return null;
  const urutan = menu.semua.findIndex((x) => x.id === id), materi = menu.semua[urutan];
  const bagian = menu.bagian.find((b) => b.id === materi.sectionId) ?? null;
  const satuBagian = bagian ? bagian.materi : menu.tanpaBagian;
  const boleh = data.terbuka && !menu.segera && materi.terbit && !materi.locked;
  const [row, pos] = boleh
    ? await Promise.all([
        prisma.lesson.findUnique({ where: { id }, select: { url: true, body: true, description: true, file: { select: { stored: true, name: true } } } }),
        prisma.videoPosition.findUnique({ where: { affiliateId_lessonId: { affiliateId, lessonId: id } }, select: { seconds: true } }),
      ])
    : [null, null];
  return {
    terbuka: data.terbuka, menu, bagian, materi, nomor: satuBagian.indexOf(materi) + 1,
    dilacak: menu.dilacak && !bagian?.isReference,
    berikut: menu.semua[urutan + 1] ?? null,
    isi: row && { url: row.url.trim(), ...videoKind(row.url.trim()), body: row.body, description: row.description, pdf: row.file ? `/api/media/files/${row.file.stored}` : null, detik: pos?.seconds ?? 0 },
  };
}
