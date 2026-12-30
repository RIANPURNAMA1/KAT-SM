import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowDown, ArrowLeft, ArrowUp } from "lucide-react";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { Card, EmptyRow, PageHeader, StatusBadge, Table, Td, Th, THead } from "@/components/ui";
import { ActionButton } from "@/components/forms";
import { CreateLessonButton, EditLessonButton } from "@/components/affiliate/CourseForms";
import { getVideoUploadConfig } from "@/lib/video-settings";
import { CourseFileUploader } from "@/components/affiliate/CourseFileUploader";
import { fileExt, fileSize } from "@/lib/format-file";
import { deleteCourseFile, deleteLesson, moveLesson } from "../actions";

export const dynamic = "force-dynamic";

export default async function CourseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requirePage("affiliate");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const course = await prisma.course.findUnique({ where: { id }, include: { files: { orderBy: { id: "asc" } }, lessons: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }], include: { _count: { select: { progress: true } } } } } });
  if (!course) notFound();
  const cfg = await getVideoUploadConfig();
  const canCreate = can(admin, "affiliate", "create"), canUpdate = can(admin, "affiliate", "update"), canDelete = can(admin, "affiliate", "delete");
  const lessons = course.lessons;

  return (
    <>
      <Link href="/admin/kelas" className="mb-2 inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> Kelas Materi</Link>
      <PageHeader title={course.title} subtitle={course.description ?? "Atur video pembelajaran di kelas ini. Urutan dari atas ke bawah."} actions={canCreate ? <CreateLessonButton courseId={course.id} cfg={cfg} /> : undefined} />
      <Card>
        <Table>
          <THead><tr><Th className="w-14">Urutan</Th><Th>Materi</Th><Th>Durasi</Th><Th>Status</Th><Th className="text-right">Selesai ditonton</Th><Th className="text-right">Aksi</Th></tr></THead>
          <tbody>
            {lessons.length === 0 && <EmptyRow colSpan={6} text="Belum ada materi. Klik Tambah Materi." />}
            {lessons.map((l, i) => (
              <tr key={l.id}>
                <Td className="text-center font-semibold text-slate-500">{i + 1}</Td>
                <Td>
                  <span className="block font-semibold text-slate-900">{l.title}</span>
                  {l.url ? <a href={l.url} target="_blank" rel="noopener noreferrer" className="block max-w-md truncate text-xs text-brand-600 hover:underline">{l.url}</a> : <span className="block text-xs text-amber-700">{l.description ? "Bacaan, tanpa video" : "Belum ada video, tampil sebagai Segera terbit"}</span>}
                  {l.description && <span className="block max-w-md truncate text-xs text-slate-400">{l.description}</span>}
                </Td>
                <Td className="text-xs">{l.durationMin ? `${l.durationMin} menit` : "-"}</Td>
                <Td><StatusBadge status={l.isActive ? "ACTIVE" : "INACTIVE"} label={l.isActive ? "Tampil" : "Disembunyikan"} /></Td>
                <Td className="text-right text-xs">{l._count.progress} affiliate</Td>
                <Td>
                  <div className="flex items-center justify-end gap-1.5">
                    {canUpdate && (<>
                      {i > 0 && <ActionButton action={moveLesson} fields={{ id: l.id, dir: "up" }} label={<ArrowUp className="h-3.5 w-3.5" />} />}
                      {i < lessons.length - 1 && <ActionButton action={moveLesson} fields={{ id: l.id, dir: "down" }} label={<ArrowDown className="h-3.5 w-3.5" />} />}
                      <EditLessonButton cfg={cfg} l={{ id: l.id, title: l.title, description: l.description, url: l.url, durationMin: l.durationMin, isActive: l.isActive }} />
                    </>)}
                    {canDelete && <ActionButton action={deleteLesson} fields={{ id: l.id }} label="Hapus" variant="danger" confirm={`Hapus video "${l.title}"? Progres tonton member untuk video ini ikut terhapus.`} />}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>

      <Card className="mt-5 p-5">
        <h2 className="text-[15px] font-semibold text-slate-900">Berkas materi</h2>
        <p className="mt-0.5 text-xs text-slate-500">Dokumen pendukung kelas (PDF, Word, Excel, PowerPoint) yang bisa diunduh member di halaman kelas.</p>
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
