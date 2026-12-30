import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { smClass } from "@/lib/services/course";
import { DaftarMateri, Judul, KepalaSm, ProgresMenu, SisaRencana, Spanduk, dua } from "@/components/smclass/Bagian";

export const dynamic = "force-dynamic";

/** Daftar materi satu level atau kategori. */
export default async function BagianPage({ params }: { params: Promise<{ id: string; bagian: string }> }) {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") redirect("/member");
  const p = await params;
  const [{ menus, terbuka }, t] = await Promise.all([smClass(aff.id), getTranslations("tools")]);
  const m = menus.find((x) => x.id === Number(p.id)), b = m?.bagian.find((x) => x.id === Number(p.bagian));
  if (!m || !b) notFound();
  if (!terbuka) redirect("/member/sm-class");
  const urut = m.bagian.filter((x) => !x.isReference).indexOf(b) + 1;
  const jenis = b.isReference ? t("smClass.references") : m.layout === "LEVEL" ? t("smClass.levelN", { n: dua(urut) }) : m.layout === "CATEGORY" ? t("smClass.categoryN", { n: dua(urut) }) : t("smClass.chapterN", { n: dua(urut) });
  return (
    <div className="space-y-5">
      <KepalaSm kembali={`/member/sm-class/${m.id}`} />
      <Spanduk label={`${m.nomor === null ? t("smClass.guide") : t("smClass.menuN", { n: dua(m.nomor) })} • ${jenis}`} judul={b.title} judul2={b.subtitle} teks={b.description} />
      {m.dilacak && !b.isReference && <ProgresMenu p={b.progres} />}
      <section className="space-y-3">
        <Judul>{t("smClass.materiList")}</Judul>
        <DaftarMateri list={b.materi} />
        <SisaRencana sisa={b.rencana - b.materi.length} kartu />
        {b.rencana === 0 && <p className="rounded-[20px] border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-ink-500">{t("smClass.listLater")}</p>}
      </section>
    </div>
  );
}
