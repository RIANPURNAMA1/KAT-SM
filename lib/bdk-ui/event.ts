// Status Join Program pendaftar (diisi manual, dikelola admin lewat tabel status_join).
// File ini aman dipakai di client maupun server (tanpa Prisma).

export type StatusOption = { value: string; label: string; warna: string; sistem?: boolean };

/** Nilai sistem: dipakai logika statistik, tidak boleh dihapus. */
export const STATUS_BELUM = "";
export const STATUS_JOIN = "join";

/** Bawaan; dipakai untuk seed awal dan sebagai cadangan sebelum data dimuat. */
export const EVENT_OPTIONS: StatusOption[] = [
  { value: "", label: "Belum ikut", warna: "slate", sistem: true },
  { value: "join", label: "Sudah join bisnis", warna: "amber", sistem: true },
  { value: "webinar", label: "Ikut webinar", warna: "sky" },
  { value: "seminar", label: "Ikut seminar", warna: "emerald" },
  { value: "keduanya", label: "Webinar & seminar", warna: "blue" },
];

export type EventStatus = string;

/** Palet warna yang boleh dipilih admin. */
export const WARNA_OPTIONS = ["slate", "amber", "sky", "emerald", "blue", "rose", "violet", "orange"] as const;

export const TONE: Record<string, { pill: string; dot: string; ring: string }> = {
  slate: { pill: "bg-slate-100 text-slate-500 hover:bg-slate-200/70", dot: "bg-slate-400", ring: "bg-slate-100 text-slate-600 ring-slate-200" },
  amber: { pill: "bg-amber-50 text-amber-700 hover:bg-amber-100", dot: "bg-amber-500", ring: "bg-amber-50 text-amber-700 ring-amber-200" },
  sky: { pill: "bg-sky-50 text-sky-700 hover:bg-sky-100", dot: "bg-sky-500", ring: "bg-sky-50 text-sky-700 ring-sky-200" },
  emerald: { pill: "bg-emerald-50 text-emerald-700 hover:bg-emerald-100", dot: "bg-emerald-500", ring: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  blue: { pill: "bg-[#0052A4]/10 text-[#0052A4] hover:bg-[#0052A4]/15", dot: "bg-[#0052A4]", ring: "bg-blue-50 text-blue-700 ring-blue-200" },
  rose: { pill: "bg-rose-50 text-rose-700 hover:bg-rose-100", dot: "bg-rose-500", ring: "bg-rose-50 text-rose-700 ring-rose-200" },
  violet: { pill: "bg-violet-50 text-violet-700 hover:bg-violet-100", dot: "bg-violet-500", ring: "bg-violet-50 text-violet-700 ring-violet-200" },
  orange: { pill: "bg-orange-50 text-orange-700 hover:bg-orange-100", dot: "bg-orange-500", ring: "bg-orange-50 text-orange-700 ring-orange-200" },
};

export const toneOf = (warna?: string) => TONE[warna ?? ""] ?? TONE.slate;

export function eventLabel(
  value: string | null | undefined,
  list: StatusOption[] = EVENT_OPTIONS
) {
  const v = value ?? "";
  return (
    list.find((o) => o.value === v)?.label ??
    EVENT_OPTIONS.find((o) => o.value === v)?.label ??
    (v || "Belum ikut")
  );
}

/** Sudah ikut kegiatan tapi belum join (bukan "" dan bukan "join"). */
export const isEventLain = (v: string | null | undefined) => !!v && v !== STATUS_JOIN;
