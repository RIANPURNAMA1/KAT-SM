import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowDown, ArrowLeft, ArrowUp } from "lucide-react";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { Card, EmptyRow, PageHeader, StatusBadge, Table, Td, Th, THead } from "@/components/ui";
import { ActionButton } from "@/components/forms";
import { CreateLessonButton, EditLessonButton, SectionButton } from "@/components/affiliate/CourseForms";
import { getVideoUploadConfig } from "@/lib/video-settings";
import { CourseFileUploader } from "@/components/affiliate/CourseFileUploader";
import { fileExt, fileSize } from "@/lib/format-file";
import { KINDS, isKind, type Kind } from "@/lib/sm-class-jenis";
import { deleteCourseFile, deleteLesson, deleteSection, moveLesson, moveSection } from "../actions";

export const dynamic = "force-dynamic";

export default async function CourseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requirePage("affiliate");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const course = await prisma.course.findUnique({ where: { id }, include: { sections: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }, files: { orderBy: { id: "asc" } }, lessons: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }], include: { _count: { select: { progress: true } } } } } });
  if (!course) notFound();
  const cfg = await getVideoUploadConfig();
  const canCreate = can(admin, "affiliate", "create"), canUpdate = can(admin, "affiliate", "update"), canDelete = can(admin, "affiliate", "delete");
  const lessons = course.lessons;
  const bagian = course.sections.map((s) => ({ id: s.id, title: s.title }));
  const pdf = course.files.filter((f) => f.stored.endsWith(".pdf")).map((f) => ({ id: f.id, title: f.name }));
  const terakhir = lessons.at(-1)?.kind ?? "";
  const jenis: Kind = course.layout === "EBOOK" ? "EBOOK" : isKind(terakhir) ? terakhir : "VIDEO";
  const form = { cfg, bagian, pdf, jenis };
  const kelompok = [...course.sections.map((s) => ({ s, list: lessons.filter((l) => l.sectionId === s.id) })), { s: null, list: lessons.filter((l) => l.sectionId === null) }].filter((k) => k.s || k.list.length || !course.sections.length);

  return (
    <>
      <Link href="/admin/kelas" className="mb-2 inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> Kelas Materi</Link>
      <PageHeader title={course.title} subtitle={course.description ?? "Atur video pembelajaran di kelas ini. Urutan dari atas ke bawah."} actions={canCreate ? <><SectionButton courseId={course.id} /><CreateLessonButton courseId={course.id} {...form} /></> : undefined} />
      <div className="space-y-5">
        {kelompok.map(({ s, list }, n) => (
          <Card key={s?.id ?? 0}>
            {(s || course.sections.length > 0) && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
                <div className="min-w-0">
                  <h2 className="text-[15px] font-semibold text-slate-900">{s ? s.title : "Tanpa kelompok"}</h2>
                  {s && <p className="text-xs text-slate-500">{[s.isReference ? "Referensi tambahan" : null, `${list.length} materi${s.plannedCount > list.length ? ` dari ${s.plannedCount} yang direncanakan` : ""}`, s.description].filter(Boolean).join(" · ")}</p>}
                </div>
                {s && (
                  <div className="flex items-center gap-1.5">
                    {canUpdate && (<>
                      {n > 0 && <ActionButton action={moveSection} fields={{ id: s.id, dir: "up" }} label={<ArrowUp className="h-3.5 w-3.5" />} />}
                      {n < course.sections.length - 1 && <ActionButton action={moveSection} fields={{ id: s.id, dir: "down" }} label={<ArrowDown className="h-3.5 w-3.5" />} />}
                      <SectionButton courseId={course.id} b={{ id: s.id, title: s.title, label: s.label, subtitle: s.subtitle, description: s.description, plannedCount: s.plannedCount, isReference: s.isReference }} />
                    </>)}
                    {canDelete && <ActionButton action={deleteSection} fields={{ id: s.id }} label="Hapus" variant="danger" confirm={`Hapus kelompok "${s.title}"? Materi di dalamnya tidak ikut terhapus, hanya menjadi tanpa kelompok.`} />}
                  </div>
                )}
              </div>
            )}
            <Table>
              <THead><tr><Th className="w-14">Urutan</Th><Th>Materi</Th><Th>Jenis</Th><Th>Status</Th><Th className="text-right">Selesai</Th><Th className="text-right">Aksi</Th></tr></THead>
              <tbody>
                {list.length === 0 && <EmptyRow colSpan={6} text="Belum ada materi. Klik Tambah Materi." />}
                {list.map((l, i) => {
                  const ada = Boolean(l.url || l.body || l.fileId);
                  return (
                    <tr key={l.id}>
                      <Td className="text-center font-semibold text-slate-500">{i + 1}</Td>
                      <Td>
                        <span className="block font-semibold text-slate-900">{l.title}</span>
                        {l.url && <a href={l.url} target="_blank" rel="noopener noreferrer" className="block max-w-md truncate text-xs text-brand-600 hover:underline">{l.url}</a>}
                        {!ada && <span className="block text-xs text-amber-700">Isi belum ada</span>}
                        {l.description && <span className="block max-w-md truncate text-xs text-slate-400">{l.description}</span>}
                      </Td>
                      <Td className="text-xs">{isKind(l.kind) ? KINDS[l.kind] : l.kind}{l.durationMin ? ` · ${l.durationMin} menit` : ""}</Td>
                      <Td>{!l.isActive ? <StatusBadge status="INACTIVE" label="Disembunyikan" /> : l.isPublished && ada ? <StatusBadge status="ACTIVE" label="Terbit" /> : <StatusBadge status="PENDING" label="Coming Soon" />}</Td>
                      <Td className="text-right text-xs">{l._count.progress} member</Td>
                      <Td>
                        <div className="flex items-center justify-end gap-1.5">
                          {canUpdate && (<>
                            {i > 0 && <ActionButton action={moveLesson} fields={{ id: l.id, dir: "up" }} label={<ArrowUp className="h-3.5 w-3.5" />} />}
                            {i < list.length - 1 && <ActionButton action={moveLesson} fields={{ id: l.id, dir: "down" }} label={<ArrowDown className="h-3.5 w-3.5" />} />}
                            <EditLessonButton {...form} l={{ id: l.id, title: l.title, kind: l.kind, sectionId: l.sectionId, description: l.description, body: l.body, url: l.url, fileId: l.fileId, author: l.author, durationMin: l.durationMin, isActive: l.isActive, isPublished: l.isPublished }} />
                          </>)}
                          {canDelete && <ActionButton action={deleteLesson} fields={{ id: l.id }} label="Hapus" variant="danger" confirm={`Hapus materi "${l.title}"? Progres member untuk materi ini ikut terhapus.`} />}
                        </div>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </Card>
        ))}
      </div>

      <Card className="mt-5 p-5">
        <h2 className="text-[15px] font-semibold text-slate-900">Berkas materi</h2>
        <p className="mt-0.5 text-xs text-slate-500">Dokumen pendukung kelas (PDF, Word, Excel, PowerPoint) yang bisa diunduh member. PDF yang dipilih sebagai e-book dibaca di dalam sistem dan tidak muncul di daftar unduhan.</p>
        {canCreate && <div className="mt-3"><CourseFileUploader courseId={course.id} /></div>}
        <ul className="mt-3 divide-y divide-slate-100">
          {course.files.length === 0 && <li className="py-4 text-center text-xs text-slate-400">Belum ada berkas.</li>}
          {course.files.map((f) => (
            <li key={f.id} className="flex items-center gap-3 py-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-primary/10 text-[10px] font-bold text-primary">{fileExt(f.name)}</span>
              <div className="min-w-0 flex-1">
                <a href={`/api/media/files/${f.stored}`} className="block truncate text-sm font-semibold text-slate-900 hover:text-primary">{f.name}</a>
                <span className="text-xs text-slate-400">{fileSize(f.size)}</span>
              </div>
              {canDelete && <ActionButton action={deleteCourseFile} fields={{ id: f.id }} label="Hapus" variant="danger" confirm={`Hapus berkas "${f.name}"?`} />}
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
