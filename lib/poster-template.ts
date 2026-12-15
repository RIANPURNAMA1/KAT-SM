// Poster AI (mode chat): susun prompt dari satu pesan admin + gambar yang dilampirkan.
// Aman dipakai di client & server.

/** Folder desain referensi (di public/). Tambah file gambar di sini untuk menambah pilihan desain. */
export const DESAIN_DIR = "/refrensi design ai/";

/**
 * Prompt akhir yang dikirim ke AI. Urutan gambar:
 * - pesan lanjutan: gambar 1 = poster sebelumnya (diedit), lalu lampiran;
 * - pesan pertama dengan desain: gambar 1 = desain referensi, lalu lampiran;
 * - tanpa keduanya: hanya lampiran.
 */
export function susunPrompt(o: { pesan: string; basis: boolean; desain: boolean; lampiran: number }) {
  const awal = o.basis || o.desain ? 2 : 1;
  const lampiran = o.lampiran
    ? `The user also attached ${o.lampiran} image(s) (image ${awal}${o.lampiran > 1 ? `–${awal + o.lampiran - 1}` : ""}), e.g. a logo, a photo of a person, a product, or a style example. Use them exactly as the instruction says. Logos must be placed exactly as provided (do not redraw, recolor or distort them). If a photo of a person is attached, keep that person's face identical.`
    : "";
  const bagian = o.basis
    ? [
        "Image 1 is the CURRENT POSTER. Edit it according to the user's instruction below.",
        "Keep everything that the instruction does not mention unchanged: layout, composition, colors, text, people and logos.",
        lampiran,
      ]
    : o.desain
      ? [
          "Image 1 is a DESIGN REFERENCE. Create a NEW poster that closely follows its layout and composition, background style, typography hierarchy and font styles, shapes (cards, pills, boxes, ribbons, frame lines), icons and color palette.",
          "Do NOT reuse the reference's text: write only the text given in the user's instruction, each in the position of the matching element. Leave out elements the instruction gives no content for. Do not copy the person from the reference; if no photo is attached, use a generic professional presenter.",
          lampiran,
        ]
      : [lampiran];
  return [
    ...bagian.filter(Boolean),
    `User instruction (Indonesian): ${o.pesan.trim()}`,
    "Any text in quotes must appear spelled exactly as written. All text must be sharp, correctly spelled and fully legible. Professional, clean social-media poster quality.",
  ].join("\n");
}
