// Memulihkan koneksi WhatsApp otomatis jika sebelumnya sudah pernah scan QR.
import { ensureWaWatchdog, hasSavedSession, startWhatsApp } from "@/lib/whatsapp";

if (hasSavedSession()) {
  void startWhatsApp();
}

// Error tak tertangkap dari library WhatsApp cukup dicatat, jangan sampai mematikan server.
process.on("unhandledRejection", (reason) => {
  console.error("[unhandledRejection]", reason);
});

// Jaga koneksi tetap hidup: sambung ulang otomatis jika terputus.
ensureWaWatchdog();

// Cek invoice yang kedaluwarsa (24 jam tanpa pembayaran) tiap 10 menit lalu kabari pembeli & affiliate.
const g = globalThis as typeof globalThis & { __expiryJob?: NodeJS.Timeout };
if (!g.__expiryJob) {
  const run = () => void import("@/lib/order-notif").then((m) => m.processExpiredOrders()).catch(() => {});
  setTimeout(run, 60_000);
  g.__expiryJob = setInterval(run, 10 * 60_000);
}
