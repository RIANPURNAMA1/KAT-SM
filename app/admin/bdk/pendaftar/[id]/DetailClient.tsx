"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { STATUS_PESERTA, infoStatusPeserta, type StatusInfo, type StatusPesertaKey } from "@/lib/bdk-ui/status-peserta";
import { PilihStatusPeserta, useStatusKustom } from "@/components/bdk/StatusPesertaManual";
import { followUpInfo } from "@/lib/bdk-ui/follow-up";
import ResetPassword from "@/components/bdk/ResetPassword";
import TautkanMember from "@/components/bdk/TautkanMember";
import AksesPeserta from "@/components/bdk/AksesPeserta";
import { formatJadwal, STATUS_LABEL } from "@/lib/bdk-ui/jadwal-format";
import { formatPosisi } from "@/lib/bdk-ui/posisi";
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Hash,
  Lightbulb,
  Loader2,
  Mail,
  MapPin,
  Megaphone,
  MessageCircle,
  Phone,
  Target,
  Trash2,
  User,
  type LucideIcon,
} from "lucide-react";

type Pendaftar = {
  id: number;
  katsmRef?: string | null;
  nama: string;
  whatsapp: string;
  email: string;
  provinsi: string;
  kabupaten: string;
  kecamatan: string;
  desa: string;
  alamat: string;
  status: string;
  ide: string;
  cerita: string;
  pendapatan: string;
  tujuan: string[];
  sumber: string;
  wilayah?: string;
  jenisKelamin?: string;
  pendidikan?: string;
  visaStatus?: string;
  visaBerlakuSampai?: string | null;
  pasporStatus?: string;
  pasporBerlakuSampai?: string | null;
  eventStatus?: string;
  statusPeserta?: StatusPesertaKey;
  statusManual?: string | null;
  statusInfo?: StatusInfo;
  followUpStatus?: string;
  followUpCatatan?: string | null;
  followUpAt?: string | null;
  createdAt?: string;
  created_at?: string;
  updatedAt?: string;
  updated_at?: string;
  konsultasiAt?: string | null;
  posisiKonsultasi?: string | null;
  aksesAktifAt?: string | null;
  aksesVia?: string | null;
  aksesCatatan?: string | null;
  ijazahS1?: boolean;
  jadwal?: {
    id: number;
    tanggal: string;
    jam: string;
    status: string;
    catatan: string | null;
    kehadiran?: string;
    alasanTidakHadir?: string | null;
  } | null;
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

// Wilayah dari formulir, beserta grup WhatsApp yang diberikan ke pendaftar.
const WILAYAH_INFO: Record<string, { label: string; grup: string }> = {
  jabodetabek: { label: "Jabodetabek", grup: "Korea Bisnis Klub" },
  luar_jabodetabek: {
    label: "Luar Jabodetabek",
    grup: "Korea Bisnis Klub",
  },
  luar_negeri: { label: "Luar Negeri", grup: "Korea Bisnis Klub" },
};

function getInitials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase() || "?"
  );
}

// Ubah 08xxx menjadi 628xxx supaya link wa.me valid
function toWaNumber(raw: string) {
  const digits = raw.replace(/[^0-9]/g, "");
  return digits.startsWith("0") ? "62" + digits.slice(1) : digits;
}

function formatWaktu(value?: string | null) {
  if (!value) return "";
  const d = new Date(value);
  return isNaN(d.getTime())
    ? ""
    : d.toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
}

/* ------------------------------------------------------------------ */
/* UI Components                                                       */
/* ------------------------------------------------------------------ */

function SectionCard({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-md border border-white/80 bg-white/85 shadow-card">
      <div className="flex items-center gap-2.5 border-b border-gray-100 bg-gray-50/60 px-5 py-3.5">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-50 text-brand-600">
          <Icon className="h-4 w-4" strokeWidth={2.25} />
        </span>
        <h3 className="text-sm font-bold text-gray-900">{title}</h3>
      </div>
      <div className="px-5 py-1">{children}</div>
    </section>
  );
}

function InfoRow({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-1 gap-1 border-b border-gray-100 py-3.5 last:border-b-0 sm:grid-cols-3 sm:gap-4">
      <dt className="text-xs font-medium uppercase tracking-wide text-gray-500 sm:pt-0.5">
        {label}
      </dt>
      <dd className="text-sm text-gray-900 sm:col-span-2">
        {value || <span className="text-gray-300">—</span>}
      </dd>
    </div>
  );
}

