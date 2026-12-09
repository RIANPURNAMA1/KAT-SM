/** @type {import('next').NextConfig} */
const nextConfig = {
  // Library WhatsApp/email harus dimuat apa adanya oleh Node, bukan di-bundle.
  serverExternalPackages: ["@prisma/client", "bcryptjs", "exceljs", "@whiskeysockets/baileys", "pino", "qrcode", "nodemailer"],
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
};
export default nextConfig;
