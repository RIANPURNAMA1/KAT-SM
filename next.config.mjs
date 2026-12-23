import createNextIntlPlugin from "next-intl/plugin";

// Bahasa portal member (ID/EN); konfigurasi di i18n/request.ts.
const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Library WhatsApp/email harus dimuat apa adanya oleh Node, bukan di-bundle.
  serverExternalPackages: ["@prisma/client", "bcryptjs", "exceljs", "@whiskeysockets/baileys", "pino", "qrcode", "nodemailer", "jspdf"],
  // URL lama form pendaftaran tetap berfungsi (link yang sudah tersebar).
  // File upload yang ditambahkan setelah build tidak dilayani `next start`; arahkan ke route yang membaca dari disk.
  // (file public/ yang sudah ada tetap dilayani lebih dulu oleh Next.)
  async rewrites() { return [{ source: "/uploads/:path*", destination: "/api/uploads/:path*" }]; },
  async redirects() {
    return [
      // Halaman pendaftaran event dulu di /tiket; link & QR yang sudah tersebar tetap jalan (?ref= ikut terbawa).
      // 307 dulu (bukan permanen) agar browser tidak menyimpannya selamanya.
      { source: "/tiket/:slug", destination: "/event/:slug", permanent: false },
      { source: "/daftar-affiliate", destination: "/daftar-member", permanent: true },
      // Portal member dulu di /affiliate; bookmark & link lama tetap jalan.
      { source: "/affiliate", destination: "/member", permanent: true },
      { source: "/affiliate/:path*", destination: "/member/:path*", permanent: true },
    ];
  },
  // Form event bisa membawa banner, poster, dan beberapa poster Amunisi Promosi (maks. 4 MB per file).
  experimental: { serverActions: { bodySizeLimit: "40mb" } },
};
export default withNextIntl(nextConfig);
