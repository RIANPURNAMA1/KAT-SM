import { BlockList, isIP } from "node:net";

/** Rentang IP Cloudflare (cloudflare.com/ips). */
const CLOUDFLARE = [
  "173.245.48.0/20", "103.21.244.0/22", "103.22.200.0/22", "103.31.4.0/22", "141.101.64.0/18", "108.162.192.0/18", "190.93.240.0/20",
  "188.114.96.0/20", "197.234.240.0/22", "198.41.128.0/17", "162.158.0.0/15", "104.16.0.0/13", "104.24.0.0/14", "172.64.0.0/13", "131.0.72.0/22",
  "2400:cb00::/32", "2606:4700::/32", "2803:f800::/32", "2405:b500::/32", "2405:8100::/32", "2a06:98c0::/29", "2c0f:f248::/32",
];
const cf = new BlockList();
for (const r of CLOUDFLARE) { const [ip, n] = r.split("/"); cf.addSubnet(ip, Number(n), ip.includes(":") ? "ipv6" : "ipv4"); }

/**
 * IP pengunjung yang tidak bisa dipalsukan. X-Real-IP diisi Nginx dengan IP penyambung; isi paling kiri
 * X-Forwarded-For JANGAN dipakai karena dikirim pengunjung sendiri. Bila penyambungnya Cloudflare,
 * IP pengunjung ada di CF-Connecting-IP (header itu diabaikan bila datang dari luar Cloudflare).
 */
export function ipDariHeader(h: Pick<Headers, "get">): string | null {
  const sambung = (h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",").at(-1) || "").trim().replace(/^::ffff:/i, "");
  const v = isIP(sambung);
  if (!v) return null;
  if (cf.check(sambung, v === 6 ? "ipv6" : "ipv4")) {
    const asli = h.get("cf-connecting-ip")?.trim() ?? "";
    if (isIP(asli)) return asli;
  }
  return sambung;
}
