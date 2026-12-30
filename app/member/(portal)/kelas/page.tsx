import { redirect } from "next/navigation";

/** Daftar kelas sekarang ada di halaman SM-Class; alamat lama tetap jalan. */
export default function CoursesPage() {
  redirect("/member/sm-class");
}
