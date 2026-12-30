export const MODULES = {
  dashboard: "Dashboard",
  affiliate: "Member",
  product: "Program",
  tracking: "Referral Tracking",
  lead: "Leads",
  sales: "Penjualan & Order",
  payment: "Pembayaran",
  commission: "Komisi",
  wallet: "Saldo Iklan",
  event: "Event",
  ticket: "Tiket",
  landing: "Landing Page",
  ads: "Iklan",
  bp: "Business Presentation",
  bdk_finance: "Keuangan BDK",
  notification: "Notifikasi",
  report: "Laporan",
  user: "Admin & Role",
  audit: "Audit Log",
  setting: "Pengaturan",
} as const;

export type ModuleKey = keyof typeof MODULES;

export const ACTIONS = ["view", "create", "update", "delete", "approve", "reject", "verify", "export"] as const;
export type Action = (typeof ACTIONS)[number];

export const ACTION_LABELS: Record<Action, string> = {
  view: "Lihat", create: "Tambah", update: "Ubah", delete: "Hapus",
  approve: "Setujui", reject: "Tolak", verify: "Verifikasi", export: "Ekspor",
};

export const SUPER_ADMIN_ROLE = "Super Admin";

/** Modul sensitif: transaksi, komisi, saldo — hanya boleh diberikan secara eksplisit. */
export const SENSITIVE_MODULES: ModuleKey[] = ["payment", "commission", "wallet", "sales", "bdk_finance"];

export type PermSet = Set<string>;
export const permKey = (m: ModuleKey, a: Action) => `${m}:${a}`;
