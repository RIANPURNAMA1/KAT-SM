"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Power, Search, Trash2, UserPlus, X } from "lucide-react";
import { aktifkanSlot, cariPeserta, hapusSlot, simpanSlot, tambahPeserta, type KandidatPeserta, type Res } from "../actions";

const KATEGORI = ["A", "B", "C", "D"];
const inp = "h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus:border-brand-500";

export interface SlotForm { id: number | null; kategori: string; tanggal: string; jam: string; kuota: number }

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-black/60 p-4" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-md rounded-md bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h3 className="text-sm font-bold text-ink">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Tutup" className="grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

/** Dialog tambah / ubah slot. */
export function SlotDialog({ initial, onClose }: { initial: SlotForm; onClose: () => void }) {
  const router = useRouter();
  const [f, setF] = useState(initial);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const submit = () => start(async () => {
    const r = await simpanSlot(f.id, f);
    if (!r.ok) { setError(r.error ?? "Gagal."); return; }
    onClose(); router.refresh();
  });
  return (
    <Modal title={f.id ? "Ubah slot" : "Tambah slot jadwal"} onClose={onClose}>
      <div className="grid grid-cols-2 gap-3">
        <label className="text-xs font-semibold text-ink-700">Kategori
          <select value={f.kategori} onChange={(e) => setF({ ...f, kategori: e.target.value })} className={`${inp} mt-1`}>{KATEGORI.map((k) => <option key={k}>{k}</option>)}</select>
        </label>
        <label className="text-xs font-semibold text-ink-700">Kuota
          <input type="number" min={1} max={50} value={f.kuota} onChange={(e) => setF({ ...f, kuota: Number(e.target.value) })} className={`${inp} mt-1`} />
        </label>
        <label className="text-xs font-semibold text-ink-700">Tanggal
          <input type="date" value={f.tanggal} onChange={(e) => setF({ ...f, tanggal: e.target.value })} className={`${inp} mt-1`} />
        </label>
        <label className="text-xs font-semibold text-ink-700">Jam (WIB)
          <input type="time" value={f.jam} onChange={(e) => setF({ ...f, jam: e.target.value })} className={`${inp} mt-1`} />
        </label>
      </div>
      {error && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="h-9 rounded-full border border-slate-200 px-4 text-sm font-medium text-ink-700 hover:bg-slate-50">Batal</button>
        <button type="button" disabled={pending} onClick={submit} className="h-9 rounded-full bg-primary px-4 text-sm font-semibold text-white disabled:opacity-60">{pending ? "Menyimpan..." : "Simpan"}</button>
      </div>
    </Modal>
  );
}

export function AddSlotButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" /> Tambah slot</button>
      {open && <SlotDialog initial={{ id: null, kategori: "A", tanggal: "", jam: "09:00", kuota: 5 }} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Ubah / aktif-nonaktif / hapus untuk satu slot. */
export function SlotActions({ slot }: { slot: SlotForm & { aktif: boolean; terisi: number } }) {
  const router = useRouter();
  const [edit, setEdit] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<Res>) => start(async () => { setError(""); const r = await fn(); if (!r.ok) setError(r.error ?? "Gagal."); else router.refresh(); });
  const btn = "inline-grid h-9 w-9 place-items-center rounded-full border border-slate-200/80 bg-white text-ink-700 transition hover:border-slate-300 disabled:opacity-50";
  return (
    <>
      <span className="inline-flex items-center gap-1.5">
        <button type="button" disabled={pending} onClick={() => setEdit(true)} title="Ubah" aria-label="Ubah" className={btn}><Pencil className="h-3.5 w-3.5" /></button>
        <button type="button" disabled={pending} onClick={() => run(() => aktifkanSlot(slot.id!, !slot.aktif))} title={slot.aktif ? "Nonaktifkan" : "Aktifkan"} aria-label={slot.aktif ? "Nonaktifkan" : "Aktifkan"} className={btn}><Power className={`h-3.5 w-3.5 ${slot.aktif ? "text-emerald-600" : "text-slate-400"}`} /></button>
        <button type="button" disabled={pending} onClick={() => confirm("Hapus slot ini?") && run(() => hapusSlot(slot.id!))} title="Hapus" aria-label="Hapus" className={btn}><Trash2 className="h-3.5 w-3.5 text-red-500" /></button>
      </span>
      {error && <p className="basis-full rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
      {edit && <SlotDialog initial={{ id: slot.id, kategori: slot.kategori, tanggal: slot.tanggal, jam: slot.jam, kuota: slot.kuota }} onClose={() => setEdit(false)} />}
    </>
  );
}

/** Tambah peserta ke slot: cari, pilih banyak, simpan. */
export function TambahPeserta({ slotId, aktif }: { slotId: number; aktif: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<KandidatPeserta[]>([]);
  const [total, setTotal] = useState(0);
  const [pilih, setPilih] = useState<number[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(async () => {
      const r = await cariPeserta(slotId, q);
      if (!r.ok) setMsg({ ok: false, text: r.error ?? "Gagal memuat." }); else { setRows(r.rows); setTotal(r.total); }
    }, 300);
    return () => clearTimeout(t);
  }, [open, q, slotId]);

  const simpan = () => start(async () => {
    const r = await tambahPeserta(slotId, pilih);
    setMsg({ ok: r.ok, text: r.ok ? r.message ?? "Berhasil." : r.error ?? "Gagal." });
    if (r.ok) { setPilih([]); router.refresh(); }
  });

  if (!open) return (
    <button type="button" onClick={() => setOpen(true)} disabled={!aktif} title={aktif ? undefined : "Aktifkan slot dulu"} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-3.5 text-xs font-semibold text-ink-700 hover:border-slate-300 disabled:opacity-50"><UserPlus className="h-3.5 w-3.5" /> Tambah peserta</button>
  );
  return (
    <div className="mt-3 rounded-md border border-slate-200 bg-white p-3">
      <div className="flex items-center gap-2">
        <div className="flex h-10 flex-1 items-center gap-2 rounded-full border border-slate-200 px-3"><Search className="h-4 w-4 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, email, atau WhatsApp..." className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
        </div>
        <button type="button" onClick={() => { setOpen(false); setMsg(null); }} aria-label="Tutup" className="grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button>
      </div>
      <p className="mt-2 text-[11px] text-ink-500">{total} peserta tanpa jadwal aktif{total > rows.length ? ` (menampilkan ${rows.length} pertama, gunakan pencarian)` : ""}</p>
      <ul className="mt-1 max-h-56 divide-y divide-slate-100 overflow-y-auto">
        {rows.map((p) => (
          <li key={p.id}>
            <label className="flex cursor-pointer items-center gap-3 py-2">
              <input type="checkbox" checked={pilih.includes(p.id)} onChange={(e) => setPilih(e.target.checked ? [...pilih, p.id] : pilih.filter((x) => x !== p.id))} />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-ink">{p.nama}</span><span className="block truncate text-xs text-ink-500">{p.whatsapp} · {p.email}</span></span>
              {p.waiting && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">Waitinglist</span>}
              {p.posisi && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{p.posisi}</span>}
            </label>
          </li>
        ))}
        {rows.length === 0 && <li className="py-4 text-center text-sm text-ink-500">Tidak ada peserta ditemukan.</li>}
      </ul>
      {msg && <p className={`mt-2 rounded-md px-3 py-2 text-xs ${msg.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}
      <div className="mt-3 flex justify-end">
        <button type="button" disabled={pending || pilih.length === 0} onClick={simpan} className="h-9 rounded-full bg-primary px-4 text-xs font-semibold text-white disabled:opacity-50">{pending ? "Menambahkan..." : `Tambahkan ${pilih.length || ""} peserta`}</button>
      </div>
    </div>
  );
}
