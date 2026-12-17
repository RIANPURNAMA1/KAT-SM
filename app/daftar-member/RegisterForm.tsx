"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, CheckCircle2, ChevronDown, Eye, EyeOff, KeyRound, Loader2, MapPin, PhoneCall, UserRound, type LucideIcon } from "lucide-react";
import { checkEmailTaken, registerAffiliate, type RegisterState } from "./actions";
import { Input, Select, Textarea } from "@/components/ui";
import { cn } from "@/lib/utils";
import { useLocale, useTranslations } from "next-intl";
import { intlLocale } from "@/i18n/config";

const bad = "!border-rose-500 !ring-4 !ring-rose-100";
const fld = "!h-11 !rounded-xl";

/** Bagian form bertajuk: ikon + judul + garis tipis. */
function Section({ icon: Icon, title, desc, children }: { icon: LucideIcon; title: string; desc?: string; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary to-brand-400 text-white shadow-[0_8px_16px_-8px_rgba(2,91,149,.8)]"><Icon className="h-[18px] w-[18px]" strokeWidth={2} /></span>
        <div className="min-w-0 leading-tight">
          <h2 className="text-[15px] font-bold tracking-tight text-ink">{title}</h2>
          {desc && <p className="mt-0.5 text-[11.5px] text-slate-500">{desc}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

/** Input password dengan tombol lihat/sembunyikan. */
function PasswordInput({ name, invalid }: { name: string; invalid?: boolean }) {
  const [show, setShow] = useState(false);
  const t = useTranslations("auth.register");
  return (
    <div className="relative">
      <Input name={name} type={show ? "text" : "password"} autoComplete="new-password" aria-invalid={invalid ? true : undefined} className={cn(fld, "pr-11", invalid && bad)} />
      <button type="button" onClick={() => setShow((x) => !x)} aria-label={show ? t("hidePassword") : t("showPassword")} className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600">
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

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

/** Nama bulan sesuai bahasa (id-ID: Januari…Desember). */
const namaBulan = (locale: string) => Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(2024, i, 15)).toLocaleDateString(intlLocale(locale), { month: "long", timeZone: "UTC" }));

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
  const t = useTranslations("auth.register.birth");
  const BULAN = namaBulan(useLocale());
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
        <PickBox label={t("day")} value={day} onChange={setD} placeholder={t("dayShort")} invalid={invalid}>
          {Array.from({ length: maxDay }, (_, i) => i + 1).map((n) => <option key={n} value={String(n)}>{n}</option>)}
        </PickBox>
        <PickBox label={t("month")} value={m} onChange={setM} placeholder={t("month")} invalid={invalid}>
          {BULAN.map((b, i) => <option key={b} value={String(i + 1)}>{b}</option>)}
        </PickBox>
        <PickBox label={t("year")} value={y} onChange={setY} placeholder={t("year")} invalid={invalid}>
          {years.map((n) => <option key={n} value={String(n)}>{n}</option>)}
        </PickBox>
      </div>
      {value && (
        <p className={cn("mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-medium", future ? "bg-rose-50 text-rose-600" : "bg-primary-50 text-primary")}>
          <CalendarDays className="h-3.5 w-3.5" />
          {future ? t("future") : `${Number(day)} ${BULAN[Number(m) - 1]} ${y} · ${t("age", { age: age ?? 0 })}`}
        </p>
      )}
      <input type="hidden" name="birthDate" value={future ? "" : value} />
    </>
  );
}

export function RegisterForm({ terms }: { terms: string }) {
  const router = useRouter();
  const t = useTranslations("auth.register");
  const [state, setState] = useState<RegisterState>(null);
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);
  // Cek email langsung: "checking" | "taken" | "ok" | ""
  const [emailState, setEmailState] = useState<"" | "checking" | "taken" | "ok">("");
  function checkEmail(v: string) {
    const e = v.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) { setEmailState(""); return; }
    setEmailState("checking");
    checkEmailTaken(e).then((r) => setEmailState(r.taken ? "taken" : "ok")).catch(() => setEmailState(""));
  }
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
  const errors: Record<string, string> = { ...(state?.errors ?? {}), ...(emailState === "taken" ? { email: t("emailTaken") } : {}) };
  const inv = (k: string) => (errors[k] ? true : undefined);

  // Submit manual (tanpa reset form) supaya isian yang benar tidak hilang saat ada kesalahan.
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (emailState === "taken") { document.querySelector<HTMLElement>('[data-field="email"] input')?.focus(); return; }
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
    const tm = setTimeout(() => { router.replace("/member"); router.refresh(); }, 3500);
    return () => clearTimeout(tm);
  }, [done, router]);

  return (
    <>
      <form onSubmit={onSubmit} noValidate className="space-y-7">
        {state?.error && <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{state.error}</div>}
        {state?.errors && <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{t("checkFields")}</div>}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />

        <Section icon={UserRound} title={t("personal.title")} desc={t("personal.desc")}>
          <F label={t("name")} name="name" required error={errors.name}><Input name="name" autoComplete="name" aria-invalid={inv("name")} className={cn(fld, errors.name && bad)} /></F>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <F label={t("email")} name="email" required error={errors.email}>
              <div className="relative">
                <Input
                  name="email" type="email" autoComplete="email" aria-invalid={inv("email")} placeholder={t("emailPlaceholder")}
                  onBlur={(e) => checkEmail(e.target.value)}
                  onChange={() => { setEmailState(""); if (state?.errors?.email) setState({ ...state, errors: { ...state.errors, email: "" } }); }}
                  className={cn(fld, "pr-10", errors.email && bad, emailState === "ok" && !errors.email && "!border-emerald-400")}
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2">
                  {emailState === "checking" && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
                  {emailState === "ok" && !errors.email && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                </span>
              </div>
            </F>
            <F label={t("whatsapp")} name="whatsapp" required error={errors.whatsapp} hint={overseas ? t("whatsappOverseasHint") : undefined}><Input name="whatsapp" inputMode="tel" placeholder={overseas ? "+82 10 xxxx xxxx" : "08xxxxxxxxxx"} aria-invalid={inv("whatsapp")} className={cn(fld, errors.whatsapp && bad)} /></F>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <F label={t("gender")} name="gender" required error={errors.gender}>
              <Select name="gender" defaultValue="" aria-invalid={inv("gender")} className={cn(fld, errors.gender && bad)}>
                <option value="" disabled>{t("genderPick")}</option>
                <option value="L">{t("male")}</option>
                <option value="P">{t("female")}</option>
              </Select>
            </F>
            <F label={t("birthDate")} name="birthDate" required error={errors.birthDate}><BirthDatePicker invalid={Boolean(errors.birthDate)} /></F>
          </div>
        </Section>

        <Section icon={MapPin} title={t("domicile.title")} desc={t("domicile.desc")}>
          <label className={cn("flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition", overseas ? "border-primary bg-primary-50/60" : "border-slate-200 bg-white hover:border-slate-300")}>
            <input type="checkbox" name="overseas" checked={overseas} onChange={(e) => setOverseas(e.target.checked)} className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-[var(--tw-primary,#025B95)]" />
            <span className="min-w-0 leading-snug">
              <span className="block text-sm font-semibold text-ink">{t("overseas")}</span>
              <span className="mt-0.5 block text-xs text-ink-500">{overseas ? t("whatsappOverseasHint") : t("overseasOffHint")}</span>
            </span>
          </label>
          {!overseas ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <F label={t("province")} name="province" required error={errors.province}>
                <Select value={provCode} onChange={(e) => setProvCode(e.target.value)} disabled={loadProv} aria-invalid={inv("province")} className={cn(fld, errors.province && bad)}>
                  <option value="" disabled>{loadProv ? t("provinceLoading") : t("provincePick")}</option>
                  {provList.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
                </Select>
                <input type="hidden" name="province" value={provName} />
              </F>
              <F label={t("city")} name="city" required error={errors.city}>
                <Select value={cityName} onChange={(e) => setCityName(e.target.value)} disabled={!provCode || loadCity} aria-invalid={inv("city")} className={cn(fld, errors.city && bad)}>
                  <option value="" disabled>{!provCode ? t("cityPickProvinceFirst") : loadCity ? t("cityLoading") : t("cityPick")}</option>
                  {cityList.map((c) => <option key={c.code} value={c.name}>{c.name}</option>)}
                </Select>
                <input type="hidden" name="city" value={cityName} />
              </F>
            </div>
          ) : (
            <>
              <F label={t("country")} name="country" required error={errors.country}><Input name="country" placeholder={t("countryPlaceholder")} aria-invalid={inv("country")} className={cn(fld, errors.country && bad)} /></F>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <F label={t("state")} name="province" required error={errors.province}><Input name="province" placeholder={t("statePlaceholder")} aria-invalid={inv("province")} className={cn(fld, errors.province && bad)} /></F>
                <F label={t("cityOverseas")} name="city" required error={errors.city}><Input name="city" placeholder={t("cityOverseasPlaceholder")} aria-invalid={inv("city")} className={cn(fld, errors.city && bad)} /></F>
              </div>
              <F label={t("addressId")} name="address" required error={errors.address}><Textarea name="address" aria-invalid={inv("address")} className={cn("min-h-[80px] !rounded-xl", errors.address && bad)} /></F>
            </>
          )}
        </Section>

        <Section icon={PhoneCall} title={t("emergency.title")} desc={t("emergency.desc")}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[10rem_1fr]">
            <F label={t("relation")} name="emergencyRelation" required error={errors.emergencyRelation}>
              <Select name="emergencyRelation" defaultValue="" aria-invalid={inv("emergencyRelation")} className={cn(fld, errors.emergencyRelation && bad)}>
                <option value="" disabled>{t("relationPick")}</option>
                <option value="Suami">{t("relations.Suami")}</option>
                <option value="Istri">{t("relations.Istri")}</option>
                <option value="Kerabat">{t("relations.Kerabat")}</option>
              </Select>
            </F>
            <F label={t("emergencyPhone")} name="emergencyPhone" required hint={t("emergencyPhoneHint")} error={errors.emergencyPhone}><Input name="emergencyPhone" inputMode="tel" placeholder="08xxxxxxxxxx" aria-invalid={inv("emergencyPhone")} className={cn(fld, errors.emergencyPhone && bad)} /></F>
          </div>
          <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 sm:p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">{t("optional")}</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <F label={t("enagicId")} name="enagicId"><Input name="enagicId" placeholder={t("unknownPlaceholder")} className={fld} /></F>
              <F label={t("sponsor")} name="sponsor"><Input name="sponsor" placeholder={t("unknownPlaceholder")} className={fld} /></F>
            </div>
          </div>
        </Section>

        <Section icon={KeyRound} title={t("security.title")} desc={t("security.desc")}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <F label={t("password")} name="password" required hint={t("passwordHint")} error={errors.password}><PasswordInput name="password" invalid={Boolean(errors.password)} /></F>
            <F label={t("password2")} name="password2" required error={errors.password2}><PasswordInput name="password2" invalid={Boolean(errors.password2)} /></F>
          </div>
        </Section>

        <div className="max-h-32 overflow-y-auto whitespace-pre-line rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600">{terms}</div>
        <div data-field="agree">
          <label className={cn("flex items-start gap-2 text-sm", errors.agree ? "text-rose-600" : "text-slate-700")}>
            <input type="checkbox" name="agree" aria-invalid={inv("agree")} className={cn("mt-0.5 h-4 w-4 rounded border-slate-300", errors.agree && "border-rose-500 outline outline-2 outline-rose-300")} />
            {t("agree")}
          </label>
          {errors.agree && <p role="alert" className="mt-1 text-[11.5px] font-medium text-rose-600">{errors.agree}</p>}
        </div>
        <button type="submit" disabled={pending} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-primary via-primary to-brand-400 text-sm font-semibold text-white shadow-[0_14px_26px_-12px_rgba(2,91,149,.9),inset_0_1px_0_rgba(255,255,255,.3)] transition active:scale-[.99] disabled:opacity-60">
          {pending && <Loader2 className="h-4 w-4 animate-spin" />} {pending ? t("submitting") : t("submit")}
        </button>
        <p className="text-center text-sm text-slate-500">
          {t("haveAccount")} <Link href="/login" className="font-medium text-brand-600 hover:underline">{t("login")}</Link>
        </p>
      </form>

      {done && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-900/50 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={t("success.ariaLabel")}>
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-soft">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-50 text-emerald-500"><CheckCircle2 className="h-9 w-9" /></span>
            <h2 className="mt-4 text-xl font-bold tracking-tight text-slate-900">{t("success.title")}</h2>
            <p className="mt-1.5 text-sm text-slate-500">{state?.name ? t("success.textNamed", { name: state.name }) : t("success.text")}</p>
            <button type="button" onClick={() => { router.replace("/member"); router.refresh(); }} className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-full bg-primary text-sm font-semibold text-white hover:bg-primary-700">{t("success.continue")}</button>
            <p className="mt-2 text-[11px] text-slate-400">{t("success.redirecting")}</p>
          </div>
        </div>
      )}
    </>
  );
}
