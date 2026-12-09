"use client";

import "@blocknote/core/fonts/inter.css";
import "@blocknote/mantine/style.css";

import { useMemo } from "react";
import type { PartialBlock } from "@blocknote/core";
import { useCreateBlockNote } from "@blocknote/react";
import { BlockNoteView } from "@blocknote/mantine";

/** Dokumen lama berupa teks biasa dijadikan paragraf agar tetap terbaca. */
// URL lampiran milik BDK (/api/admin/...) dilayani lewat proxy KAT SM (/api/bdk/admin/...).
const KE_PROXY = (t: string) => t.split('"/api/admin/permintaan-fitur/lampiran/').join('"/api/bdk/admin/permintaan-fitur/lampiran/');
const KE_BDK = (t: string) => t.split('"/api/bdk/admin/permintaan-fitur/lampiran/').join('"/api/admin/permintaan-fitur/lampiran/');

function awal(raw?: string): PartialBlock[] | undefined {
  if (!raw) return undefined;
  raw = KE_PROXY(raw);
  try {
    const data = JSON.parse(raw);
    if (Array.isArray(data) && data.length > 0) return data as PartialBlock[];
  } catch {
    /* teks biasa */
  }
  return raw.split("\n").map((t) => ({ type: "paragraph", content: t }) as PartialBlock);
}

async function unggah(file: File): Promise<string> {
  const body = new FormData();
  body.append("file", file);
  const res = await fetch("/api/bdk/admin/permintaan-fitur/lampiran", { method: "POST", body });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) throw new Error(json?.error ?? "Gagal mengunggah file.");
  return String(json.url).replace(/^\/api\/admin\//, "/api/bdk/admin/");
}

/**
 * Editor ala Notion (BlockNote): ketik "/" untuk menyisipkan blok (judul, daftar, kode,
 * gambar, file), seret blok untuk memindah. `value`/`onChange` berupa JSON blok.
 */
export default function EditorDeskripsi({
  value,
  onChange,
  readOnly = false,
  onError,
}: {
  value?: string;
  onChange?: (json: string) => void;
  readOnly?: boolean;
  onError?: (pesan: string) => void;
}) {
  const initialContent = useMemo(() => awal(value), []); // eslint-disable-line react-hooks/exhaustive-deps

  const editor = useCreateBlockNote({
    initialContent,
    uploadFile: async (file: File) => {
      try {
        return await unggah(file);
      } catch (e) {
        const pesan = e instanceof Error ? e.message : "Gagal mengunggah file.";
        onError?.(pesan);
        throw e;
      }
    },
  });

  return (
    <div className={readOnly ? "bn-baca" : "bn-tulis rounded-lg border border-slate-300 bg-white"}>
      <BlockNoteView
        editor={editor}
        theme="light"
        editable={!readOnly}
        onChange={() => onChange?.(KE_BDK(JSON.stringify(editor.document)))}
      />
    </div>
  );
}
