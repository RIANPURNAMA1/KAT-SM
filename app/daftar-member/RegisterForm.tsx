"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, CheckCircle2, ChevronDown, Loader2 } from "lucide-react";
import { registerAffiliate, type RegisterState } from "./actions";
import { Input, Select, Textarea } from "@/components/ui";
import { cn } from "@/lib/utils";

const bad = "!border-rose-500 !ring-4 !ring-rose-100";

/** Kolom + label + pesan kesalahan merah di bawahnya. */
function F({ label, name, required, hint, error, children, className }: { label: string; name: string; required?: boolean; hint?: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <div className={className} data-field={name}>
      <label className="block">
        <span className={cn("mb-1.5 block text-xs font-semibold", error ? "text-rose-600" : "text-ink-700")}>{label} {required && <span className="text-rose-500">*</span>}</span>
        {children}
      </label>
      {error ? <p role="alert" className="mt-1 text-[11.5px] font-medium text-rose-600">{error}</p> : hint ? <p className="mt-1 text-[11px] text-slate-400">{hint}</p> : null}
    </div>
  );
}

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

/** Dropdown dengan ikon panah sendiri (tampil seragam di semua browser). */
function PickBox({ label, value, onChange, placeholder, invalid, children, className }: { label: string; value: string; onChange: (v: string) => void; placeholder: string; invalid?: boolean; children: ReactNode; className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <select
        aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={invalid ? true : undefined}
        className={cn(
          "h-11 w-full min-w-0 cursor-pointer appearance-none rounded-xl border bg-white pl-3.5 pr-9 text-sm outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15",
          value ? "border-slate-200 font-medium text-ink" : "border-slate-200 text-slate-400",
          invalid && bad,
        )}
      >
        <option value="" disabled>{placeholder}</option>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
    </div>
  );
}

/** Tanggal lahir ramah pengguna: pilih tanggal, bulan, tahun (tahun terbaru di atas), dengan pratinjau tanggal dan usia. Mengirim YYYY-MM-DD lewat input tersembunyi. */
function BirthDatePicker({ invalid }: { invalid?: boolean }) {
  const [d, setD] = useState("");
  const [m, setM] = useState("");
  const [y, setY] = useState("");
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: thisYear - 1920 + 1 }, (_, i) => thisYear - i);
  const maxDay = m && y ? new Date(Number(y), Number(m), 0).getDate() : m ? new Date(2024, Number(m), 0).getDate() : 31;
  // Tanggal yang melebihi hari dalam bulan (mis. 31 Feb) dikosongkan agar tidak salah simpan.
  const day = d && Number(d) > maxDay ? "" : d;
  const value = day && m && y ? `${y}-${m.padStart(2, "0")}-${day.padStart(2, "0")}` : "";
  let age: number | null = null;
  if (value) {
    const now = new Date();
    age = now.getFullYear() - Number(y) - (now.getMonth() + 1 < Number(m) || (now.getMonth() + 1 === Number(m) && now.getDate() < Number(day)) ? 1 : 0);
  }
  const future = age !== null && age < 0;
  return (
    <>
      <div className="grid grid-cols-[4.75rem_minmax(0,1fr)_5.75rem] gap-2">
        <PickBox label="Tanggal" value={day} onChange={setD} placeholder="Tgl" invalid={invalid}>
          {Array.from({ length: maxDay }, (_, i) => i + 1).map((n) => <option key={n} value={String(n)}>{n}</option>)}
        </PickBox>
        <PickBox label="Bulan" value={m} onChange={setM} placeholder="Bulan" invalid={invalid}>
          {BULAN.map((b, i) => <option key={b} value={String(i + 1)}>{b}</option>)}
        </PickBox>
        <PickBox label="Tahun" value={y} onChange={setY} placeholder="Tahun" invalid={invalid}>
          {years.map((n) => <option key={n} value={String(n)}>{n}</option>)}
        </PickBox>
      </div>
      {value && (
        <p className={cn("mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-medium", future ? "bg-rose-50 text-rose-600" : "bg-primary-50 text-primary")}>
          <CalendarDays className="h-3.5 w-3.5" />
          {future ? "Tanggal lahir tidak boleh di masa depan" : `${Number(day)} ${BULAN[Number(m) - 1]} ${y} · ${age} tahun`}
        </p>
      )}
      <input type="hidden" name="birthDate" value={future ? "" : value} />
    </>
  );
}

