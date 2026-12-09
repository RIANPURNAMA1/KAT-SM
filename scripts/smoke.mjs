import fs from "node:fs";
import { SignJWT } from "jose";
const env = Object.fromEntries(fs.readFileSync(".env","utf8").split(/\r?\n/).filter(l=>l.includes("=")&&!l.startsWith("#")).map(l=>{const i=l.indexOf("=");return [l.slice(0,i),l.slice(i+1).replace(/^"|"$/g,"")]}));
const tok = await new SignJWT({ sub: "1" }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("1h").sign(new TextEncoder().encode(env.AUTH_SECRET));
const paths=["/admin","/admin/affiliates","/admin/affiliates/1","/admin/products","/admin/tracking","/admin/leads","/admin/leads/85","/admin/sales","/admin/sales/1","/admin/payments","/admin/commissions","/admin/wallets","/admin/wallets/1","/admin/events","/admin/events/1","/admin/events/new","/admin/tickets","/admin/tickets?tab=report","/admin/presentations","/admin/presentations/1","/admin/landing-pages","/admin/landing-pages/new","/admin/ads","/admin/ads/1","/admin/reports","/admin/reports?tab=wallet&period=all","/admin/reports?tab=ticket&period=all","/admin/notifications","/admin/users","/admin/users?tab=roles","/admin/audit","/admin/settings","/admin/profile","/admin/help","/admin/search?q=andi","/daftar-affiliate","/tiket/seminar-bdk-bandung","/bayar/ORD-261207-MCD3A","/api/export/sales?period=all","/admin/leads/export"];
for (const p of paths) {
  const r = await fetch("http://localhost:3100"+p, { headers: { cookie: "katsm_session="+tok }, redirect: "manual" });
  const t = await r.text();
  const err = /Unhandled Runtime Error|Internal Server Error|"digest"|NEXT_HTTP_ERROR/.test(t);
  console.log(r.status, err ? "ERR" : "ok ", p, r.status>=300&&r.status<400 ? "-> "+r.headers.get("location") : "");
}
