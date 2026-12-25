"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Film, Image as ImageIcon, Megaphone, Send, Trash2 } from "lucide-react";
import { Button, Field, Input, Textarea } from "@/components/ui";

/** Satu materi Amunisi Promosi milik event ini, diisi langsung di form event. */
export type PromoDraft = {
  key: string;
  id?: number;
  kind: "POSTER" | "VIDEO";
  title: string;
  url: string; // VIDEO: link; POSTER: path gambar yang sudah tersimpan (kosong = belum ada)
  caption: string;
  description: string;
  isActive: boolean;
};

const fileCls = "text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-brand-600";
let seq = 0;
const newKey = () => `n${Date.now().toString(36)}${(seq++).toString(36)}`;
const JUDUL_UTAMA = "Poster utama event";

/**
 * Daftar materi dikirim sebagai JSON di field "promos"; gambar poster tiap baris
 * dikirim sebagai file "promoImage_<key>". Disimpan bersamaan dengan event.
 */
export function PromoFields({ initial, bankUrl }: { initial: PromoDraft[]; bankUrl: string }) {
  const [rows, setRows] = useState<PromoDraft[]>(initial);
  const [previews, setPreviews] = useState<Record<string, string>>({});

  useEffect(() => () => { Object.values(previews).forEach((u) => URL.revokeObjectURL(u)); }, [previews]);

  const add = (kind: PromoDraft["kind"]) => setRows((r) => [...r, { key: newKey(), kind, title: "", url: "", caption: "", description: "", isActive: true }]);
  const set = (key: string, patch: Partial<PromoDraft>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const remove = (key: string) => setRows((r) => r.filter((x) => x.key !== key));
  const move = (i: number, d: -1 | 1) => setRows((r) => {
    const j = i + d;
    if (j < 0 || j >= r.length) return r;
    const n = [...r];
    [n[i], n[j]] = [n[j], n[i]];
    return n;
  });

  // Isi otomatis dari kolom "Poster": baris mana yang terisi, apakah barisnya baru dibuat, dan baris yang gambarnya dipilih sendiri.
  const wrap = useRef<HTMLDivElement>(null);
  const terbaru = useRef(rows);
  terbaru.current = rows;
  const otomatis = useRef<{ key: string; dibuat: boolean } | null>(null);
  const manual = useRef(new Set<string>());
  const [titipan, setTitipan] = useState<{ key: string; file: File | null } | null>(null);

  useEffect(() => {
    const form = wrap.current?.closest("form");
    if (!form) return;
    const terima = (e: Event) => {
      const file = (e as CustomEvent<File | null>).detail;
      const lama = otomatis.current;
      if (!file) {
        if (!lama) return;
        otomatis.current = null;
        if (lama.dibuat) setRows((r) => r.filter((x) => x.key !== lama.key));
        setTitipan({ key: lama.key, file: null });
        return;
      }
      const posters = terbaru.current.filter((x) => x.kind === "POSTER" && !manual.current.has(x.key));
      // Tidak menimpa materi lain: pakai baris "Poster utama event" atau baris yang belum ada gambarnya.
      const target = posters.find((x) => x.key === lama?.key) ?? posters.find((x) => x.title === JUDUL_UTAMA) ?? posters.find((x) => !x.url);
      const key = target?.key ?? newKey();
      otomatis.current = { key, dibuat: target ? lama?.key === key && lama.dibuat : true };
      if (!target) setRows((r) => [{ key, kind: "POSTER", title: JUDUL_UTAMA, url: "", caption: "", description: "", isActive: true }, ...r]);
      else if (!target.title) setRows((r) => r.map((x) => (x.key === key ? { ...x, title: JUDUL_UTAMA } : x)));
      setTitipan({ key, file });
    };
    form.addEventListener("poster-picked", terima);
    return () => form.removeEventListener("poster-picked", terima);
  }, []);

  // Pasang file ke input setelah barisnya tampil.
  useEffect(() => {
    if (!titipan) return;
    const { key, file } = titipan;
    const input = wrap.current?.querySelector<HTMLInputElement>(`input[name="promoImage_${key}"]`);
    if (input) {
      const dt = new DataTransfer();
      if (file) dt.items.add(file);
      input.files = dt.files;
    }
    tampilkan(key, file);
    setTitipan(null);
  }, [titipan]);

  function tampilkan(key: string, f: File | null | undefined) {
    setPreviews((p) => {
      const n = { ...p };
      if (n[key]) URL.revokeObjectURL(n[key]);
      if (f) n[key] = URL.createObjectURL(f); else delete n[key];
      return n;
    });
  }

  function pick(key: string, e: React.ChangeEvent<HTMLInputElement>) {
    manual.current.add(key);
    if (otomatis.current?.key === key) otomatis.current = null;
    tampilkan(key, e.target.files?.[0]);
  }

  return (
    <div ref={wrap} className="space-y-3 md:col-span-2">
      <input type="hidden" name="promos" value={JSON.stringify(rows.map(({ key, id, kind, title, url, caption, description, isActive }) => ({ key, id, kind, title, url: kind === "VIDEO" ? url : "", caption, description, isActive })))} />
      <div className="flex flex-wrap items-end justify-between gap-3 border-t border-slate-100 pt-5">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900"><Megaphone className="h-4 w-4 text-brand-600" /> Amunisi Promosi</h3>
          <p className="mt-0.5 text-xs text-slate-500">Poster &amp; video promosi beserta caption siap salin. Tampil di halaman event dan Tools Marketing member.</p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={() => add("POSTER")}><ImageIcon className="h-3.5 w-3.5" /> Tambah poster</Button>
          <Button type="button" variant="secondary" size="sm" onClick={() => add("VIDEO")}><Film className="h-3.5 w-3.5" /> Tambah video</Button>
        </div>
      </div>

      {rows.length === 0 && <p className="rounded-lg border border-dashed border-slate-200 px-4 py-5 text-center text-xs text-slate-400">Belum ada materi promosi untuk event ini (opsional).</p>}

      {rows.map((r, i) => {
        const shown = previews[r.key] ?? (r.kind === "POSTER" ? r.url : "");
        return (
          <div key={r.key} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${r.kind === "VIDEO" ? "bg-violet-50 text-violet-700" : "bg-sky-50 text-sky-700"}`}>
                {r.kind === "VIDEO" ? "Video" : "Poster"} #{i + 1}
              </span>
              <div className="flex items-center gap-1">
                <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30" aria-label="Naikkan"><ArrowUp className="h-3.5 w-3.5" /></button>
                <button type="button" disabled={i === rows.length - 1} onClick={() => move(i, 1)} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30" aria-label="Turunkan"><ArrowDown className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => remove(r.key)} className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"><Trash2 className="h-3.5 w-3.5" /> Hapus</button>
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Judul" required>
                <Input value={r.title} onChange={(e) => set(r.key, { title: e.target.value })} maxLength={150} placeholder={r.kind === "VIDEO" ? "Video teaser event" : "Poster utama event"} />
              </Field>
              {r.kind === "VIDEO" ? (
                <Field label="Link video" required hint="YouTube, Google Drive, atau link video lain (http/https).">
                  <Input value={r.url} onChange={(e) => set(r.key, { url: e.target.value })} placeholder="https://www.youtube.com/watch?v=..." />
                </Field>
              ) : (
                <Field label={r.id && r.url ? "Ganti gambar poster (opsional)" : "Gambar poster"} required={!r.url} hint="JPG / PNG / WEBP, maks. 4 MB.">
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {shown && <img src={shown} alt="" className="h-14 w-14 shrink-0 rounded-md border border-slate-200 object-cover" />}
                    <input type="file" name={`promoImage_${r.key}`} accept="image/jpeg,image/png,image/webp" onChange={(e) => pick(r.key, e)} className={fileCls} />
                  </div>
                </Field>
              )}
              <Field label="Caption (siap salin)" hint="Teks yang bisa langsung disalin member untuk posting." className="md:col-span-2">
                <Textarea value={r.caption} onChange={(e) => set(r.key, { caption: e.target.value })} maxLength={5000} className="min-h-[90px]" />
              </Field>
              <Field label="Keterangan / panduan" className="md:col-span-2">
                <Textarea value={r.description} onChange={(e) => set(r.key, { description: e.target.value })} maxLength={1000} className="min-h-[60px]" />
              </Field>
            </div>
            <label className="mt-3 flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={r.isActive} onChange={(e) => set(r.key, { isActive: e.target.checked })} className="h-4 w-4 rounded border-slate-300" />
              Tampilkan ke member
            </label>
          </div>
        );
      })}

      <div className="rounded-xl border border-sky-100 bg-sky-50/60 p-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Send className="h-4 w-4 text-sky-600" /> Link Bank Konten (Telegram)</p>
        {bankUrl ? (
          <a href={bankUrl} target="_blank" rel="noopener noreferrer" className="mt-1 block break-all text-sm font-medium text-sky-700 hover:underline">{bankUrl}</a>
        ) : (
          <p className="mt-1 text-sm text-amber-700">Belum diatur — isi dulu di menu Pengaturan.</p>
        )}
        <p className="mt-2 text-xs text-slate-600">
          Poster &amp; video di atas adalah versi ringan supaya cepat dibuka dan dibagikan, jadi kualitasnya tidak setajam file aslinya.
          Untuk kualitas terbaik (HD), member bisa ambil file aslinya lewat link Bank Konten Telegram ini — link tampil di tab Amunisi pada halaman event member.
          {" "}Link diambil dari <a href="/admin/settings" target="_blank" className="font-semibold text-sky-700 hover:underline">Pengaturan → Link Telegram Bank Konten (member)</a>.
        </p>
      </div>
    </div>
  );
}
