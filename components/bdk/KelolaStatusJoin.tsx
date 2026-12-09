"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Check, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { WARNA_OPTIONS, toneOf } from "@/lib/bdk-ui/event";
import { refreshStatusJoin } from "@/components/bdk/useStatusJoin";

type Item = { id: number; value: string; label: string; warna: string; sistem: boolean };

function WarnaPicker({ value, onChange }: { value: string; onChange: (w: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {WARNA_OPTIONS.map((w) => (
        <button
          key={w}
          type="button"
          title={w}
          onClick={() => onChange(w)}
          className={`flex h-6 w-6 items-center justify-center rounded-full ${toneOf(w).dot} ${
            value === w ? "ring-2 ring-primary ring-offset-2" : ""
          }`}
        >
          {value === w && <Check className="h-3 w-3 text-white" />}
        </button>
      ))}
    </div>
  );
}

/** Modal CRUD untuk opsi "Status Join Program". */
export default function KelolaStatusJoin({ onClose }: { onClose: () => void }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [baru, setBaru] = useState({ label: "", warna: "sky" });
  const [edit, setEdit] = useState<{ id: number; label: string; warna: string } | null>(null);

  async function muat() {
    const res = await fetch("/api/bdk/admin/status-join", { cache: "no-store" });
    const json = await res.json().catch(() => null);
    if (json?.success) setItems(json.data);
  }
  useEffect(() => {
    void muat();
  }, []);

  async function panggil(url: string, method: string, body?: unknown) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(json?.error ?? "Gagal menyimpan. Coba lagi.");
        return false;
      }
      await Promise.all([muat(), refreshStatusJoin()]);
      return true;
    } catch {
      setError("Koneksi bermasalah. Coba lagi.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function tambah(e: React.FormEvent) {
    e.preventDefault();
    if (!baru.label.trim()) return;
    if (await panggil("/api/bdk/admin/status-join", "POST", baru)) setBaru({ label: "", warna: baru.warna });
  }

  async function simpanEdit() {
    if (!edit) return;
    if (await panggil(`/api/bdk/admin/status-join/${edit.id}`, "PATCH", { label: edit.label, warna: edit.warna }))
      setEdit(null);
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/40 p-4" onMouseDown={onClose}>
      <div
        className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-md bg-white shadow-xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Kelola Status Join Program</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Tambah, ubah, urutkan, atau hapus pilihan status. Status bawaan sistem tidak bisa dihapus.
            </p>
          </div>
          <button onClick={onClose} className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Tutup">
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="overflow-y-auto px-5 py-4">
          {error && (
            <p className="mb-3 rounded-md bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>
          )}

          {items === null ? (
            <div className="flex justify-center py-10 text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : (
            <ul className="space-y-1.5">
              {items.map((it, i) => {
                const t = toneOf(it.warna);
                const editing = edit?.id === it.id;
                return (
                  <li key={it.id} className="rounded-md border border-slate-100 px-3 py-2.5">
                    {editing && edit ? (
                      <div className="space-y-2.5">
                        <input
                          value={edit.label}
                          onChange={(e) => setEdit({ ...edit, label: e.target.value })}
                          maxLength={60}
                          autoFocus
                          className="h-9 w-full rounded-full border border-slate-200 px-3 text-sm outline-none focus:border-brand-500"
                        />
                        <WarnaPicker value={edit.warna} onChange={(w) => setEdit({ ...edit, warna: w })} />
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => setEdit(null)}
                            className="rounded-full px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                          >
                            Batal
                          </button>
                          <button
                            onClick={simpanEdit}
                            disabled={busy || !edit.label.trim()}
                            className="rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                          >
                            Simpan
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${t.dot}`} />
                        <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">
                          {it.label}
                          {it.sistem && (
                            <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                              Sistem
                            </span>
                          )}
                        </span>
                        <button
                          disabled={busy || i === 0}
                          onClick={() => panggil(`/api/bdk/admin/status-join/${it.id}`, "PATCH", { arah: "naik" })}
                          className="rounded p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                          aria-label="Naikkan"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          disabled={busy || i === items.length - 1}
                          onClick={() => panggil(`/api/bdk/admin/status-join/${it.id}`, "PATCH", { arah: "turun" })}
                          className="rounded p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                          aria-label="Turunkan"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => setEdit({ id: it.id, label: it.label, warna: it.warna })}
                          className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          aria-label="Ubah"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {!it.sistem && (
                          <button
                            disabled={busy}
                            onClick={() => {
                              if (confirm(`Hapus status "${it.label}"?`))
                                void panggil(`/api/bdk/admin/status-join/${it.id}`, "DELETE");
                            }}
                            className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            aria-label="Hapus"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <form onSubmit={tambah} className="space-y-3 border-t border-slate-100 bg-slate-50/60 px-5 py-4">
          <p className="text-xs font-semibold text-slate-700">Tambah status baru</p>
          <div className="flex gap-2">
            <input
              value={baru.label}
              onChange={(e) => setBaru({ ...baru, label: e.target.value })}
              maxLength={60}
              placeholder="Contoh: Ikut workshop"
              className="h-10 min-w-0 flex-1 rounded-full border border-slate-200 bg-white px-3 text-sm outline-none focus:border-brand-500"
            />
            <button
              type="submit"
              disabled={busy || !baru.label.trim()}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-white disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Tambah
            </button>
          </div>
          <WarnaPicker value={baru.warna} onChange={(w) => setBaru({ ...baru, warna: w })} />
        </form>
      </div>
    </div>
  );
}
