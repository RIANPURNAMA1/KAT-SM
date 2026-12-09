import { NextResponse } from "next/server";
import { AFFILIATE_COOKIE } from "@/lib/affiliate-session";

export async function POST(req: Request) {
  const res = NextResponse.redirect(new URL("/login", req.url), 303);
  res.cookies.delete(AFFILIATE_COOKIE);
  return res;
}
