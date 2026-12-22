import { ArrowDown, ArrowUp } from "lucide-react";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { Alert, Card, CardBody, CardHeader, EmptyRow, Field, Input, PageHeader, StatusBadge, Table, Td, Th, THead } from "@/components/ui";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { driveKey, programDriveLinks } from "@/lib/services/amunisi";
import { CreatePromoButton, EditPromoButton } from "./PromoForms";
import { deletePromo, movePromo, saveDriveLinks } from "./actions";

export const metadata = { title: "Amunisi Promosi" };

export default async function PromoMaterialsPage() {
  const admin = await requirePage("affiliate");
  const [rows, products, events] = await Promise.all([
    prisma.promoMaterial.findMany({ orderBy: [{ kind: "asc" }, { sortOrder: "asc" }, { id: "asc" }], include: { product: { select: { name: true } }, event: { select: { name: true } } } }),
    prisma.product.findMany({ where: { status: "ACTIVE" }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.event.findMany({ orderBy: { startAt: "desc" }, take: 100, select: { id: true, name: true } }),
  ]);
  const targets = { products, events };
  const programs = await programDriveLinks();
  const canCreate = can(admin, "affiliate", "create");
  const canUpdate = can(admin, "affiliate", "update");
  const canDelete = can(admin, "affiliate", "delete");

  return (
    <>
      <PageHeader title="Amunisi Promosi" subtitle="Folder Google Drive per program untuk menu Amunisi Promosi member, serta materi untuk halaman event dan program." actions={canCreate ? <CreatePromoButton targets={targets} /> : undefined} />
      <div className="mb-4"><Alert>Link Telegram Bank Konten diatur di menu Pengaturan.</Alert></div>
      <Card className="mb-4">
        <CardHeader title="Folder Google Drive per program" subtitle='Tampil di Tools > Amunisi Promosi member. Atur folder "Siapa saja yang memiliki link" sebagai Pelihat. Kosong = "Segera hadir".' />
        <CardBody>
          <ActionForm action={saveDriveLinks} className="space-y-3">
            {programs.map((p) => (
              <Field key={p.id} label={p.name}><Input name={driveKey(p.id)} type="url" defaultValue={p.url} placeholder="https://drive.google.com/drive/folders/..." disabled={!canUpdate} /></Field>
            ))}
            {canUpdate && <div className="flex justify-end"><SubmitButton>Simpan link</SubmitButton></div>}
          </ActionForm>
        </CardBody>
      </Card>
      <Card>
        <Table>
          <THead><tr><Th>Jenis</Th><Th>Untuk</Th><Th>Materi</Th><Th>Status</Th><Th className="text-right">Aksi</Th></tr></THead>
          <tbody>
            {rows.length === 0 && <EmptyRow colSpan={5} text="Belum ada materi. Klik Tambah Materi." />}
            {rows.map((r) => {
              const sameKind = rows.filter((x) => x.kind === r.kind);
              const k = sameKind.findIndex((x) => x.id === r.id);
              return (
                <tr key={r.id}>
                  <Td className="text-xs font-semibold">{r.kind === "VIDEO" ? "Video" : "Poster"}</Td>
                  <Td className="whitespace-nowrap text-xs">
                    {r.product ? <span className="rounded-full bg-sky-50 px-2 py-0.5 font-semibold text-sky-700">Program · {r.product.name}</span>
                      : r.event ? <span className="rounded-full bg-violet-50 px-2 py-0.5 font-semibold text-violet-700">Event · {r.event.name}</span>
                      : <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">Umum</span>}
                  </Td>
                  <Td>
                    <div className="flex items-start gap-3">
                      {r.kind === "POSTER" && /* eslint-disable-next-line @next/next/no-img-element */ <img src={r.url} alt="" className="h-14 w-14 shrink-0 rounded-md border border-slate-200 object-cover" />}
                      <div className="min-w-0">
                        <span className="block font-semibold text-slate-900">{r.title}</span>
                        {r.kind === "VIDEO" && <a href={r.url} target="_blank" rel="noopener noreferrer" className="block max-w-md truncate text-xs text-brand-600 hover:underline">{r.url}</a>}
                        {r.caption && <span className="block max-w-md truncate text-xs text-slate-400">{r.caption}</span>}
                      </div>
                    </div>
                  </Td>
                  <Td><StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} label={r.isActive ? "Tampil" : "Disembunyikan"} /></Td>
                  <Td>
                    <div className="flex items-center justify-end gap-1.5">
                      {canUpdate && (<>
                        {k > 0 && <ActionButton action={movePromo} fields={{ id: r.id, dir: "up" }} label={<ArrowUp className="h-3.5 w-3.5" />} />}
                        {k < sameKind.length - 1 && <ActionButton action={movePromo} fields={{ id: r.id, dir: "down" }} label={<ArrowDown className="h-3.5 w-3.5" />} />}
                        <EditPromoButton p={{ id: r.id, kind: r.kind, title: r.title, url: r.url, caption: r.caption, description: r.description, isActive: r.isActive, productId: r.productId, eventId: r.eventId }} targets={targets} />
                      </>)}
                      {canDelete && <ActionButton action={deletePromo} fields={{ id: r.id }} label="Hapus" variant="danger" confirm={`Hapus materi "${r.title}"?`} />}
                    </div>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
