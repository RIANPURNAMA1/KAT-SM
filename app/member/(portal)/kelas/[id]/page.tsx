import { redirect } from "next/navigation";

/** Alamat lama kelas; isinya sekarang ada di SM-Class. */
export default async function CoursePage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  redirect(Number.isInteger(id) ? `/member/sm-class/${id}` : "/member/sm-class");
}
