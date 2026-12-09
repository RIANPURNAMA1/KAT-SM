import "server-only";

/**
 * Klien server-ke-server untuk API admin BDK (aksi tulis). Memakai token bersama
 * (env BDK_API_TOKEN = KATSM_API_TOKEN di BDK); token tidak pernah dikirim ke browser.
 */
export const bdkApiConfigured = () => !!process.env.BDK_API_URL && !!process.env.BDK_API_TOKEN;

export type BdkApiResult<T = Record<string, unknown>> = { ok: true; data: T } | { ok: false; error: string };

export async function bdkApi<T = Record<string, unknown>>(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
): Promise<BdkApiResult<T>> {
  const base = process.env.BDK_API_URL?.replace(/\/$/, "");
  const token = process.env.BDK_API_TOKEN;
  if (!base || !token) return { ok: false, error: "Koneksi API BDK belum dikonfigurasi (BDK_API_URL / BDK_API_TOKEN)." };
  try {
    const res = await fetch(`${base}/api/admin${path}`, {
      method,
      headers: { "x-katsm-token": token, ...(body !== undefined ? { "content-type": "application/json" } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const json = (await res.json().catch(() => null)) as (T & { success?: boolean; error?: string }) | null;
    if (!res.ok || !json || json.success === false) {
      return { ok: false, error: json?.error ?? (res.status === 401 ? "Token API BDK ditolak." : `BDK menjawab ${res.status}.`) };
    }
    return { ok: true, data: json };
  } catch {
    return { ok: false, error: "Tidak dapat menghubungi server BDK. Pastikan BDK berjalan." };
  }
}
