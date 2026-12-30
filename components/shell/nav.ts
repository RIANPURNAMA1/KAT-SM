import type { ModuleKey } from "@/lib/permissions";

export interface NavItem {
  href: string;
  label: string;
  icon: string; // nama ikon lucide (dipetakan di Sidebar)
  module: ModuleKey;
  badgeKey?: "pendingProposals" | "pendingAffiliates" | "pendingPayments" | "unreadNotif";
}
export interface NavGroup {
  title: string;
  items: NavItem[];
}

/** Menu khusus area "Bisnis di Korea" (/admin/bdk/*): menggantikan sidebar utama selama berada di area itu. */
export const BDK_NAV: { title: string; items: { href: string; label: string; icon: string; exact?: boolean; keuangan?: boolean }[] }[] = [
  {
    title: "Admin Panel",
    items: [
      { href: "/admin/bdk", label: "Ringkasan", icon: "LayoutGrid", exact: true },
      { href: "/admin/bdk/pendaftar", label: "Data Pendaftar", icon: "Users" },
      { href: "/admin/bdk/pembayaran", label: "Pembayaran", icon: "CreditCard" },
      // Hanya tampil untuk admin dengan izin "Keuangan BDK".
      { href: "/admin/bdk/keuangan", label: "Keuangan", icon: "Wallet", keuangan: true },
      { href: "/admin/bdk/follow-up", label: "Follow Up", icon: "PhoneCall" },
      { href: "/admin/bdk/jadwal", label: "Business Presentation", icon: "Presentation" },
      { href: "/admin/bdk/absensi", label: "Absensi BP", icon: "ClipboardCheck" },
      { href: "/admin/bdk/video-tracking", label: "Tracking Video", icon: "PlayCircle" },
      { href: "/admin/bdk/kupon", label: "Kupon", icon: "Ticket" },
    ],
  },
  {
    title: "Sistem",
    items: [
      { href: "/admin/bdk/pengaturan", label: "Pengaturan", icon: "Settings" },
      { href: "/admin/bdk/notifikasi", label: "Notifikasi WA", icon: "MessageCircle" },
      { href: "/admin/bdk/email", label: "Notifikasi Email", icon: "Mail" },
      { href: "/admin/bdk/dokumentasi", label: "Dokumentasi Fitur", icon: "BookOpen" },
    ],
  },
];

export const NAV: NavGroup[] = [
  {
    title: "Menu",
    items: [
      { href: "/admin", label: "Dashboard", icon: "LayoutGrid", module: "dashboard" },
      { href: "/admin/reports", label: "Laporan & Analitik", icon: "TrendingUp", module: "report" },
      { href: "/admin/notifications", label: "Notifikasi", icon: "Bell", module: "notification", badgeKey: "unreadNotif" },
    ],
  },
  {
    title: "Member",
    items: [
      { href: "/admin/affiliates", label: "Member", icon: "Users", module: "affiliate", badgeKey: "pendingAffiliates" },
      { href: "/admin/affiliate-videos", label: "Video Sambutan", icon: "PlayCircle", module: "affiliate" },
      { href: "/admin/kelas", label: "Kelas Materi", icon: "BookOpen", module: "affiliate" },
      { href: "/admin/promo-materials", label: "Amunisi Promosi", icon: "Megaphone", module: "affiliate" },
      { href: "/admin/poster-ai", label: "Poster AI (Segera)", icon: "Sparkles", module: "affiliate" },
      { href: "/admin/products", label: "Program", icon: "Package", module: "product" },
      { href: "/admin/tracking", label: "Referral Tracking", icon: "MousePointerClick", module: "tracking" },
    ],
  },
  {
    title: "Penjualan",
    items: [
      { href: "/admin/leads", label: "Leads", icon: "Contact", module: "lead" },
      { href: "/admin/bdk", label: "Bisnis di Korea", icon: "Globe", module: "lead" },
      { href: "/admin/sales", label: "Pendaftaran & Order", icon: "ShoppingBag", module: "sales" },
      { href: "/admin/payments", label: "Pembayaran", icon: "CreditCard", module: "payment", badgeKey: "pendingPayments" },
      { href: "/admin/commissions", label: "Komisi", icon: "Percent", module: "commission" },
      { href: "/admin/wallets", label: "Saldo Iklan", icon: "Wallet", module: "wallet" },
    ],
  },
  {
    title: "Event & Marketing",
    items: [
      { href: "/admin/events", label: "Event", icon: "CalendarDays", module: "event" },
      { href: "/admin/events/pengajuan", label: "Pengajuan Event", icon: "Users", module: "event", badgeKey: "pendingProposals" },
      { href: "/admin/tickets", label: "Tiket", icon: "Ticket", module: "ticket" },
      { href: "/admin/presentations", label: "Business Presentation", icon: "Presentation", module: "bp" },
      { href: "/admin/landing-pages", label: "Landing Page", icon: "PanelsTopLeft", module: "landing" },
      { href: "/admin/ads", label: "Iklan & Laporan", icon: "Megaphone", module: "ads" },
    ],
  },
  {
    title: "Sistem",
    items: [
      { href: "/admin/users", label: "Admin & Role", icon: "ShieldCheck", module: "user" },
      { href: "/admin/audit", label: "Audit Log", icon: "History", module: "audit" },
    ],
  },
];
