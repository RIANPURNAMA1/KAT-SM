import type { Locale } from "./config";

type Tree = { [k: string]: string | Tree };

/** Gabung dalam: kunci yang belum diterjemahkan di `over` memakai nilai dari `base`. */
function merge(base: Tree, over: Tree): Tree {
  const out: Tree = { ...base };
  for (const [k, v] of Object.entries(over)) {
    const b = out[k];
    out[k] = typeof v === "object" && v && typeof b === "object" && b ? merge(b, v) : v;
  }
  return out;
}

/** Pesan untuk satu bahasa. Bahasa Inggris jatuh ke Bahasa Indonesia untuk kunci yang belum ada. */
export async function loadMessages(locale: Locale): Promise<Tree> {
  const id = (await import("../messages/id")).default as unknown as Tree;
  if (locale === "id") return id;
  const en = (await import("../messages/en")).default as unknown as Tree;
  return merge(id, en);
}
