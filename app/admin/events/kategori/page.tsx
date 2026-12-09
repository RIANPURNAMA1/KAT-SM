import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/db";
import { requirePage } from "@/lib/auth";
import { listEventCategories } from "@/lib/services/event-category";
import { Card, CardHeader, Field, Input, PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { createCategory } from "./actions";
import { CategoryRow } from "./CategoryRow";

export const metadata = { title: "Kategori Event" };
export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  await requirePage("event");
  const [cats, counts] = await Promise.all([listEventCategories(), prisma.event.groupBy({ by: ["category"], _count: { _all: true } })]);
  const used = new Map(counts.map((c) => [c.category, c._count._all]));
  return (
    <>
      <PageHeader title="Kategori Event" subtitle="Atur kategori yang muncul di form event, filter, dan halaman publik." actions={<Link href="/admin/events" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-primary"><ArrowLeft className="h-4 w-4" /> Kembali ke event</Link>} />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Daftar kategori" />
          <div className="divide-y divide-slate-100">
            {cats.map((c) => <CategoryRow key={c.id} c={{ id: c.id, key: c.key, label: c.label, sortOrder: c.sortOrder, isActive: c.isActive }} used={used.get(c.key) ?? 0} />)}
          </div>
        </Card>
        <Card className="h-fit p-5">
          <h2 className="text-[15px] font-semibold text-slate-900">Tambah kategori</h2>
          <ActionForm action={createCategory} resetOnSuccess className="mt-3 space-y-3">
            <Field label="Nama kategori"><Input name="label" required minLength={2} maxLength={100} placeholder="mis. Konser, Gathering" /></Field>
            <SubmitButton pendingText="Menyimpan...">Tambah</SubmitButton>
          </ActionForm>
          <p className="mt-3 text-xs text-slate-500">Kategori nonaktif tidak muncul di form baru, tetapi event lama tetap menampilkannya. Kategori yang dipakai event tidak bisa dihapus.</p>
        </Card>
      </div>
    </>
  );
}
