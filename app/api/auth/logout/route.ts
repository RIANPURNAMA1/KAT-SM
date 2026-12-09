import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";
import { getCurrentAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";

export async function POST(req: Request) {
  const admin = await getCurrentAdmin();
  if (admin) await audit(admin, "LOGOUT", "auth", admin.id);
  const res = NextResponse.redirect(new URL("/login", req.url), 303);
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
