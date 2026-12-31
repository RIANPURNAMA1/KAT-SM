import Link from "next/link";
import { ArrowDown, ArrowUp, ChevronRight } from "lucide-react";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { Alert, Card, EmptyRow, PageHeader, StatusBadge, Table, Td, Th, THead } from "@/components/ui";
import { ActionButton } from "@/components/forms";
import { CreateCourseButton, EditCourseButton } from "@/components/affiliate/CourseForms";
import { ebookBelumSiap, menuBelumAda } from "@/lib/program-sm-class";
import { LAYOUTS, isLayout } from "@/lib/sm-class-jenis";
import { SM_CLASS_SETTING } from "@/lib/services/onboarding";
import { createEbookWajib, createProgramSmClass, deleteCourse, moveCourse, setSmClassOpen } from "./actions";

export const metadata = { title: "Kelas Materi" };
export const dynamic = "force-dynamic";

export default async function CoursesPage() {
  const admin = await requirePage("affiliate");
  const [courses, learners] = await Promise.all([
    prisma.course.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }], include: { _count: { select: { lessons: true } }, lessons: { where: { isPublished: true }, select: { id: true } } } }),
    prisma.lessonProgress.groupBy({ by: ["lessonId"], _count: { _all: true } }),
  ]);
  const lessons = await prisma.lesson.findMany({ select: { id: true, courseId: true } });
  const doneBy = new Map<number, number>();
  const cOf = new Map(lessons.map((l) => [l.id, l.courseId]));
  for (const g of learners) { const c = cOf.get(g.lessonId); if (c) doneBy.set(c, (doneBy.get(c) ?? 0) + g._count._all); }
  const canCreate = can(admin, "affiliate", "create"), canUpdate = can(admin, "affiliate", "update"), canDelete = can(admin, "affiliate", "delete");

  const belumAda = (await menuBelumAda()).length;
  const ebookKurang = await ebookBelumSiap();
  const dibuka = (await prisma.setting.findUnique({ where: { key: SM_CLASS_SETTING } }))?.value === "1";

  return (
    <>
      <PageHeader title="Kelas Materi" subtitle="Susun kelas dan video pembelajaran untuk member." actions={canCreate ? <>{belumAda > 0 && <ActionButton action={createProgramSmClass} fields={{}} label={`Siapkan ${belumAda} menu SM-Class`} title="Siapkan menu SM-Class" confirm="Kerangka enam menu dan panduan sistem dibuat sesuai desain, semua materinya Coming Soon. Kelas yang sudah ada isinya tidak diubah isinya, hanya digeser ke bawah menu bawaan." />}{!!ebookKurang && <ActionButton action={createEbookWajib} fields={{}} label="Siapkan 5 e-book wajib baca" title="Siapkan e-book wajib baca" confirm="Lima judul e-book (penulis, sampul, deskripsi) dibuat di menu E-Book Wajib Baca dengan status Coming Soon. PDF-nya diunggah terpisah di Kelola Materi. E-book yang sudah ada tidak diubah isinya." />}<CreateCourseButton /></> : undefined} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">SM-Class untuk member <StatusBadge status={dibuka ? "ACTIVE" : "PENDING"} label={dibuka ? "Dibuka" : "Coming Soon"} /></p>
          <p className="mt-1 text-xs text-slate-500">{dibuka ? "Member bisa membuka menu SM-Class." : "Tombol SM-Class tampil sebagai Coming Soon. Isi kelas tetap bisa disiapkan di sini."}</p>
        </div>
        {canUpdate && <ActionButton action={setSmClassOpen} fields={{ open: dibuka ? "0" : "1" }} label={dibuka ? "Jadikan Coming Soon" : "Buka untuk member"} title={dibuka ? "Jadikan Coming Soon" : "Buka SM-Class"} confirm={dibuka ? "Member tidak bisa membuka SM-Class sampai dibuka lagi. Isi dan progres belajar tetap tersimpan." : "Semua member langsung bisa membuka SM-Class. Pastikan video sambutan dan isinya sudah benar."} />}
      </div>
      <div className="mb-4"><Alert>Setiap kelas adalah satu menu di SM-Class. Isinya video, artikel, e-book, atau tautan. Member melihatnya di menu <b>SM-Class</b>, sesuai urutan di tabel ini, dan progres tontonnya tercatat otomatis. Untuk <b>upload video</b>, klik <b>Kelola Materi</b> pada kelas, lalu tombol <b>Tambah Materi</b>.</Alert></div>
      <Card>
        <Table>
          <THead><tr><Th className="w-14">Urutan</Th><Th>Kelas</Th><Th className="text-right">Materi</Th><Th>Status</Th><Th className="text-right">Video selesai ditonton</Th><Th className="text-right">Aksi</Th></tr></THead>
          <tbody>
            {courses.length === 0 && <EmptyRow colSpan={6} text="Belum ada kelas. Klik Buat Kelas untuk memulai." />}
            {courses.map((c, i) => (
              <tr key={c.id}>
                <Td className="text-center font-semibold text-slate-500">{i + 1}</Td>
                <Td>
                  <Link href={`/admin/kelas/${c.id}`} className="group flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {c.coverUrl ? <img src={c.coverUrl} alt="" className="h-12 w-20 shrink-0 rounded-md object-cover" /> : <span className="grid h-12 w-20 shrink-0 place-items-center rounded-md bg-primary/10 text-xs font-bold text-primary">KELAS</span>}
                    <span className="min-w-0">
                      <span className="block font-semibold text-slate-900 group-hover:text-primary">{c.title}</span>
                      <span className="block text-xs text-brand-600">{isLayout(c.layout) ? LAYOUTS[c.layout] : c.layout}</span>
                      {c.description && <span className="block max-w-md truncate text-xs text-slate-400">{c.description}</span>}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 group-hover:text-primary" />
                  </Link>
                </Td>
                <Td className="text-right">{c._count.lessons}<span className="block text-xs text-slate-400">{c.lessons.length} terbit</span></Td>
                <Td><StatusBadge status={c.isActive ? "ACTIVE" : "INACTIVE"} label={c.isActive ? "Tampil" : "Disembunyikan"} />{c.isActive && c.comingSoon && <span className="ml-1.5"><StatusBadge status="PENDING" label="Coming Soon" /></span>}</Td>
                <Td className="text-right text-xs">{doneBy.get(c.id) ?? 0}</Td>
                <Td>
                  <div className="flex items-center justify-end gap-1.5">
                    <Link href={`/admin/kelas/${c.id}`} className="inline-flex h-8 items-center rounded-full bg-primary px-3 text-xs font-semibold text-white hover:brightness-110">Kelola Materi</Link>
                    {canUpdate && (<>
                      {i > 0 && <ActionButton action={moveCourse} fields={{ id: c.id, dir: "up" }} label={<ArrowUp className="h-3.5 w-3.5" />} />}
                      {i < courses.length - 1 && <ActionButton action={moveCourse} fields={{ id: c.id, dir: "down" }} label={<ArrowDown className="h-3.5 w-3.5" />} />}
                      <EditCourseButton c={{ id: c.id, title: c.title, description: c.description, coverUrl: c.coverUrl, badge: c.badge, layout: c.layout, isActive: c.isActive, requireSequence: c.requireSequence, comingSoon: c.comingSoon }} />
                    </>)}
                    {canDelete && <ActionButton action={deleteCourse} fields={{ id: c.id }} label="Hapus" variant="danger" confirm={`Hapus kelas "${c.title}"? Semua video di dalamnya dan progres tonton member ikut terhapus.`} />}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
