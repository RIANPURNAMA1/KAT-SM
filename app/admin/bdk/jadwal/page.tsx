import { can, requirePage } from "@/lib/auth";
import { bdkApiConfigured } from "@/lib/bdk-api";
import { bdkSlotPeserta, bdkSlots, bdkWaitinglist } from "@/lib/bdk";
import { Alert, PageHeader } from "@/components/ui";
import { BdkError, bdkNotReady } from "../shared";
import { JadwalBoard } from "./JadwalBoard";

export const metadata = { title: "Jadwal Business Presentation · Bisnis di Korea" };
export const dynamic = "force-dynamic";

const SUB = "Slot jadwal tiap kategori A–D. Jadwal yang dipilih peserta langsung dikonfirmasi, dan bila semua slot penuh peserta masuk waitinglist.";

export default async function BdkJadwal() {
  const admin = await requirePage("lead");
  const canWrite = can(admin, "lead", "update") && bdkApiConfigured();
  const off = bdkNotReady("Jadwal Business Presentation", SUB);
  if (off) return off;
  let d;
  try {
    const [slots, peserta, waiting] = await Promise.all([bdkSlots(), bdkSlotPeserta(), bdkWaitinglist()]);
    d = { slots, peserta, waiting };
  } catch (e) { console.error("[bdk]", e); return <BdkError title="Jadwal Business Presentation" />; }

  return (
    <>
      <PageHeader title="Jadwal Business Presentation" subtitle={SUB} />
      {!canWrite && <div className="mb-4"><Alert>Mode lihat saja: koneksi API BDK belum diatur (BDK_API_URL / BDK_API_TOKEN) atau akun Anda tidak punya hak ubah.</Alert></div>}
      <JadwalBoard slots={d.slots} peserta={d.peserta} waiting={d.waiting} canWrite={canWrite} />
    </>
  );
}
