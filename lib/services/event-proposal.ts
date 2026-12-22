/** Pengajuan event oleh member (khusus seminar). Disetujui admin → jadi Event draft. */
export const PROPOSAL_CATEGORY = "SEMINAR_OFFLINE";

export type ProposalStatus = "PENDING" | "APPROVED" | "REJECTED";

export const PROPOSAL_STATUS_LABEL: Record<ProposalStatus, string> = {
  PENDING: "Menunggu",
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
};
