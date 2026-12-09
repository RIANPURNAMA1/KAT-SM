"use client";

import { ActionForm, Modal, SubmitButton } from "@/components/forms";
import { Field, Input, Select, Textarea, btnClass } from "@/components/ui";
import { BOOKING_RESULT_LABEL } from "@/lib/services/bp";
import { rescheduleBooking, saveBookingResult, saveSchedule } from "./actions";

export interface ScheduleData {
  id: number; title: string; startAtLocal: string; isOnline: boolean; location: string | null;
  meetingUrl: string | null; officer: string; capacity: number;
}

export function ScheduleModal({ s, label }: { s?: ScheduleData; label: string }) {
  return (
    <Modal
      title={s ? "Ubah jadwal" : "Jadwal business presentation baru"}
      trigger={(open) => <button type="button" onClick={open} className={btnClass(s ? "secondary" : "primary", "md")}>{label}</button>}
    >
      {(close) => (
        <ActionForm action={saveSchedule} onSuccess={close} className="space-y-4">
          {s && <input type="hidden" name="id" value={s.id} />}
          <Field label="Judul" required><Input name="title" defaultValue={s?.title} required minLength={3} placeholder="Business Presentation BDK — Batch Januari" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tanggal & jam (WIB)" required><Input type="datetime-local" name="startAt" defaultValue={s?.startAtLocal} required /></Field>
            <Field label="Kuota peserta" required><Input type="number" min={1} name="capacity" defaultValue={s?.capacity ?? 30} required /></Field>
          </div>
          <Field label="Petugas / presenter" required><Input name="officer" defaultValue={s?.officer} required /></Field>
          <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" name="isOnline" defaultChecked={s?.isOnline ?? true} /> Presentasi online</label>
          <Field label="Lokasi / nama platform"><Input name="location" defaultValue={s?.location ?? ""} placeholder="Zoom / Kantor KAT SM Bandung" /></Field>
          <Field label="Link meeting (online)"><Input name="meetingUrl" type="url" defaultValue={s?.meetingUrl ?? ""} placeholder="https://zoom.us/j/..." /></Field>
          <div className="flex justify-end"><SubmitButton>Simpan</SubmitButton></div>
        </ActionForm>
      )}
    </Modal>
  );
}

export function ResultModal({ b }: { b: { id: number; name: string; result: string | null; followUpNote: string | null } }) {
  return (
    <Modal title={`Hasil & follow-up — ${b.name}`} trigger={(open) => <button type="button" onClick={open} className={btnClass("secondary", "sm")}>Hasil</button>}>
      {(close) => (
        <ActionForm action={saveBookingResult} onSuccess={close} className="space-y-4">
          <input type="hidden" name="id" value={b.id} />
          <Field label="Hasil presentasi">
            <Select name="result" defaultValue={b.result ?? ""}>
              <option value="">Belum ada</option>
              {Object.entries(BOOKING_RESULT_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </Field>
          <Field label="Catatan follow-up"><Textarea name="followUpNote" rows={4} defaultValue={b.followUpNote ?? ""} /></Field>
          <div className="flex justify-end"><SubmitButton>Simpan</SubmitButton></div>
        </ActionForm>
      )}
    </Modal>
  );
}

export function RescheduleModal({ b, options }: { b: { id: number; name: string }; options: { id: number; label: string }[] }) {
  return (
    <Modal title={`Jadwalkan ulang — ${b.name}`} trigger={(open) => <button type="button" onClick={open} className={btnClass("ghost", "sm")}>Pindah</button>}>
      {(close) => (
        <ActionForm action={rescheduleBooking} onSuccess={close} className="space-y-4">
          <input type="hidden" name="id" value={b.id} />
          <Field label="Jadwal tujuan">
            <Select name="targetScheduleId" required defaultValue="">
              <option value="">{options.length ? "Pilih jadwal" : "Tidak ada jadwal lain yang tersedia"}</option>
              {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </Select>
          </Field>
          <div className="flex justify-end"><SubmitButton disabled={!options.length}>Pindahkan</SubmitButton></div>
        </ActionForm>
      )}
    </Modal>
  );
}
