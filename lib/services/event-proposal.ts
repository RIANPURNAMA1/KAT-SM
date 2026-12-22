/** Pengajuan event oleh member (khusus seminar). Disetujui admin → jadi Event draft. */
export const PROPOSAL_CATEGORY = "SEMINAR_OFFLINE";

export type ProposalStatus = "PENDING" | "ON_HOLD" | "APPROVED" | "REJECTED";

/** Belum diputus: masih bisa disetujui/ditolak, dan member belum bisa mengajukan lagi. */
export const OPEN_PROPOSAL_STATUSES: ProposalStatus[] = ["PENDING", "ON_HOLD"];

export const PROPOSAL_STATUS_LABEL: Record<ProposalStatus, string> = {
  PENDING: "Menunggu",
  ON_HOLD: "Ditahan",
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
};
