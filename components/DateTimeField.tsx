"use client";

import { useEffect, useRef, useState } from "react";
import { Input, Select } from "@/components/ui";

const pad = (n: number) => String(n).padStart(2, "0");
const HOURS = Array.from({ length: 24 }, (_, i) => pad(i));
const MINUTES = Array.from({ length: 12 }, (_, i) => pad(i * 5));

// Teks bawaan (admin, Bahasa Indonesia). Portal member mengirim terjemahannya lewat prop `text`.
const TEXT_ID = {
  date: "tanggal", hour: "jam", minute: "menit", hourShort: "Jam", minuteShort: "Mnt", clear: "Kosongkan",
  hint: "Pilih tanggal, jam, dan menit (format 24 jam).",
};

/**
 * Tanggal + jam format 24 jam (WIB). Input datetime-local bawaan browser menampilkan AM/PM
 * mengikuti bahasa perangkat, jadi jam & menit dipilih lewat dropdown sendiri.
 * Nilai yang dikirim tetap "YYYY-MM-DDTHH:mm" sehingga cocok dengan fromLocalInput.
 */
export function DateTimeField({ label, name, defaultValue = "", required, locale = "id", text = TEXT_ID }: {
  label: string; name: string; defaultValue?: string; required?: boolean; locale?: string; text?: typeof TEXT_ID;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [date, setDate] = useState(defaultValue.slice(0, 10));
  const [hour, setHour] = useState(defaultValue.slice(11, 13));
  const [minute, setMinute] = useState(defaultValue.slice(14, 16));
  // form.reset() (ActionForm resetOnSuccess) tidak menyentuh state React, jadi dikembalikan sendiri.
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const onReset = () => { setDate(defaultValue.slice(0, 10)); setHour(defaultValue.slice(11, 13)); setMinute(defaultValue.slice(14, 16)); };
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [defaultValue]);
  // Menit lama di luar kelipatan 5 (mis. 10.07) tetap tersedia agar tidak berubah saat disimpan.
  const minutes = minute && !MINUTES.includes(minute) ? [...MINUTES, minute].sort() : MINUTES;
  // Field opsional: begitu salah satu bagian diisi, sisanya wajib dilengkapi.
  const need = required || Boolean(date || hour || minute);
  const value = date && hour && minute ? `${date}T${hour}:${minute}` : "";
  const day = date ? new Date(`${date}T00:00:00Z`) : null;
  const summary = value && day && !isNaN(day.getTime())
    ? `${day.toLocaleDateString(locale === "en" ? "en-GB" : "id-ID", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" })}, ${locale === "en" ? `${hour}:${minute}` : `pukul ${hour}.${minute}`} WIB`
    : text.hint;

  return (
    <div ref={ref} role="group" aria-label={label} className="min-w-0">
      <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-ink-700">
        <span>{label} {required && <span className="text-rose-500">*</span>}</span>
        {!required && need && (
          <button type="button" onClick={() => { setDate(""); setHour(""); setMinute(""); }} className="font-medium text-slate-500 hover:text-rose-600">
            {text.clear}
          </button>
        )}
      </div>
      <input type="hidden" name={name} value={value} />
      <div className="flex flex-wrap items-center gap-2">
        <Input type="date" aria-label={`${label}: ${text.date}`} value={date} onChange={(e) => setDate(e.target.value)} required={need} className="w-auto min-w-[150px] flex-1" />
        <div className="flex items-center gap-2">
          <Select aria-label={`${label}: ${text.hour}`} value={hour} onChange={(e) => { setHour(e.target.value); if (e.target.value && !minute) setMinute("00"); }} required={need} className="w-[76px] shrink-0 pl-3 pr-1 tabular-nums">
            <option value="">{text.hourShort}</option>
            {HOURS.map((h) => <option key={h} value={h}>{h}</option>)}
          </Select>
          <span aria-hidden className="font-semibold text-slate-400">:</span>
          <Select aria-label={`${label}: ${text.minute}`} value={minute} onChange={(e) => setMinute(e.target.value)} required={need} className="w-[76px] shrink-0 pl-3 pr-1 tabular-nums">
            <option value="">{text.minuteShort}</option>
            {minutes.map((m) => <option key={m} value={m}>{m}</option>)}
          </Select>
        </div>
      </div>
      <span className="mt-1 block text-[11px] text-slate-400">{summary}</span>
    </div>
  );
}
