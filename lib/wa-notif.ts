import { prisma } from "@/lib/db";
import { rapikanJeda, type Jeda } from "@/lib/wa-antrean";
import { getWaSnapshot, normalizeNumber, sendWaText } from "@/lib/whatsapp";
import {
  AFF_EVENT_INFO, MAKS_PESAN, MEMBER_WA_DEFAULTS, WA_DEFAULTS, isiTemplate, type AffEvent, type MemberLeadEvent,
} from "@/lib/notif-template";

/** Notifikasi WhatsApp platform KAT SM; pengaturan disimpan di tabel `settings`. */

const KEY = {
  enabled: "wa_notif_enabled",
  numbers: "wa_notif_numbers", // nomor admin yang dikabari tiap ada pendaftar affiliate baru
  registered: "wa_msg_registered", approved: "wa_msg_approved", rejected: "wa_msg_rejected", adminNew: "wa_msg_admin_new",
  // Kabar ke member saat ada pendaftar lewat link-nya (saklar global; member juga bisa mematikan sendiri).
  memberNotif: "wa_member_notif_enabled",
  jedaMin: "wa_delay_min", jedaMax: "wa_delay_max", // jeda antar pesan (detik)
  memberLead: "wa_msg_member_lead", memberEvent: "wa_msg_member_event",
  memberTiketOrder: "wa_msg_member_tiket_order", memberTiketLunas: "wa_msg_member_tiket_lunas",
} as const;
const MEMBER_KEYS = Object.keys(MEMBER_WA_DEFAULTS) as MemberLeadEvent[];
const ALL = Object.values(KEY);
export const TEST_MESSAGE = "Ini pesan uji dari KAT SM. Jika Anda menerima pesan ini, notifikasi WhatsApp sudah terhubung dengan benar. ✅";
export const MAKS_PESAN_WA = MAKS_PESAN;

export type WaSettings = {
  enabled: boolean;
  numbers: string[];
  /** Notifikasi pendaftar ke member (bawaan aktif). */
  memberNotif: boolean;
  /** Jeda acak antar pesan otomatis (detik). */
  jeda: Jeda;
  messages: Record<AffEvent | "adminNew" | MemberLeadEvent, string>;
};

const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3100").replace(/\/+$/, "");

export function parseNumbers(input: string | string[]): string[] {
  const list = Array.isArray(input) ? input : String(input).split(/[\n,;]+/);
  const out: string[] = [];
  for (const item of list) {
    const n = normalizeNumber(item);
    if (n.length >= 8 && n.length <= 15 && !out.includes(n)) out.push(n);
  }
  return out;
}

export async function getWaSettings(): Promise<WaSettings> {
  const rows = await prisma.setting.findMany({ where: { key: { in: [...ALL] } } });
  const m = new Map(rows.map((r) => [r.key, r.value]));
  return {
    enabled: m.get(KEY.enabled) === "1",
    numbers: parseNumbers(m.get(KEY.numbers) ?? ""),
    memberNotif: m.get(KEY.memberNotif) !== "0",
    jeda: rapikanJeda(m.get(KEY.jedaMin), m.get(KEY.jedaMax)),
    messages: {
      ...(Object.fromEntries(MEMBER_KEYS.map((k) => [k, m.get(KEY[k]) || MEMBER_WA_DEFAULTS[k]])) as Record<MemberLeadEvent, string>),
      registered: m.get(KEY.registered) || WA_DEFAULTS.registered,
      approved: m.get(KEY.approved) || WA_DEFAULTS.approved,
      rejected: m.get(KEY.rejected) || WA_DEFAULTS.rejected,
      adminNew: m.get(KEY.adminNew) || WA_DEFAULTS.adminNew,
    },
  };
}

export async function saveWaSettings(s: WaSettings) {
  const entries: [string, string][] = [
    [KEY.enabled, s.enabled ? "1" : "0"], [KEY.numbers, s.numbers.join("\n")],
    [KEY.registered, s.messages.registered.trim().slice(0, MAKS_PESAN)], [KEY.approved, s.messages.approved.trim().slice(0, MAKS_PESAN)],
    [KEY.rejected, s.messages.rejected.trim().slice(0, MAKS_PESAN)], [KEY.adminNew, s.messages.adminNew.trim().slice(0, MAKS_PESAN)],
    [KEY.memberNotif, s.memberNotif ? "1" : "0"],
    [KEY.jedaMin, String(s.jeda.min)], [KEY.jedaMax, String(s.jeda.max)],
    ...MEMBER_KEYS.map((k): [string, string] => [KEY[k], s.messages[k].trim().slice(0, MAKS_PESAN)]),
  ];
  await prisma.$transaction(entries.map(([key, value]) => prisma.setting.upsert({ where: { key }, create: { key, value }, update: { value } })));
}

export type AffWa = { name: string; whatsapp: string; email?: string; code?: string | null; reason?: string | null };

/** WhatsApp ke affiliate. Tidak pernah melempar error: kegagalan hanya dicatat. */
export async function sendAffiliateWa(event: AffEvent, aff: AffWa) {
  try {
    const s = await getWaSettings();
    if (!s.enabled || getWaSnapshot().status !== "connected" || !aff.whatsapp) return;
    const text = isiTemplate(s.messages[event], { nama: aff.name, kode: aff.code ?? "", alasan: aff.reason ? `Alasan: ${aff.reason}` : "", link_login: `${appUrl()}/login` });
    if (!text) return;
    await sendWaText([aff.whatsapp], text);
  } catch (e) {
    console.error(`[wa] gagal kirim (${event}):`, e instanceof Error ? e.message : e);
  }
}

/** Kabari nomor admin ada pendaftar affiliate baru. */
export async function notifyAdminNewAffiliate(aff: AffWa) {
  try {
    const s = await getWaSettings();
    if (!s.enabled || s.numbers.length === 0 || getWaSnapshot().status !== "connected") return;
    const text = isiTemplate(s.messages.adminNew, { nama: aff.name, whatsapp: aff.whatsapp, email: aff.email ?? "", link_admin: `${appUrl()}/admin/affiliates?status=PENDING` });
    await sendWaText(s.numbers, text);
  } catch (e) {
    console.error("[wa] gagal kabari admin:", e instanceof Error ? e.message : e);
  }
}

export { AFF_EVENT_INFO };
