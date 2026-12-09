/* eslint-disable no-console */
// Jalankan: npm run db:seed        (data inti)
//           SEED_DEMO=1 npm run db:seed   (data inti + data demo)
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { ACTIONS, MODULES, SUPER_ADMIN_ROLE, type ModuleKey, type Action } from "../lib/permissions";

const prisma = new PrismaClient();

const ROLES: { name: string; description: string; perms: Partial<Record<ModuleKey, Action[]>> }[] = [
  { name: SUPER_ADMIN_ROLE, description: "Akses penuh ke seluruh modul", perms: {} },
  {
    name: "Admin Affiliate",
    description: "Verifikasi & kelola affiliate",
    perms: {
      dashboard: ["view"],
      affiliate: ["view", "create", "update", "approve", "reject", "verify", "export"],
      product: ["view"], tracking: ["view", "export"], lead: ["view"], notification: ["view", "update"],
      report: ["view", "export"],
    },
  },
  {
    name: "Admin Finance",
    description: "Verifikasi pembayaran, komisi & saldo iklan",
    perms: {
      dashboard: ["view"], sales: ["view", "update", "export"],
      payment: ["view", "verify", "approve", "reject", "export"],
      commission: ["view", "export"], wallet: ["view", "update", "export"],
      ticket: ["view", "approve", "reject"], notification: ["view", "update"], report: ["view", "export"],
    },
  },
  {
    name: "Admin Operasional",
    description: "Leads, event, tiket, landing page, iklan & presentasi",
    perms: {
      dashboard: ["view"], lead: ["view", "create", "update", "export"], sales: ["view", "create"],
      event: ["view", "create", "update", "delete"], ticket: ["view", "create", "update"],
      landing: ["view", "create", "update", "delete"], ads: ["view", "create", "update", "export"],
      bp: ["view", "create", "update", "delete"], notification: ["view", "update"], report: ["view", "export"],
    },
  },
];

async function seedCore() {
  for (const r of ROLES) {
    const role = await prisma.role.upsert({
      where: { name: r.name },
      update: { description: r.description },
      create: { name: r.name, description: r.description, isSystem: true },
    });
    const perms: { module: string; action: string }[] =
      r.name === SUPER_ADMIN_ROLE
        ? (Object.keys(MODULES) as ModuleKey[]).flatMap((m) => ACTIONS.map((a) => ({ module: m, action: a })))
        : Object.entries(r.perms).flatMap(([m, as]) => (as ?? []).map((a) => ({ module: m, action: a })));
    for (const p of perms) {
      await prisma.rolePermission.upsert({
        where: { roleId_module_action: { roleId: role.id, module: p.module, action: p.action } },
        update: {},
        create: { roleId: role.id, ...p },
      });
    }
  }

  const superRole = await prisma.role.findUniqueOrThrow({ where: { name: SUPER_ADMIN_ROLE } });
  const email = (process.env.SEED_ADMIN_EMAIL || "admin@katsm.local").toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || "Admin#12345";
  await prisma.adminUser.upsert({
    where: { email },
    update: {},
    create: { name: "Super Admin", email, passwordHash: await bcrypt.hash(password, 10), roleId: superRole.id },
  });

  await prisma.product.upsert({
    where: { code: "BDK" },
    update: {},
    create: {
      code: "BDK", name: "BDK — Bisnis di Korea", price: 1_000_000, commissionPercent: 70, commissionBase: "GROSS",
      description: "Program pendaftaran peserta Bisnis di Korea. Pendaftaran melalui bisnisdikorea.com/daftar, terintegrasi via webhook.",
      externalUrl: "https://bisnisdikorea.com/daftar",
    },
  });
  await prisma.product.upsert({
    where: { code: "AJS" },
    update: {},
    create: {
      code: "AJS", name: "AJS", price: 1_000_000, commissionPercent: 50, commissionBase: "GROSS",
      description: "Produk affiliate AJS (detail produk menunggu konfirmasi bisnis).",
    },
  });

  const settings: Record<string, string> = {
    company_name: "KAT SM",
    bank_accounts: "BCA 1234567890 a.n. KAT SM\nMandiri 0987654321 a.n. KAT SM",
    payment_instructions: "Transfer sesuai nominal invoice lalu unggah bukti transfer pada halaman invoice.",
    affiliate_terms: "Dengan mendaftar, saya menyetujui syarat & ketentuan program affiliate KAT SM. Komisi dari BDK dan AJS dialokasikan ke saldo iklan dan tidak dapat dicairkan ke rekening.",
    ticket_expiry_policy: "FORFEIT",
    attribution_rule: "FIRST_ELIGIBLE_TOUCH",
  };
  for (const [key, value] of Object.entries(settings)) {
    await prisma.setting.upsert({ where: { key }, update: {}, create: { key, value } });
  }
  console.log(`✔ Data inti siap. Login: ${email}`);
}

