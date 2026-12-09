import { requirePage } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { EventForm } from "../EventForm";

export const metadata = { title: "Buat Event" };

export default async function NewEventPage() {
  await requirePage("event", "create");
  return (
    <>
      <PageHeader title="Buat Event" back={{ href: "/admin/events", label: "Daftar event" }} />
      <EventForm />
    </>
  );
}
