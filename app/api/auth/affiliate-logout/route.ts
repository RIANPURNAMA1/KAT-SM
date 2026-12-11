import { NextResponse } from "next/server";
import { AFFILIATE_COOKIE } from "@/lib/affiliate-session";

export async function POST(req: Request) {
  // Redirect relatif: di balik proxy, req.url berisi host internal (localhost:3100).
  const res = new NextResponse(null, { status: 303, headers: { Location: "/login" } });
  res.cookies.delete(AFFILIATE_COOKIE);
  return res;
}
