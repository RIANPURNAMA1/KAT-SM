import { headers } from "next/headers";

/**
 * Alamat dasar aplikasi untuk link yang disalin admin: mengikuti domain yang sedang dibuka
 * (di VPS = domain asli), cadangannya NEXT_PUBLIC_APP_URL. Hanya untuk server component/action.
 */
export async function requestBaseUrl(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (host) {
    const proto = h.get("x-forwarded-proto")?.split(",")[0]?.trim() || (/^(localhost|127\.|\[::1\])/.test(host) ? "http" : "https");
    return `${proto}://${host}`;
  }
  return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3100").replace(/\/+$/, "");
}
