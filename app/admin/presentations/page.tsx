import { can, requirePage } from "@/lib/auth";
import { bdkApiConfigured } from "@/lib/bdk-api";
import { bdkSlotPeserta, bdkSlots, bdkWaitinglist } from "@/lib/bdk";
import { Alert, PageHeader } from "@/components/ui";
import { BdkError, bdkNotReady } from "../bdk/shared";
import { JadwalBoard } from "../bdk/jadwal/JadwalBoard";

export const metadata = { title: "Business Presentation" };
export const dynamic = "force-dynamic";

const TITLE = "Business Presentation";
const SUB = "Terintegrasi dengan sistem BDK: slot jadwal tiap kategori A–D, peserta, dan waitinglist. Data sama dengan menu Bisnis di Korea → Jadwal.";

/** Sumber data tunggal: jadwal Business Presentation diambil langsung dari BDK (sama dengan /admin/bdk/jadwal). */
export default async function PresentationsPage() {
  const admin = await requirePage("bp");
  const canWrite = can(admin, "lead", "update") && bdkApiConfigured();
  const off = bdkNotReady(TITLE, SUB);
  if (off) return off;
  let d;
  try {
    const [slots, peserta, waiting] = await Promise.all([bdkSlots(), bdkSlotPeserta(), bdkWaitinglist()]);
    d = { slots, peserta, waiting };
  } catch (e) { console.error("[bdk]", e); return <BdkError title={TITLE} />; }

  return (
    <>
      <PageHeader title={TITLE} subtitle={SUB} />
      {!canWrite && <div className="mb-4"><Alert>Mode lihat saja: koneksi API BDK belum diatur (BDK_API_URL / BDK_API_TOKEN) atau akun Anda tidak punya hak ubah.</Alert></div>}
      <JadwalBoard slots={d.slots} peserta={d.peserta} waiting={d.waiting} canWrite={canWrite} />
    </>
  );
}