// ------------------------------------------------------------------ DEMO
const NAMES = ["Andi Pratama", "Siti Rahma", "Budi Santoso", "Dewi Lestari", "Rizky Maulana", "Nur Aisyah", "Fajar Nugroho", "Putri Ayu", "Hendra Wijaya", "Maya Sari", "Agus Salim", "Rina Wulandari", "Yoga Saputra", "Lia Kartika", "Dimas Aditya", "Intan Permata"];
const CITIES: [string, string][] = [["Bandung", "Jawa Barat"], ["Cianjur", "Jawa Barat"], ["Jakarta Selatan", "DKI Jakarta"], ["Surabaya", "Jawa Timur"], ["Semarang", "Jawa Tengah"], ["Medan", "Sumatera Utara"], ["Makassar", "Sulawesi Selatan"], ["Yogyakarta", "DI Yogyakarta"]];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const rnd = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));

async function seedDemo() {
  if ((await prisma.affiliate.count()) > 0) {
    console.log("• Data demo dilewati (affiliate sudah ada).");
    return;
  }
  // Service memakai modul aplikasi (audit/notify) — import dinamis agar seed inti tetap ringan.
  const { registerLead } = await import("../lib/services/lead");
  const { markOrderPaid } = await import("../lib/services/order");
  const { recordVisit, newId } = await import("../lib/services/tracking");
  const { postLedger } = await import("../lib/services/wallet");

  const bdk = await prisma.product.findUniqueOrThrow({ where: { code: "BDK" } });
  const ajs = await prisma.product.findUniqueOrThrow({ where: { code: "AJS" } });
  const admin = await prisma.adminUser.findFirstOrThrow();
  const actor = { id: admin.id, name: admin.name };
  const now = Date.now();
  const daysAgo = (d: number) => new Date(now - d * 86400_000 - rnd(0, 20) * 3600_000);

  // Affiliate
  const affiliates = [];
  for (let i = 0; i < 12; i++) {
    const [city, prov] = pick(CITIES);
    const status = i < 9 ? "APPROVED" : i === 9 ? "SUSPENDED" : "PENDING";
    const created = daysAgo(rnd(60, 200));
    const a = await prisma.affiliate.create({
      data: {
        name: NAMES[i], whatsapp: `62812${String(10000000 + i * 7919).slice(0, 8)}`,
        email: NAMES[i].toLowerCase().replace(/\s+/g, ".") + "@mail.com",
        address: `Jl. Contoh No. ${i + 1}`, city, province: prov, agreedTerms: true,
        status: status as "APPROVED" | "SUSPENDED" | "PENDING",
        code: status === "PENDING" ? null : `AFF${String(i + 1).padStart(3, "0")}`,
        joinedAt: status === "PENDING" ? null : created, reviewedAt: status === "PENDING" ? null : created,
        reviewedById: status === "PENDING" ? null : admin.id, createdAt: created,
      },
    });
    if (a.code) {
      await prisma.affiliateProduct.create({ data: { affiliateId: a.id, productId: bdk.id } });
      if (i % 2 === 0) await prisma.affiliateProduct.create({ data: { affiliateId: a.id, productId: ajs.id } });
      await prisma.wallet.create({ data: { affiliateId: a.id } });
    }
    affiliates.push(a);
  }
  const active = affiliates.filter((a) => a.status === "APPROVED");

  // Kunjungan + leads + order selama ~8 bulan
  let leadCount = 0;
  for (let i = 0; i < 160; i++) {
    const aff = pick(active);
    const product = aff.id % 2 === 1 && Math.random() < 0.35 ? ajs : bdk;
    const assigned = await prisma.affiliateProduct.findUnique({ where: { affiliateId_productId: { affiliateId: aff.id, productId: product.id } } });
    if (!assigned) continue;
    const vid = newId();
    const when = daysAgo(rnd(0, 240));
    const clicks = rnd(1, 4);
    for (let c = 0; c < clicks; c++) {
      const v = await recordVisit({
        affiliateId: aff.id, productId: product.id, visitorId: c === 0 ? vid : newId(), sessionId: newId(),
        utmSource: pick(["facebook", "instagram", "tiktok", "whatsapp", null]), utmCampaign: pick(["promo-bdk", "webinar", null]),
        userAgent: pick(["Mozilla/5.0 (iPhone)", "Mozilla/5.0 (Linux; Android 14) Mobile", "Mozilla/5.0 (Windows NT 10.0)"]),
        landingPage: `/r/${aff.code}/${product.code.toLowerCase()}`,
      });
      await prisma.referralVisit.update({ where: { id: v.id }, data: { createdAt: new Date(when.getTime() - c * 3600_000) } });
    }
    if (Math.random() < 0.55) {
      const [city] = pick(CITIES);
      const name = `${pick(NAMES).split(" ")[0]} ${pick(["Kurnia", "Hidayat", "Saputri", "Ramadhan", "Purnomo", "Anggraini", "Setiawan"])}`;
      const { lead, order } = await registerLead({
        productId: product.id, name, whatsapp: `0857${rnd(10000000, 99999999)}`, email: `${name.toLowerCase().replace(/\s/g, "")}${i}@mail.com`,
        city, visitorId: vid, source: "LANDING_PAGE",
      });
      leadCount++;
      await prisma.lead.update({ where: { id: lead.id }, data: { createdAt: when, followUpStatus: pick(["NEW", "CONTACTED", "INTERESTED", "FOLLOW_UP", "NOT_INTERESTED"]) } });
      if (order) {
        await prisma.order.update({ where: { id: order.id }, data: { createdAt: when } });
        if (Math.random() < 0.5) {
          await prisma.$transaction(async (tx) => {
            await tx.payment.create({ data: { orderId: order.id, method: "MANUAL", amount: order.totalAmount, status: "PAID", senderName: name, bankName: "BCA", verifiedById: admin.id, verifiedByName: admin.name, verifiedAt: when } });
            await markOrderPaid(tx, order.id, actor);
          }, { timeout: 20000 });
          const paidAt = new Date(when.getTime() + rnd(1, 48) * 3600_000);
          await prisma.order.update({ where: { id: order.id }, data: { paidAt, joinedProgramAt: paidAt } });
          await prisma.commission.updateMany({ where: { orderId: order.id }, data: { createdAt: paidAt } });
        } else if (Math.random() < 0.4) {
          await prisma.$transaction(async (tx) => {
            await tx.payment.create({ data: { orderId: order.id, method: "MANUAL", amount: order.totalAmount, status: "PENDING_VERIFICATION", senderName: name, bankName: "Mandiri", proofUrl: "/uploads/demo-bukti.svg" } });
            await tx.order.update({ where: { id: order.id }, data: { status: "PENDING_VERIFICATION" } });
            await tx.lead.update({ where: { id: lead.id }, data: { paymentStatus: "PENDING" } });
          });
        }
      }
    }
  }

  // Campaign iklan + alokasi saldo
  for (const aff of active.slice(0, 4)) {
    const bal = await prisma.walletLedger.aggregate({ where: { wallet: { affiliateId: aff.id }, productId: bdk.id, type: "COMMISSION_CREDIT" }, _sum: { amount: true } });
    const avail = bal._sum.amount ?? 0;
    if (avail < 500_000) continue;
    const budget = Math.floor((avail * 0.6) / 1000) * 1000;
    const camp = await prisma.adCampaign.create({
      data: { name: `Meta Ads BDK — ${aff.name.split(" ")[0]}`, affiliateId: aff.id, productId: bdk.id, platform: "META", startDate: daysAgo(30), endDate: daysAgo(-15), budget, status: "ACTIVE" },
    });
    await prisma.$transaction(async (tx) => {
      await postLedger(tx, { affiliateId: aff.id, productId: bdk.id, type: "AD_BUDGET_ALLOCATION", amount: budget, campaignId: camp.id, note: `Alokasi ke ${camp.name}`, actor });
    });
    let spent = 0;
    for (let d = 28; d >= 2; d -= 2) {
      const spend = Math.min(rnd(40, 90) * 1000, budget - spent);
      if (spend <= 0) break;
      spent += spend;
      const impressions = rnd(4000, 12000);
      const clicks = Math.round(impressions * (rnd(8, 25) / 1000));
      await prisma.adReport.create({
        data: { campaignId: camp.id, reportDate: daysAgo(d), impressions, reach: Math.round(impressions * 0.7), clicks, spend, leads: rnd(0, 6), conversions: rnd(0, 2), revenue: rnd(0, 2) * 1_000_000 },
      });
      await prisma.$transaction(async (tx) => {
        await postLedger(tx, { affiliateId: aff.id, productId: bdk.id, type: "AD_SPEND", amount: spend, campaignId: camp.id, note: `Spend laporan ${daysAgo(d).toISOString().slice(0, 10)}`, actor });
      });
    }
  }

  // Event + tiket
  const ev = await prisma.event.create({
    data: {
      name: "Seminar Bisnis di Korea — Bandung", slug: "seminar-bdk-bandung", category: "SEMINAR_OFFLINE",
      description: "Seminar peluang bisnis dan kerja di Korea Selatan.", startAt: daysAgo(-20), endAt: new Date(daysAgo(-20).getTime() + 4 * 3600_000),
      location: "Hotel Horison, Bandung", capacity: 300, status: "PUBLISHED", publishedAt: daysAgo(10),
    },
  });
  await prisma.event.create({
    data: { name: "Webinar Persiapan Kerja di Korea", slug: "webinar-persiapan-korea", category: "WEBINAR", startAt: daysAgo(-7), location: "Zoom", capacity: 500, status: "PUBLISHED", publishedAt: daysAgo(5) },
  });
  await prisma.ticketType.create({ data: { eventId: ev.id, name: "Reguler", normalPrice: 100_000, affiliatePrice: 70_000, stock: 300 } });

  // Business presentation
  const bp = await prisma.bpSchedule.create({ data: { title: "Business Presentation BDK — Batch Desember", startAt: daysAgo(-3), isOnline: true, meetingUrl: "https://zoom.us/j/000000", officer: "Tim KAT SM", capacity: 50 } });
  for (const n of NAMES.slice(0, 5)) {
    await prisma.bpBooking.create({ data: { scheduleId: bp.id, name: n, whatsapp: `62813${rnd(10000000, 99999999)}`, affiliateId: pick(active).id, status: pick(["BOOKED", "CONFIRMED"]) } });
  }

  await prisma.notification.create({ data: { type: "AFFILIATE_NEW", title: "Pendaftaran affiliate baru", message: `${affiliates[10].name} mendaftar sebagai affiliate.`, link: `/admin/affiliates/${affiliates[10].id}` } });
  console.log(`✔ Data demo: ${affiliates.length} affiliate, ${leadCount} leads.`);
}

seedCore()
  .then(() => (process.env.SEED_DEMO === "1" ? seedDemo() : undefined))
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
