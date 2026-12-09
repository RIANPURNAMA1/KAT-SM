import { ShieldAlert } from "lucide-react";
import { Card, LinkButton } from "@/components/ui";

export default function Forbidden() {
  return (
    <Card className="mx-auto mt-10 max-w-md p-10 text-center">
      <ShieldAlert className="mx-auto h-10 w-10 text-rose-500" />
      <h1 className="mt-3 text-lg font-bold">Akses ditolak</h1>
      <p className="mt-1 text-sm text-slate-500">Role Anda tidak memiliki izin untuk membuka halaman ini. Hubungi Super Admin.</p>
      <LinkButton href="/admin" className="mt-5">Kembali ke Dashboard</LinkButton>
    </Card>
  );
}
