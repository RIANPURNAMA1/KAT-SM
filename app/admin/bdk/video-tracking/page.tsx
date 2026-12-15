import { requirePage } from "@/lib/auth";
import VideoTrackingClient from "./VideoTrackingClient";

export const metadata = { title: "Video Tracking · Bisnis di Korea" };
export const dynamic = "force-dynamic";

/** Salinan halaman Video Tracking admin BDK; data & aksi lewat API BDK (proxy /api/bdk). */
export default async function Page() {
  await requirePage("lead");
  return <VideoTrackingClient />;
}
