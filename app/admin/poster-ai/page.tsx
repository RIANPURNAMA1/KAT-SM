import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { Alert, PageHeader } from "@/components/ui";
import { fmtDateTime, rupiah } from "@/lib/format";
import { Sparkles } from "lucide-react";
import { BATAS_PROSES_MS, KUALITAS, UKURAN, daftarDesain, posterAiTerkunci, posterAiEnabled, posterAiLimitHarian, posterAiModel } from "@/lib/services/poster-ai";
import { AutoRefresh, ChatPoster, type EventOpsi, type Pesan } from "./PosterAiClient";

export const metadata = { title: "Poster AI" };
export const dynamic = "force-dynamic";

/** Poster lama (sebelum mode chat) dijadikan satu percakapan per poster, sekali saja. */
async function rapikanPosterLama() {
  const lama = await prisma.posterAi.findMany({ where: { chatId: null }, take: 200 });
  for (const p of lama) {
    const chat = await prisma.posterAiChat.create({
      data: { adminId: p.adminId, adminName: p.adminName, judul: (p.pesan ?? p.prompt).replace(/\s+/g, " ").slice(0, 80), createdAt: p.createdAt },
    });
    await prisma.posterAi.update({ where: { id: p.id }, data: { chatId: chat.id, pesan: p.pesan ?? p.prompt } });
  }
}

export default async function PosterAiPage({ searchParams }: { searchParams: Promise<{ chat?: string }> }) {
  const admin = await requirePage("affiliate");
  if (posterAiTerkunci()) {
    return (
      <>
        <PageHeader title="Poster AI" subtitle="Buat & revisi poster promosi dengan AI lewat chat." />
        <div className="grid place-items-center rounded-md border border-white/80 bg-white/85 px-6 py-16 text-center shadow-card">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-brand-50 text-brand-600"><Sparkles className="h-8 w-8" /></span>
          <span className="mt-4 rounded-full bg-amber-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-700">Coming soon</span>
          <h2 className="mt-3 text-xl font-bold text-slate-900">Poster AI segera hadir</h2>
          <p className="mt-2 max-w-md text-sm text-slate-500">
            Fitur pembuat poster dengan AI sedang kami siapkan. Nantinya Anda cukup mengetik kebutuhan poster, melampirkan logo atau foto,
            lalu hasilnya bisa langsung disimpan ke Amunisi Promosi atau dijadikan poster event.
          </p>
        </div>
      </>
    );
  }
  await rapikanPosterLama();
  const chatId = Number((await searchParams).chat) || null;
  const hariIni = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const [chats, chat, events, products, terpakai, desain] = await Promise.all([
    prisma.posterAiChat.findMany({ orderBy: { updatedAt: "desc" }, take: 60, include: { _count: { select: { posters: true } } } }),
    chatId ? prisma.posterAiChat.findUnique({ where: { id: chatId }, include: { posters: { orderBy: { id: "asc" } } } }) : null,
    prisma.event.findMany({ orderBy: { startAt: "desc" }, take: 60, select: { id: true, name: true, startAt: true, endAt: true, location: true, isPaid: true, price: true, strikePrice: true, capacity: true } }),
    prisma.product.findMany({ where: { status: "ACTIVE" }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.posterAi.aggregate({ where: { adminId: admin.id, createdAt: { gte: new Date(`${hariIni}T00:00:00+07:00`) }, status: { not: "GAGAL" } }, _sum: { jumlah: true } }),
    daftarDesain(),
  ]);
  const now = Date.now();
  // Proses yang macet (mis. server restart di tengah generate) ditampilkan sebagai gagal.
  const pesan: Pesan[] = (chat?.posters ?? []).map((r) => {
    const macet = r.status === "PROSES" && now - r.createdAt.getTime() > BATAS_PROSES_MS;
    const ref = (r.referensi as string[] | null) ?? [];
    return {
      id: r.id, pesan: r.pesan ?? r.prompt, size: r.size, quality: r.quality, jumlah: r.jumlah, adminName: r.adminName,
      status: macet ? "GAGAL" : r.status, error: macet ? "Waktu proses habis (server mungkin restart). Kirim ulang pesannya." : r.error,
      hasil: (r.hasil as string[] | null) ?? [],
      // Lampiran = referensi selain gambar basis / desain di urutan pertama.
      lampiran: ref.filter((u) => u !== r.basis && u !== chat?.desain).map((u) => encodeURI(u)),
      basis: r.basis, waktu: fmtDateTime(r.createdAt),
      detik: r.selesaiAt ? Math.round((r.selesaiAt.getTime() - r.createdAt.getTime()) / 1000) : null,
    };
  });
  const WIB = "Asia/Jakarta";
  const jamOf = (d: Date) => d.toLocaleTimeString("id-ID", { timeZone: WIB, hour: "2-digit", minute: "2-digit" }).replace(":", ".");
  const eventOpsi: EventOpsi[] = events.map((e) => ({
    id: e.id, name: e.name,
    teks: [
      `Nama event: "${e.name}"`,
      `Hari & tanggal: "${e.startAt.toLocaleDateString("id-ID", { timeZone: WIB, weekday: "long", day: "numeric", month: "long", year: "numeric" })}"`,
      `Jam: "${jamOf(e.startAt)}${e.endAt ? ` - ${jamOf(e.endAt)}` : ""} WIB"`,
      e.location ? `Lokasi: "${e.location}"` : "",
      e.strikePrice ? `Harga coret: "${rupiah(e.strikePrice)}"` : "",
      `Harga: "${e.isPaid ? rupiah(e.price) : "GRATIS"}"`,
      e.capacity > 0 ? `Kuota: "Terbatas hanya untuk ${e.capacity} orang"` : "",
    ].filter(Boolean).join("\n"),
  }));
  const aktif = posterAiEnabled();
  const limit = posterAiLimitHarian();
  const sisa = Math.max(0, limit - (terpakai._sum.jumlah ?? 0));
  const desainChat = chat?.desain ? desain.find((d) => d.url === chat.desain) ?? null : null;

  return (
    <>
      <PageHeader title="Poster AI" subtitle={`Ngobrol dengan AI untuk membuat & merevisi poster (${posterAiModel()}). Lampirkan logo, foto, atau contoh desain langsung di pesan.`} />
      <AutoRefresh aktif={pesan.some((r) => r.status === "PROSES")} />
      {!aktif && <div className="mb-4"><Alert tone="amber">Fitur belum aktif: isi <code>OPENAI_API_KEY</code> di file <code>.env</code> server lalu restart aplikasi.</Alert></div>}
      <ChatPoster
        chats={chats.map((c) => ({ id: c.id, judul: c.judul, waktu: fmtDateTime(c.updatedAt), jumlah: c._count.posters, adminName: c.adminName }))}
        chat={chat ? { id: chat.id, judul: chat.judul, desain: desainChat ? { file: desainChat.file, src: desainChat.src } : null } : null}
        pesan={pesan}
        ukuran={Object.entries(UKURAN)}
        kualitas={Object.entries(KUALITAS)}
        events={eventOpsi}
        desain={desain.map((d) => ({ file: d.file, src: d.src }))}
        sisa={sisa}
        limit={limit}
        bisa={aktif && can(admin, "affiliate", "create")}
        targets={{ products, events: events.map((e) => ({ id: e.id, name: e.name })) }}
        izin={{ hapus: can(admin, "affiliate", "delete"), amunisi: can(admin, "affiliate", "create"), event: can(admin, "event", "update") }}
      />
    </>
  );
}
