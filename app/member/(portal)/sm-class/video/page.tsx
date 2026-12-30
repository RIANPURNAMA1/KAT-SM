import { redirect } from "next/navigation";

/** Video sambutan sekarang diputar langsung di beranda SM-Class. */
export default function WelcomeVideosPage() {
  redirect("/member/sm-class");
}
