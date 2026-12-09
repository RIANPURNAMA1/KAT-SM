export type BankAccount = { bank: string; number: string; holder: string };

/** Format simpan: satu rekening per baris, "Bank | No. Rekening | Atas Nama". Format lama "BCA 123 a.n. Nama" tetap terbaca. */
export function parseBanks(raw: string | undefined | null): BankAccount[] {
  return (raw ?? "").split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    if (l.includes("|")) {
      const [bank = "", number = "", holder = ""] = l.split("|").map((x) => x.trim());
      return { bank, number, holder };
    }
    const m = l.match(/^(\S+)\s+([\d][\d\s.-]*?)\s+(?:a\.?\s?n\.?\s+)?(.*)$/i);
    return m ? { bank: m[1], number: m[2].trim(), holder: m[3].trim() } : { bank: l, number: "", holder: "" };
  });
}

export const serializeBanks = (b: BankAccount[]) =>
  b.filter((x) => x.bank.trim() || x.number.trim()).map((x) => `${x.bank.trim()} | ${x.number.trim()} | ${x.holder.trim()}`).join("\n");