export function RegisterForm({ terms }: { terms: string }) {
  const router = useRouter();
  const [state, setState] = useState<RegisterState>(null);
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);
  // Wilayah Indonesia (API wilayah.id lewat proxy /api/wilayah): provinsi → kabupaten/kota.
  type Wil = { code: string; name: string };
  const [provList, setProvList] = useState<Wil[]>([]);
  const [cityList, setCityList] = useState<Wil[]>([]);
  const [overseas, setOverseas] = useState(false);
  const [provCode, setProvCode] = useState("");
  const [cityName, setCityName] = useState("");
  const [loadProv, setLoadProv] = useState(true);
  const [loadCity, setLoadCity] = useState(false);
  useEffect(() => {
    fetch("/api/wilayah/provinces.json").then((r) => r.json()).then((j) => setProvList(j.data ?? [])).catch(() => {}).finally(() => setLoadProv(false));
  }, []);
  useEffect(() => {
    setCityName("");
    if (!provCode) { setCityList([]); return; }
    setLoadCity(true);
    fetch(`/api/wilayah/regencies/${provCode}.json`).then((r) => r.json()).then((j) => setCityList(j.data ?? [])).catch(() => {}).finally(() => setLoadCity(false));
  }, [provCode]);
  const provName = provList.find((p) => p.code === provCode)?.name ?? "";
  const errors = state?.errors ?? {};
  const inv = (k: string) => (errors[k] ? true : undefined);

  // Submit manual (tanpa reset form) supaya isian yang benar tidak hilang saat ada kesalahan.
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    start(async () => {
      const r = await registerAffiliate(null, fd);
      setState(r);
      if (r?.ok) setDone(true);
      else if (r?.errors) {
        const first = Object.keys(r.errors)[0];
        requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-field="${first}"] input, [data-field="${first}"] select, [data-field="${first}"] textarea`)?.focus());
      }
    });
  }

  // Setelah popup berhasil: sudah login otomatis, arahkan ke halaman menunggu verifikasi.
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => { router.replace("/affiliate"); router.refresh(); }, 3500);
    return () => clearTimeout(t);
  }, [done, router]);

  return (
    <>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {state?.error && <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{state.error}</div>}
        {state?.errors && <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">Periksa kolom yang ditandai merah, lalu kirim lagi. Isian lain tetap tersimpan.</div>}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />

        <F label="Nama" name="name" required error={errors.name}><Input name="name" autoComplete="name" aria-invalid={inv("name")} className={cn(errors.name && bad)} /></F>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <F label="Email aktif" name="email" required error={errors.email}><Input name="email" type="email" autoComplete="email" aria-invalid={inv("email")} className={cn(errors.email && bad)} /></F>
          <F label="No. WA" name="whatsapp" required error={errors.whatsapp} hint={overseas ? "Isi nomor WhatsApp dengan kode negara tempat Anda tinggal sekarang." : undefined}><Input name="whatsapp" inputMode="tel" placeholder={overseas ? "+82 10 xxxx xxxx" : "08xxxxxxxxxx"} aria-invalid={inv("whatsapp")} className={cn(errors.whatsapp && bad)} /></F>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <F label="Jenis kelamin" name="gender" required error={errors.gender}>
            <Select name="gender" defaultValue="" aria-invalid={inv("gender")} className={cn(errors.gender && bad)}>
              <option value="" disabled>Pilih jenis kelamin</option>
              <option value="L">Laki-laki</option>
              <option value="P">Perempuan</option>
            </Select>
          </F>
          <F label="Tanggal lahir" name="birthDate" required error={errors.birthDate}><BirthDatePicker invalid={Boolean(errors.birthDate)} /></F>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <F label="Password" name="password" required hint="Minimal 8 karakter. Dipakai untuk login ke Member Area." error={errors.password}><Input name="password" type="password" autoComplete="new-password" aria-invalid={inv("password")} className={cn(errors.password && bad)} /></F>
          <F label="Konfirmasi password" name="password2" required error={errors.password2}><Input name="password2" type="password" autoComplete="new-password" aria-invalid={inv("password2")} className={cn(errors.password2 && bad)} /></F>
        </div>
        {/* Domisili: Indonesia (pilih wilayah) atau luar negeri (isi manual + alamat di Indonesia) */}
        <label className={cn("flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition", overseas ? "border-primary bg-primary-50/60" : "border-slate-200 bg-white hover:border-slate-300")}>
          <input type="checkbox" name="overseas" checked={overseas} onChange={(e) => setOverseas(e.target.checked)} className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-[var(--tw-primary,#025B95)]" />
          <span className="min-w-0 leading-snug">
            <span className="block text-sm font-semibold text-ink">Saya berdomisili di luar negeri</span>
            <span className="mt-0.5 block text-xs text-ink-500">{overseas ? "Isi nomor WhatsApp dengan kode negara tempat Anda tinggal sekarang." : "Jika Anda tinggal di Indonesia, biarkan kotak ini tidak dicentang."}</span>
          </span>
        </label>
        {!overseas ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <F label="Provinsi" name="province" required error={errors.province}>
              <Select value={provCode} onChange={(e) => setProvCode(e.target.value)} disabled={loadProv} aria-invalid={inv("province")} className={cn(errors.province && bad)}>
                <option value="" disabled>{loadProv ? "Memuat provinsi..." : "Pilih provinsi"}</option>
                {provList.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
              </Select>
              <input type="hidden" name="province" value={provName} />
            </F>
            <F label="Kabupaten / Kota" name="city" required error={errors.city}>
              <Select value={cityName} onChange={(e) => setCityName(e.target.value)} disabled={!provCode || loadCity} aria-invalid={inv("city")} className={cn(errors.city && bad)}>
                <option value="" disabled>{!provCode ? "Pilih provinsi dulu" : loadCity ? "Memuat..." : "Pilih kabupaten / kota"}</option>
                {cityList.map((c) => <option key={c.code} value={c.name}>{c.name}</option>)}
              </Select>
              <input type="hidden" name="city" value={cityName} />
            </F>
          </div>
        ) : (
          <>
            <F label="Negara" name="country" required error={errors.country}><Input name="country" placeholder="Contoh: Korea Selatan" aria-invalid={inv("country")} className={cn(errors.country && bad)} /></F>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <F label="Provinsi/State" name="province" required error={errors.province}><Input name="province" placeholder="Contoh: Seoul" aria-invalid={inv("province")} className={cn(errors.province && bad)} /></F>
              <F label="Kota" name="city" required error={errors.city}><Input name="city" placeholder="Contoh: Seoul" aria-invalid={inv("city")} className={cn(errors.city && bad)} /></F>
            </div>
            <F label="Alamat di Indonesia" name="address" required error={errors.address}><Textarea name="address" aria-invalid={inv("address")} className={cn("min-h-[80px]", errors.address && bad)} /></F>
          </>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[10rem_1fr]">
          <F label="Kontak emergency" name="emergencyRelation" required error={errors.emergencyRelation}>
            <Select name="emergencyRelation" defaultValue="" aria-invalid={inv("emergencyRelation")} className={cn(errors.emergencyRelation && bad)}>
              <option value="" disabled>Hubungan</option>
              <option value="Suami">Suami</option>
              <option value="Istri">Istri</option>
              <option value="Kerabat">Kerabat</option>
            </Select>
          </F>
          <F label="Nomor kontak emergency" name="emergencyPhone" required hint="Nomor suami/istri/kerabat yang bisa dihubungi." error={errors.emergencyPhone}><Input name="emergencyPhone" inputMode="tel" placeholder="08xxxxxxxxxx" aria-invalid={inv("emergencyPhone")} className={cn(errors.emergencyPhone && bad)} /></F>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 sm:p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Tidak wajib diisi</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <F label="No. ID Enagic" name="enagicId"><Input name="enagicId" placeholder="Kosongkan jika belum tahu" /></F>
            <F label="Sponsor langsung" name="sponsor"><Input name="sponsor" placeholder="Kosongkan jika belum tahu" /></F>
          </div>
        </div>
        <div className="max-h-32 overflow-y-auto whitespace-pre-line rounded-md border border-slate-100 bg-slate-50 p-3 text-xs text-slate-600">{terms}</div>
        <div data-field="agree">
          <label className={cn("flex items-start gap-2 text-sm", errors.agree ? "text-rose-600" : "text-slate-700")}>
            <input type="checkbox" name="agree" aria-invalid={inv("agree")} className={cn("mt-0.5 h-4 w-4 rounded border-slate-300", errors.agree && "border-rose-500 outline outline-2 outline-rose-300")} />
            Saya menyetujui syarat dan ketentuan Member Area.
          </label>
          {errors.agree && <p role="alert" className="mt-1 text-[11.5px] font-medium text-rose-600">{errors.agree}</p>}
        </div>
        <button type="submit" disabled={pending} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-white shadow-soft transition hover:bg-primary-700 disabled:opacity-60">
          {pending && <Loader2 className="h-4 w-4 animate-spin" />} {pending ? "Mengirim..." : "Daftar sebagai Member"}
        </button>
        <p className="text-center text-sm text-slate-500">
          Sudah punya akun? <Link href="/login" className="font-medium text-brand-600 hover:underline">Masuk</Link>
        </p>
      </form>

      {done && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-900/50 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Pendaftaran berhasil">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-soft">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-50 text-emerald-500"><CheckCircle2 className="h-9 w-9" /></span>
            <h2 className="mt-4 text-xl font-bold tracking-tight text-slate-900">Pendaftaran Berhasil!</h2>
            <p className="mt-1.5 text-sm text-slate-500">Terima kasih{state?.name ? `, ${state.name}` : ""}. Akun Anda sudah dibuat dan Anda otomatis masuk. Tim kami akan memverifikasi pendaftaran Anda.</p>
            <button type="button" onClick={() => { router.replace("/affiliate"); router.refresh(); }} className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-full bg-primary text-sm font-semibold text-white hover:bg-primary-700">Lanjut</button>
            <p className="mt-2 text-[11px] text-slate-400">Otomatis dialihkan sebentar lagi…</p>
          </div>
        </div>
      )}
    </>
  );
}
