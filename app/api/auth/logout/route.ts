import { NextResponse } from "next/server";
import { memberCookieOptions } from "@/lib/member-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function clearSession() {
  const response = NextResponse.json(
    { ok: true, authenticated: false },
    { headers: { "Cache-Control": "no-store" } }
  );
  response.cookies.set({ ...memberCookieOptions(), value: "", maxAge: 0 });
  return response;
}

export async function POST() {
  return clearSession();
}

export async function DELETE() {
  return clearSession();
}