function Badge({
  children,
  tone,
}: {
  children: React.ReactNode;
  tone: "blue" | "green" | "gray";
}) {
  const styles = {
    blue: "bg-blue-50 text-blue-700 ring-blue-600/15",
    green: "bg-green-50 text-green-700 ring-green-600/15",
    gray: "bg-gray-100 text-gray-700 ring-gray-500/15",
  }[tone];
  return (
    <span
      className={`inline-block rounded-full px-3 py-0.5 text-xs font-medium ring-1 ring-inset ${styles}`}
    >
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function PendaftaranDetail({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [data, setData] = useState<Pendaftar | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const statusKustom = useStatusKustom();

  useEffect(() => {
    fetch(`/api/bdk/pendaftaran/${params.id}`)
      .then((r) => {
        if (!r.ok) throw new Error("Data tidak ditemukan");
        return r.json();
      })
      .then((json) => setData(json.data))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [params.id]);

  async function handleDelete() {
    if (!data || !confirm(`Yakin hapus pendaftaran "${data.nama}"?`)) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/bdk/pendaftaran/${params.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Gagal menghapus");
      router.push("/admin/bdk/pendaftar");
    } catch {
      alert("Gagal menghapus data.");
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-brand-600" />
          <p className="mt-3 text-sm text-gray-500">Memuat data pendaftar...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="rounded-md border border-red-200 bg-red-50 px-8 py-6 text-center">
          <AlertCircle className="mx-auto mb-2 h-6 w-6 text-red-500" />
          <p className="text-sm font-medium text-red-700">
            {error || "Data tidak ditemukan."}
          </p>
          <Link
            href="/admin/bdk/pendaftar"
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke daftar
          </Link>
        </div>
      </div>
    );
  }

  const createdAt = new Date(data.createdAt || data.created_at || "").toLocaleDateString(
    "id-ID",
    {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }
  );

  const lokasi = [data.desa, data.kecamatan, data.kabupaten, data.provinsi]
    .filter(Boolean)
    .join(", ");

  const isLuarNegeri = data.provinsi === "Luar Negeri";
  const wilayahInfo = data.wilayah ? WILAYAH_INFO[data.wilayah] : undefined;

  // Data baru (domisili Indonesia) hanya menyimpan kota/daerah di kolom kabupaten.
  const alamatTunggal =
    !isLuarNegeri && !data.provinsi && !data.kecamatan && !data.desa;

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-sm text-gray-500" aria-label="Breadcrumb">
        <Link
          href="/admin/bdk/pendaftar"
          className="inline-flex items-center gap-1.5 transition-colors hover:text-brand-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Data Pendaftar
        </Link>
        <ChevronRight className="h-4 w-4 text-gray-300" />
        <span className="font-medium text-gray-900">{data.nama}</span>
      </nav>

      <AksesPeserta
        key={`${data.id}-${data.aksesAktifAt ?? ""}`}
        id={data.id}
        aksesAktifAt={data.aksesAktifAt}
        aksesVia={data.aksesVia}
        aksesCatatan={data.aksesCatatan}
      />

      <ResetPassword id={data.id} />

      <TautkanMember id={data.id} katsmRef={data.katsmRef ?? null} />

      {/* Profile Header */}
      <div className="overflow-hidden rounded-md border border-white/80 bg-white/85 shadow-card">
        <div className="h-1.5 bg-gradient-to-r from-brand-600 via-sky2-400 to-sky2-500" />
        <div className="flex flex-col gap-5 px-6 py-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-md bg-primary text-lg font-bold text-white shadow-md shadow-[#0052A4]/25">
              {getInitials(data.nama)}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-xl font-bold text-gray-900">{data.nama}</h2>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
                <span className="inline-flex items-center gap-1.5">
                  <Hash className="h-3.5 w-3.5" />
                  ID {data.id}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarClock className="h-3.5 w-3.5" />
                  Terdaftar {createdAt}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`https://wa.me/${toWaNumber(data.whatsapp)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-green-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-green-700"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp
            </a>
            <a
              href={`mailto:${data.email}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
            >
              <Mail className="h-4 w-4" />
              Email
            </a>
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {deleting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              {deleting ? "Menghapus..." : "Hapus"}
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Left column */}
        <div className="space-y-5 lg:col-span-2">
          <SectionCard icon={User} title="Data Diri">
            <dl>
              <InfoRow label="Nama Lengkap" value={data.nama} />
              <InfoRow
                label="Jenis Kelamin"
                value={
                  data.jenisKelamin === "laki_laki"
                    ? "Laki-laki"
                    : data.jenisKelamin === "perempuan"
                      ? "Perempuan"
                      : <span className="text-gray-400">Belum tercatat (pendaftaran lama)</span>
                }
              />
              <InfoRow
                label="Pendidikan Terakhir"
                value={data.pendidikan || <span className="text-gray-400">Belum tercatat (pendaftaran lama)</span>}
              />
              <InfoRow
                label="Visa Korea"
                value={
                  data.visaStatus === "belum" ? "Belum punya"
                    : data.visaStatus === "multiple" || data.visaStatus === "single"
                      ? `${data.visaStatus === "multiple" ? "Multiple entry" : "Single entry"} · berlaku sampai ${data.visaBerlakuSampai ? new Date(data.visaBerlakuSampai).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }) : "-"}`
                      : <span className="text-gray-400">Belum tercatat</span>
                }
              />
              <InfoRow
                label="Paspor"
                value={
                  data.pasporStatus === "belum" ? "Belum punya"
                    : data.pasporStatus === "sudah"
                      ? `Sudah punya · berlaku sampai ${data.pasporBerlakuSampai ? new Date(data.pasporBerlakuSampai).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }) : "-"}`
                      : <span className="text-gray-400">Belum tercatat</span>
                }
              />
              <InfoRow
                label="WhatsApp"
                value={
                  <a
                    href={`https://wa.me/${toWaNumber(data.whatsapp)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-medium text-brand-600 hover:underline"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {data.whatsapp}
                  </a>
                }
              />
              <InfoRow
                label="Email"
                value={
                  <a
                    href={`mailto:${data.email}`}
                    className="inline-flex items-center gap-1.5 font-medium text-brand-600 hover:underline"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    {data.email}
                  </a>
                }
              />
            </dl>
          </SectionCard>

          <SectionCard icon={MapPin} title="Alamat">
            <dl>
              <InfoRow
                label="Wilayah Domisili"
                value={
                  wilayahInfo ? (
                    <Badge tone="blue">{wilayahInfo.label}</Badge>
                  ) : (
                    <span className="text-gray-400">
                      Belum tercatat (pendaftaran lama)
                    </span>
                  )
                }
              />
              <InfoRow
                label="Grup WhatsApp"
                value={
                  wilayahInfo ? (
                    <Badge tone="green">{wilayahInfo.grup}</Badge>
                  ) : null
                }
              />
              {alamatTunggal ? (
                <InfoRow
                  label="Kota/Daerah Domisili"
                  value={data.kabupaten}
                />
              ) : (
                <>
                  <InfoRow
                    label={isLuarNegeri ? "Domisili" : "Provinsi"}
                    value={data.provinsi}
                  />
                  <InfoRow
                    label={isLuarNegeri ? "Negara" : "Kabupaten/Kota"}
                    value={data.kabupaten}
                  />
                  {(isLuarNegeri || data.kecamatan) && (
                    <InfoRow
                      label={isLuarNegeri ? "Provinsi/State" : "Kecamatan"}
                      value={data.kecamatan}
                    />
                  )}
                  {(isLuarNegeri || data.desa) && (
                    <InfoRow
                      label={isLuarNegeri ? "Kota" : "Desa/Kelurahan"}
                      value={data.desa}
                    />
                  )}
                </>
              )}
              {data.alamat && (
                <InfoRow label="Alamat Lengkap" value={data.alamat} />
              )}
            </dl>
          </SectionCard>

          <SectionCard icon={Lightbulb} title="Cerita Bisnis">
            <div className="py-4">
              {data.cerita ? (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-700">
                  {data.cerita}
                </p>
              ) : (
                <p className="text-sm text-gray-300">Belum ada cerita bisnis.</p>
              )}
            </div>
          </SectionCard>
        </div>

        {/* Right column */}
        <div className="space-y-5">
          <SectionCard icon={Briefcase} title="Profil & Kesiapan">
            <dl>
              <InfoRow
                label="Pekerjaan"
                value={data.status ? <Badge tone="blue">{data.status}</Badge> : null}
              />
              <InfoRow
                label="Kesiapan Bisnis"
                value={data.ide ? <Badge tone="green">{data.ide}</Badge> : null}
              />
              <InfoRow
                label="Personal Income"
                value={data.pendapatan ? <Badge tone="gray">{data.pendapatan}</Badge> : null}
              />
              <InfoRow label="Lokasi" value={lokasi} />
            </dl>
          </SectionCard>

          <SectionCard icon={Target} title="Tujuan Program">
            <div className="py-4">
              {data.tujuan && data.tujuan.length > 0 ? (
                <ul className="space-y-2.5">
                  {data.tujuan.map((t, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm text-gray-700">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-gray-300">—</p>
              )}
            </div>
          </SectionCard>

          <SectionCard icon={CalendarClock} title="Konsultasi Lanjutan">
            <dl>
              <InfoRow
                label="Waktu Submit"
                value={
                  data.posisiKonsultasi
                    ? formatWaktu(data.konsultasiAt) || "-"
                    : "Belum submit"
                }
              />
              <InfoRow
                label="Posisi"
                value={
                  data.posisiKonsultasi ? (
                    <Badge tone="blue">{formatPosisi(data.posisiKonsultasi)}</Badge>
                  ) : null
                }
              />
              {data.posisiKonsultasi === "D" && (
                <InfoRow
                  label="Ijazah S1"
                  value={
                    <Badge tone={data.ijazahS1 ? "green" : "gray"}>
                      {data.ijazahS1 ? "Ya" : "Tidak"}
                    </Badge>
                  }
                />
              )}
              <InfoRow
                label="Jadwal"
                value={
                  data.jadwal
                    ? formatJadwal(data.jadwal.tanggal, data.jadwal.jam)
                    : "Belum pilih jadwal"
                }
              />
              <InfoRow
                label="Status Jadwal"
                value={
                  data.jadwal ? (
                    <Badge tone={data.jadwal.status === "dikonfirmasi" ? "green" : "gray"}>
                      {STATUS_LABEL[data.jadwal.status]?.label ?? data.jadwal.status}
                    </Badge>
                  ) : null
                }
              />
              {data.jadwal?.catatan && (
                <InfoRow label="Catatan" value={data.jadwal.catatan} />
              )}
              {data.jadwal && (
                <InfoRow
                  label="Absensi BP"
                  value={
                    data.jadwal.kehadiran === "hadir" ? (
                      <Badge tone="green">Hadir BP</Badge>
                    ) : data.jadwal.kehadiran === "tidak_hadir" ? (
                      <span className="inline-flex rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-600/15">
                        Tidak Hadir BP
                      </span>
                    ) : (
                      <Badge tone="gray">Belum diabsen</Badge>
                    )
                  }
                />
              )}
              {data.jadwal?.kehadiran === "tidak_hadir" && (
                <InfoRow label="Keterangan tidak hadir" value={data.jadwal.alasanTidakHadir || "-"} />
              )}
            </dl>
          </SectionCard>

          <SectionCard icon={CalendarCheck} title="Status Peserta">
            <div className="py-4">
              <PilihStatusPeserta
                id={data.id}
                besar
                info={data.statusInfo ?? infoStatusPeserta(data.statusPeserta ?? "leads", null, [])}
                onUbah={(manual) =>
                  setData((d) => d && { ...d, statusManual: manual, statusInfo: infoStatusPeserta(d.statusPeserta ?? "leads", manual, statusKustom) })
                }
              />
              <p className="mt-2 text-xs text-slate-500">
                {data.statusInfo?.manual
                  ? `Diatur manual oleh admin. Status otomatis: ${STATUS_PESERTA[data.statusPeserta ?? "leads"].label} — pilih "Otomatis" untuk kembali mengikuti sistem.`
                  : "Otomatis: Leads → Join Program (udah bayar) → Waiting List BP / Jadwal BP → Hadir / Tidak Hadir BP. Klik status untuk mengatur manual."}
              </p>
              {data.aksesAktifAt && (
                <div className="mt-4 border-t border-slate-100 pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-500">Status follow up</span>
                    <Link href="/admin/bdk/follow-up" className="text-xs font-semibold text-brand-600 hover:underline">
                      Kelola follow up →
                    </Link>
                  </div>
                  <span
                    className={`mt-1.5 inline-block rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${
                      followUpInfo(data.followUpStatus).tone
                    }`}
                  >
                    {followUpInfo(data.followUpStatus).label}
                  </span>
                  {data.followUpCatatan && (
                    <p className="mt-1.5 text-xs text-slate-600">“{data.followUpCatatan}”</p>
                  )}
                  {data.followUpAt && (
                    <p className="mt-1 text-[11px] text-slate-400">
                      Diperbarui {new Date(data.followUpAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}
                    </p>
                  )}
                </div>
              )}
            </div>
          </SectionCard>

          <SectionCard icon={Megaphone} title="Sumber Informasi">
            <div className="py-4">
              {data.sumber ? (
                <Badge tone="gray">{data.sumber}</Badge>
              ) : (
                <p className="text-sm text-gray-300">—</p>
              )}
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}