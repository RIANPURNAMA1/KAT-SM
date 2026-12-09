import { bdkConfigured } from "@/lib/bdk";
import { Alert, PageHeader } from "@/components/ui";

/** Pesan bila koneksi BDK belum diatur / gagal. Mengembalikan null jika siap dipakai. */
export function bdkNotReady(title: string, subtitle?: string) {
  if (bdkConfigured()) return null;
  return (
    <>
      <PageHeader title={title} subtitle={subtitle} />
      <Alert>Koneksi ke database BDK belum diatur. Isi <code>BDK_DATABASE_URL</code> di file <code>.env</code> KAT SM (user MySQL read-only), lalu restart aplikasi.</Alert>
    </>
  );
}

export function BdkError({ title }: { title: string }) {
  return (
    <>
      <PageHeader title={title} />
      <Alert tone="red">Gagal membaca database BDK. Periksa <code>BDK_DATABASE_URL</code> dan hak akses user.</Alert>
    </>
  );
}

export const WA = (raw: string) => {
  let n = raw.replace(/\D/g, "");
  if (n.startsWith("0")) n = "62" + n.slice(1);
  return n ? `https://wa.me/${n}` : "";
};
