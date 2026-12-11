/** @type {import('next').NextConfig} */
const nextConfig = {
  // Library WhatsApp/email harus dimuat apa adanya oleh Node, bukan di-bundle.
  serverExternalPackages: ["@prisma/client", "bcryptjs", "exceljs", "@whiskeysockets/baileys", "pino", "qrcode", "nodemailer"],
  // URL lama form pendaftaran tetap berfungsi (link yang sudah tersebar).
  async redirects() { return [{ source: "/daftar-affiliate", destination: "/daftar-member", permanent: true }]; },
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
};
export default nextConfig;
