// Susunan form pendaftaran peserta per event (bisa diubah admin). Dipakai di sisi server & klien.

export type BuiltinKey = "name" | "gender" | "whatsapp" | "email" | "location" | "address" | "motivation";
export type CustomType = "text" | "textarea" | "number" | "date" | "select" | "radio" | "checkbox";

export interface FormField {
  id: string;            // builtin: sama dengan key; custom: "c" + angka
  key: BuiltinKey | "custom";
  type: CustomType | "builtin";
  label: string;
  hint?: string;
  placeholder?: string;
  required: boolean;
  options?: string[];    // select / radio / checkbox
}

export const BUILTIN_META: Record<BuiltinKey, { title: string; locked?: boolean; wide: boolean }> = {
  name: { title: "Nama lengkap", locked: true, wide: true },
  gender: { title: "Jenis kelamin", wide: true },
  whatsapp: { title: "Nomor WhatsApp", locked: true, wide: false },
  email: { title: "Email", wide: false },
  location: { title: "Provinsi & Kabupaten/Kota", wide: true },
  address: { title: "Alamat lengkap", wide: true },
  motivation: { title: "Motivasi mengikuti event", wide: true },
};

export const CUSTOM_TYPE_LABEL: Record<CustomType, string> = {
  text: "Teks singkat", textarea: "Teks panjang", number: "Angka", date: "Tanggal",
  select: "Dropdown", radio: "Pilihan (radio)", checkbox: "Kotak centang (banyak pilihan)",
};

/** Susunan bawaan (sama dengan form lama). */
export const DEFAULT_FIELDS: FormField[] = [
  { id: "name", key: "name", type: "builtin", label: "Nama lengkap", placeholder: "Sesuai identitas", required: true },
  { id: "gender", key: "gender", type: "builtin", label: "Jenis kelamin", required: true },
  { id: "whatsapp", key: "whatsapp", type: "builtin", label: "Nomor WhatsApp", hint: "Invoice & kode tiket dikirim ke sini", placeholder: "08xxxxxxxxxx", required: true },
  { id: "email", key: "email", type: "builtin", label: "Email", hint: "Opsional", placeholder: "nama@email.com", required: false },
  { id: "location", key: "location", type: "builtin", label: "Provinsi & Kabupaten/Kota", required: true },
  { id: "address", key: "address", type: "builtin", label: "Alamat lengkap", hint: "Nama jalan, nomor rumah, RT/RW, desa/kelurahan", placeholder: "Contoh: Jl. Merdeka No. 10, RT 02/RW 05, Kel. Sukajadi", required: true },
  { id: "motivation", key: "motivation", type: "builtin", label: "Motivasi mengikuti event ini", hint: "Ceritakan singkat alasan Anda ingin hadir (opsional).", placeholder: "Contoh: Saya ingin belajar memulai bisnis di Korea...", required: false },
];

const BUILTIN_KEYS = Object.keys(BUILTIN_META) as BuiltinKey[];
const CUSTOM_TYPES = Object.keys(CUSTOM_TYPE_LABEL) as CustomType[];
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");

/** Validasi & rapikan konfigurasi dari input apa pun. Nama & WhatsApp selalu ada dan wajib. */
export function sanitizeFields(input: unknown): FormField[] {
  if (!Array.isArray(input)) return DEFAULT_FIELDS.map((f) => ({ ...f }));
  const out: FormField[] = [];
  const seen = new Set<string>();
  for (const raw of input.slice(0, 40)) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const key = r.key as string;
    const label = clip(r.label, 120);
    if (BUILTIN_KEYS.includes(key as BuiltinKey)) {
      if (seen.has(key)) continue;
      seen.add(key);
      const d = DEFAULT_FIELDS.find((f) => f.key === key)!;
      out.push({ ...d, label: label || d.label, hint: clip(r.hint, 200) || undefined, placeholder: clip(r.placeholder, 120) || undefined, required: BUILTIN_META[key as BuiltinKey].locked ? true : Boolean(r.required) });
    } else if (key === "custom" && CUSTOM_TYPES.includes(r.type as CustomType) && label) {
      const type = r.type as CustomType;
      let id = clip(r.id, 20);
      if (!/^c\d{1,6}$/.test(id) || seen.has(id)) id = `c${Date.now() % 1_000_000}${out.length}`.slice(0, 8);
      seen.add(id);
      const options = type === "select" || type === "radio" || type === "checkbox"
        ? (Array.isArray(r.options) ? r.options : []).map((o) => clip(o, 80)).filter(Boolean).slice(0, 30)
        : undefined;
      if (options && options.length < 2) continue; // pilihan minimal 2
      out.push({ id, key: "custom", type, label, hint: clip(r.hint, 200) || undefined, placeholder: clip(r.placeholder, 120) || undefined, required: Boolean(r.required), options });
    }
  }
  for (const k of ["name", "whatsapp"] as const) if (!seen.has(k)) out.unshift({ ...DEFAULT_FIELDS.find((f) => f.key === k)! });
  return out;
}

/** Ambil konfigurasi tersimpan (Json) → daftar bidang yang siap dipakai. */
export const fieldsOf = (stored: unknown): FormField[] => (stored ? sanitizeFields(stored) : DEFAULT_FIELDS.map((f) => ({ ...f })));

export type IsianPeserta = { label: string; value: string; wide?: boolean };
type SumberIsian = {
  gender?: string | null; whatsapp?: string | null; email?: string | null;
  province?: string | null; regency?: string | null; district?: string | null;
  address?: string | null; motivation?: string | null; extra?: unknown;
};

/**
 * Isian peserta disusun mengikuti form pendaftaran event (label & urutan sesuai setelan admin).
 * Nama tidak ikut (sudah jadi judul). Jawaban custom lama yang bidangnya sudah dihapus tetap ditampilkan di akhir.
 */
export function isianPeserta(formConfig: unknown, s: SumberIsian): IsianPeserta[] {
  const extra = (Array.isArray(s.extra) ? (s.extra as { label?: unknown; value?: unknown }[]) : [])
    .filter((x) => typeof x?.label === "string" && x.label)
    .map((x) => ({ label: String(x.label), value: x.value == null ? "" : String(x.value) }));
  const dipakai = new Set<string>();
  const out: IsianPeserta[] = [];
  const push = (label: string, value: string | null | undefined, wide = false) => out.push({ label, value: value?.trim() || "", wide });
  for (const f of fieldsOf(formConfig)) {
    switch (f.key) {
      case "name": break;
      case "gender": push(f.label, s.gender === "L" ? "Laki-laki" : s.gender === "P" ? "Perempuan" : s.gender); break;
      case "whatsapp": push(f.label, s.whatsapp); break;
      case "email": push(f.label, s.email); break;
      case "location": push(f.label, [s.district, s.regency, s.province].filter(Boolean).join(", "), true); break;
      case "address": push(f.label, s.address, true); break;
      case "motivation": push(f.label, s.motivation, true); break;
      case "custom": {
        const x = extra.find((e) => e.label === f.label);
        if (x) dipakai.add(x.label);
        push(f.label, x?.value, f.type === "textarea" || f.type === "checkbox");
        break;
      }
    }
  }
  for (const x of extra) if (!dipakai.has(x.label)) push(x.label, x.value, x.value.length > 60);
  return out;
}
