import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BookOpen, ChevronDown, ChevronRight, Download, FileText } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { smClass, type Menu } from "@/lib/services/course";
import { fileExt, fileSize } from "@/lib/format-file";
import { cn } from "@/lib/utils";
import { BarisMateri, DaftarMateri, Judul, KepalaSm, ProgresMenu, SisaRencana, Spanduk, StatusMateri, dua, labelMenu, pil } from "@/components/smclass/Bagian";
import { CariTanya } from "@/components/smclass/CariTanya";

export const dynamic = "force-dynamic";

const kartu = "rounded-[22px] border border-slate-200/80 bg-white shadow-card";

export default async function MenuPage({ params }: { params: Promise<{ id: string }> }) {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") redirect("/member");
  const id = Number((await params).id);
  const [{ menus, terbuka }, t] = await Promise.all([smClass(aff.id), getTranslations("tools")]);
  const m = menus.find((x) => x.id === id);
  if (!m) notFound();
  if (!terbuka) redirect("/member/sm-class"); // orientasi wajib selesai dulu
  const isi = await labelMenu(m);
  return (
    <div className="space-y-5">
      <KepalaSm kembali="/member/sm-class" />
      <Spanduk label={m.nomor === null ? t("smClass.guide") : t("smClass.menuN", { n: dua(m.nomor) })} judul={m.title} teks={[["EBOOK", "FAQ", "GUIDE", "LEVEL"].includes(m.layout) ? null : isi, m.description].filter(Boolean).join(" • ")} />
      <Isi m={m} />
      {m.files.length > 0 && (
        <section className={cn(kartu, "p-4")}>
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink"><FileText className="h-4 w-4 text-primary" /> {t("smClass.filesTitle")}</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {m.files.map((f) => (
              <li key={f.id}>
                <a href={f.href} className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-slate-50 px-3 py-2.5 transition hover:border-primary active:scale-[.99]">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-[10px] font-bold text-primary">{fileExt(f.name)}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-semibold text-ink">{f.name}</span><span className="text-[11px] text-ink-500">{fileSize(f.size)}</span></span>
                  <Download className="h-4 w-4 shrink-0 text-primary" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!m.dilacak && <p className="text-center text-xs text-ink-500">{t("smClass.notTracked")}</p>}
    </div>
  );
}

async function Isi({ m }: { m: Menu }) {
  const t = await getTranslations("tools");
  const utama = m.bagian.filter((b) => !b.isReference), referensi = m.bagian.filter((b) => b.isReference);
  const lain = m.tanpaBagian.length > 0 && <section className="space-y-3">{utama.length > 0 && <Judul>{t("smClass.otherMateri")}</Judul>}<DaftarMateri list={m.tanpaBagian} /></section>;
  const kosong = <p className="rounded-[20px] border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-ink-500">{t("smClass.listLater")}</p>;

  if (m.layout === "FAQ") return (
    <>
      <CariTanya kategori={m.bagian.map((b) => ({ id: b.id, title: b.title }))} list={m.semua.map((x) => ({ id: x.id, title: x.title, sectionId: x.sectionId, baris: <BarisMateri m={x} /> }))} />
      <p className="rounded-[20px] bg-brand-50 p-4 text-[13.5px] leading-relaxed text-brand-600">{t("smClass.faqNote")}</p>
    </>
  );

  if (m.layout === "EBOOK") return (
    <>
      <section className="space-y-3">
        <Judul teks={t("smClass.ebookText")}>{t("smClass.ebookTitle")}</Judul>
        {m.semua.length === 0 ? (
          <div className={cn(kartu, "flex flex-col items-center p-6 text-center")}>
            <span className="flex h-44 w-36 flex-col items-center justify-between rounded-2xl bg-brand-50 pb-4 pt-14 text-brand-600"><BookOpen className="h-7 w-7" strokeWidth={1.8} /><span className="text-sm font-bold">E-BOOK</span></span>
            <p className="mt-4 text-[16px] font-bold text-ink">{t("smClass.ebookLater")}</p>
            <span className={cn(pil, "mt-2.5 bg-amber-50 text-amber-800")}>{t("smClass.comingSoon")}</span>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {m.semua.map((x) => (
              <li key={x.id}>
                <Link href={`/member/sm-class/materi/${x.id}`} className={cn(kartu, "flex h-full flex-col p-3 text-center transition hover:shadow-soft active:scale-[.99]")}>
                  <span className="grid aspect-[4/5] w-full place-items-center rounded-2xl bg-brand-50 text-brand-600"><BookOpen className="h-8 w-8" strokeWidth={1.6} /></span>
                  <span className="mb-2 mt-3 text-[14px] font-bold leading-snug text-ink">{x.title}</span>
                  <span className="mt-auto"><StatusMateri m={x} /></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <ProgresMenu p={m.progres} judul={t("smClass.readProgress")} />
    </>
  );

  if (m.layout === "GUIDE") return <section className="space-y-3"><Judul>{t("smClass.pickTutorial")}</Judul>{m.semua.length ? <DaftarMateri list={m.semua} /> : kosong}</section>;

  if (m.layout === "LEVEL" && utama.length) return (
    <>
      {m.progres.total > 0 && <ProgresMenu p={m.progres} />}
      <section className="space-y-3">
        <Judul teks={t("smClass.pickLevelText")}>{t("smClass.pickLevel")}</Judul>
        <div className="grid gap-4 lg:grid-cols-2">
          {utama.map((b, i) => (
            <article key={b.id} className={cn(kartu, "flex flex-col p-5")}>
              <span className={cn(pil, "self-start bg-brand-50 uppercase text-brand-600")}>{t("smClass.levelN", { n: dua(i + 1) })}{b.label ? ` • ${b.label}` : ""}</span>
              <h3 className="mt-4 text-[22px] font-bold tracking-tight text-ink">{b.title}</h3>
              {b.description && <p className="mt-0.5 text-[13.5px] text-ink-500">{b.description}</p>}
              <ul className="mb-5 mt-4 space-y-2">
                {b.materi.map((x) => <li key={x.id} className="flex gap-3 text-[14px] text-ink"><span aria-hidden className="mt-[7px] h-2 w-2 shrink-0 rounded-full bg-primary" />{x.title}</li>)}
                <li><SisaRencana sisa={b.rencana - b.materi.length} /></li>
              </ul>
              <Link href={`/member/sm-class/${m.id}/${b.id}`} className="mt-auto flex h-12 items-center justify-center gap-1.5 rounded-2xl bg-primary text-[14.5px] font-semibold text-white transition hover:brightness-110 active:scale-[.99]">{t("smClass.seeLevel", { name: b.title })} <ChevronRight className="h-5 w-5" /></Link>
            </article>
          ))}
        </div>
      </section>
      {lain}<Referensi m={m} list={referensi} />
    </>
  );

  if (m.layout === "CATEGORY" && utama.length) return (
    <>
      {m.progres.total > 0 && <ProgresMenu p={m.progres} />}
      <section className="space-y-3">
        <Judul>{t("smClass.pickCategory")}</Judul>
        <div className="grid gap-3 lg:grid-cols-2">
          {utama.map((b, i) => (
            <Link key={b.id} href={`/member/sm-class/${m.id}/${b.id}`} className={cn(kartu, "flex items-start gap-3.5 p-4 transition hover:shadow-soft active:scale-[.99] sm:p-5")}>
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-brand-50 text-[16px] font-bold text-brand-600">{dua(i + 1)}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16.5px] font-bold leading-snug text-ink">{b.title}</span>
                {b.description && <span className="mt-1 block text-[13px] leading-relaxed text-ink-500">{b.description}</span>}
                <span className={cn(pil, "mt-3 bg-brand-50 text-brand-600")}>{t("smClass.countMateri", { count: b.rencana })}</span>
              </span>
              <ChevronRight className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            </Link>
          ))}
        </div>
      </section>
      {lain}<Referensi m={m} list={referensi} />
    </>
  );

  if (utama.length) return (
    <>
      <ProgresMenu p={m.progres} />
      <section className="space-y-3">
        <Judul>{t("smClass.chapters")}</Judul>
        {utama.map((b, i) => (
          <details key={b.id} open={i === 0} className={cn(kartu, "group overflow-hidden")}>
            <summary className="flex min-h-[64px] cursor-pointer list-none items-center gap-4 px-4 py-3 group-open:bg-brand-50 [&::-webkit-details-marker]:hidden">
              <span className="text-[16px] font-bold text-primary">{dua(i + 1)}</span>
              <span className="min-w-0 flex-1"><span className="block text-[15.5px] font-bold leading-snug text-ink">{b.title}</span><span className="text-xs text-ink-500">{t("smClass.countMateri", { count: b.rencana })}{b.progres.total > 0 ? ` • ${t("smClass.countDone", { done: b.progres.done, total: b.progres.total })}` : ""}</span></span>
              <ChevronDown className="h-5 w-5 shrink-0 text-primary transition group-open:rotate-180" />
            </summary>
            <div className="divide-y divide-slate-100 px-4 pb-1">
              {b.materi.map((x) => <BarisMateri key={x.id} m={x} rapat />)}
              <SisaRencana sisa={b.rencana - b.materi.length} />
            </div>
          </details>
        ))}
      </section>
      {lain}<Referensi m={m} list={referensi} />
    </>
  );

  return (
    <>
      <ProgresMenu p={m.progres} />
      <section className="space-y-3"><Judul>{t("smClass.materiList")}</Judul>{m.tanpaBagian.length ? <DaftarMateri list={m.tanpaBagian} /> : kosong}</section>
      <Referensi m={m} list={referensi} />
    </>
  );
}

async function Referensi({ m, list }: { m: Menu; list: Menu["bagian"] }) {
  if (!list.length) return null;
  const t = await getTranslations("tools");
  return (
    <section className="space-y-3">
      <Judul>{t("smClass.references")}</Judul>
      <div className="grid gap-3 lg:grid-cols-2">
        {list.map((b) => (
          <Link key={b.id} href={`/member/sm-class/${m.id}/${b.id}`} className={cn(kartu, "flex items-center gap-3.5 p-4 transition hover:shadow-soft active:scale-[.99]")}>
            <BookOpen className="h-7 w-7 shrink-0 text-primary" strokeWidth={1.7} />
            <span className="min-w-0 flex-1"><span className="block text-[14.5px] font-bold leading-snug text-ink">{b.title}</span><span className="mt-0.5 block text-[12.5px] text-ink-500">{t("smClass.countLink", { count: b.rencana })}{b.materi.some((x) => x.terbit) ? "" : ` • ${t("smClass.underReview")}`}</span></span>
            <ChevronRight className="h-5 w-5 shrink-0 text-primary" />
          </Link>
        ))}
      </div>
    </section>
  );
}
