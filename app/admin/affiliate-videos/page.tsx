import { ArrowDown, ArrowUp } from "lucide-react";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { fmtDate } from "@/lib/format";
import { Alert, Card, EmptyRow, PageHeader, StatusBadge, Table, Td, Th, THead } from "@/components/ui";
import { ActionButton } from "@/components/forms";
import { CreateVideoButton, EditVideoButton } from "@/components/affiliate/VideoForms";
import { getVideoUploadConfig } from "@/lib/video-settings";
import { deleteVideo, moveVideo } from "./actions";

export const metadata = { title: "Video Sambutan" };

export default async function AffiliateVideosPage() {
  const admin = await requirePage("affiliate");
  const [videos, activeAffiliates] = await Promise.all([
    prisma.affiliateVideo.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }], include: { _count: { select: { progress: true } } } }),
    prisma.affiliate.count({ where: { status: "APPROVED" } }),
  ]);
  const cfg = await getVideoUploadConfig();
  const canCreate = can(admin, "affiliate", "create");
  const canUpdate = can(admin, "affiliate", "update");
  const canDelete = can(admin, "affiliate", "delete");

  return (
    <>
      <PageHeader
        title="Video Sambutan"
        subtitle="Video panduan yang wajib ditonton affiliate secara berurutan di dashboard mereka."
        actions={canCreate ? <CreateVideoButton cfg={cfg} /> : undefined}
      />
      <div className="mb-4"><Alert>Affiliate menonton dari video teratas ke bawah. Video berikutnya terbuka setelah video sebelumnya selesai. Mengubah urutan atau menambah video baru langsung berlaku di dashboard affiliate.</Alert></div>
      <Card>
        <Table>
          <THead><tr><Th className="w-16">Urutan</Th><Th>Video</Th><Th>Status</Th><Th className="text-right">Selesai ditonton</Th><Th>Dibuat</Th><Th className="text-right">Aksi</Th></tr></THead>
          <tbody>
            {videos.length === 0 && <EmptyRow colSpan={6} text="Belum ada video. Klik Tambah Video untuk membuat video pertama." />}
            {videos.map((v, i) => (
              <tr key={v.id}>
                <Td className="text-center font-semibold text-slate-500">{i + 1}</Td>
                <Td>
                  <span className="block font-semibold text-slate-900">{v.title}</span>
                  <a href={v.url} target="_blank" rel="noopener noreferrer" className="block max-w-md truncate text-xs text-brand-600 hover:underline">{v.url}</a>
                  {v.description && <span className="block max-w-md truncate text-xs text-slate-400">{v.description}</span>}
                </Td>
                <Td><StatusBadge status={v.isActive ? "ACTIVE" : "INACTIVE"} label={v.isActive ? "Tampil" : "Disembunyikan"} /></Td>
                <Td className="text-right text-xs">{v._count.progress} / {activeAffiliates} affiliate</Td>
                <Td className="whitespace-nowrap text-xs">{fmtDate(v.createdAt)}</Td>
                <Td>
                  <div className="flex items-center justify-end gap-1.5">
                    {canUpdate && (
                      <>
                        {i > 0 && <ActionButton action={moveVideo} fields={{ id: v.id, dir: "up" }} label={<ArrowUp className="h-3.5 w-3.5" />} />}
                        {i < videos.length - 1 && <ActionButton action={moveVideo} fields={{ id: v.id, dir: "down" }} label={<ArrowDown className="h-3.5 w-3.5" />} />}
                        <EditVideoButton cfg={cfg} v={{ id: v.id, title: v.title, description: v.description, url: v.url, isActive: v.isActive }} />
                      </>
                    )}
                    {canDelete && <ActionButton action={deleteVideo} fields={{ id: v.id }} label="Hapus" variant="danger" confirm={`Hapus video "${v.title}"? Progres tonton affiliate untuk video ini juga ikut terhapus.`} />}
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
