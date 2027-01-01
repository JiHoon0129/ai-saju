import { NextResponse } from "next/server";
import { guardAdminRequest } from "@/lib/admin-auth";
import { listAudit } from "@/lib/audit";
import { getStoreBackend } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/admin/audit?limit=50 — 관리자 감사 로그 최근 기록 */
export async function GET(request: Request) {
  const guard = guardAdminRequest(request);
  if (guard) return guard;

  try {
    const url = new URL(request.url);
    const limitRaw = Number(url.searchParams.get("limit") || "50");
    const limit = Number.isFinite(limitRaw) ? limitRaw : 50;

    const entries = await listAudit(limit);

    return NextResponse.json(
      { ok: true, entries, storage: getStoreBackend() },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("admin audit list error", error);
    return NextResponse.json(
      { error: "감사 로그를 불러오지 못했습니다." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
