import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";
import { getCurrentAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";

export async function POST(req: Request) {
  const admin = await getCurrentAdmin();
  if (admin) await audit(admin, "LOGOUT", "auth", admin.id);
  // Redirect relatif: di balik proxy, req.url berisi host internal (localhost:3100).
  const res = new NextResponse(null, { status: 303, headers: { Location: "/login" } });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
