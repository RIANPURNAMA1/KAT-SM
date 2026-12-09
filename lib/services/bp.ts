export const BP_STATUS_LABEL: Record<string, string> = { SCHEDULED: "Terjadwal", DONE: "Selesai", CANCELLED: "Dibatalkan" };

export const BOOKING_STATUS_LABEL: Record<string, string> = {
  BOOKED: "Booking",
  CONFIRMED: "Terkonfirmasi",
  ATTENDED: "Hadir",
  NO_SHOW: "Tidak Hadir",
  RESCHEDULED: "Dijadwalkan Ulang",
  CANCELLED: "Batal",
};

export const BOOKING_RESULT_LABEL: Record<string, string> = {
  INTERESTED: "Tertarik",
  THINKING: "Masih Pertimbangan",
  NOT_INTERESTED: "Tidak Tertarik",
  JOINED: "Bergabung",
};

/** Status yang menempati kuota kursi. */
export const SEAT_STATUSES = ["BOOKED", "CONFIRMED", "ATTENDED"];
