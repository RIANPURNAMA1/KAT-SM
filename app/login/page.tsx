import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { AuthShell } from "@/components/AuthShell";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Masuk" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const wantsAffiliate = next?.startsWith("/affiliate");
  if (!wantsAffiliate && (await getCurrentAdmin())) redirect("/admin");
  if (await getCurrentAffiliate()) redirect("/affiliate");
  if (await getCurrentAdmin()) redirect("/admin");
  return (
    <AuthShell title="Masuk ke Member Area" subtitle="Silahkan login menggunakan email &amp; password akun anda yang sudah terdaftar">
      <LoginForm next={next ?? ""} />
    </AuthShell>
  );
}
