import { redirect } from "next/navigation";

// Login admin & affiliate sudah digabung di /login.
export default function AffiliateLoginRedirect() {
  redirect("/login?next=/affiliate");
}
