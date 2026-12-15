import { redirect } from "next/navigation";

/** Halaman lama "Video & Tracking" digantikan salinan "Tracking Video" admin BDK. */
export default function BdkVideo() {
  redirect("/admin/bdk/video-tracking");
}
