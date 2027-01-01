import { NextResponse } from "next/server";
import { guardAdminRequest } from "@/lib/admin-auth";
import {
  countInquiries,
  deleteInquiry,
  getInquiry,
  isInquiryStatusFilter,
  listInquiries,
  toAdminInquiryView,
  updateInquiry,
} from "@/lib/inquiries";
import { isInquiryStatus } from "@/lib/inquiry-types";
import { getStoreBackend } from "@/lib/store";
import { appendAudit } from "@/lib/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

/**
 * 관리자 문의 관리 API (기존 /admin 로그인 세션 재사용)
 * - GET    /api/admin/inquiries?status=all|received|answered
 * - PATCH  /api/admin/inquiries  { id, answer?, status? }
 * - DELETE /api/admin/inquiries?id=INQ-...
 */
export async function GET(request: Request) {
  const guard = guardAdminRequest(request);
  if (guard) return guard;

  try {
    const url = new URL(request.url);
    const statusParam = url.searchParams.get("status") ?? "all";
    const status = isInquiryStatusFilter(statusParam) ? statusParam : "all";

    const inquiries = await listInquiries();
    const counts = countInquiries(inquiries);

    const filtered =
      status === "all" ? inquiries : inquiries.filter((item) => item.status === status);

    return NextResponse.json(
      {
        ok: true,
        inquiries: filtered.map(toAdminInquiryView),
        counts,
        storage: getStoreBackend(),
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("admin inquiries list error", error);
    return NextResponse.json(
      { error: "문의 목록을 불러오지 못했습니다." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PATCH(request: Request) {
  const guard = guardAdminRequest(request);
  if (guard) return guard;

  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  if (!id) {
    return NextResponse.json(
      { error: "문의 번호가 필요합니다." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const current = await getInquiry(id);
  if (!current) {
    return NextResponse.json(
      { error: "해당 문의를 찾을 수 없습니다." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  const patch: {
    answer?: string;
    status?: "received" | "answered";
    answeredAt?: string;
  } = {};

  if (typeof body?.answer === "string") {
    const answer = body.answer.trim();
    if (answer.length > 5000) {
      return NextResponse.json(
        { error: "답변은 5000자 이내로 입력해주세요." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    patch.answer = answer;
  }

  if (body?.status !== undefined) {
    if (!isInquiryStatus(body.status)) {
      return NextResponse.json(
        { error: "상태 값이 올바르지 않습니다." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    patch.status = body.status;
    if (body.status === "received") {
      patch.answeredAt = undefined;
    }
  } else if (patch.answer !== undefined) {
    // 답변 내용을 저장하면 자동으로 '답변완료', 비우면 '접수'로 돌아갑니다.
    patch.status = patch.answer ? "answered" : "received";
  }

  const updated = await updateInquiry(id, patch);
  if (!updated) {
    return NextResponse.json(
      { error: "문의 저장에 실패했습니다." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  console.log("[admin inquiry] update", JSON.stringify({ id, status: updated.status }));

  await appendAudit({
    action: typeof body?.answer === "string" ? "inquiry.answer" : "inquiry.status",
    target: id,
    targetType: "inquiry",
    reason:
      typeof body?.answer === "string"
        ? `답변 저장 (상태: ${updated.status})`
        : `상태 변경 → ${updated.status}`,
  });

  return NextResponse.json(
    { ok: true, inquiry: toAdminInquiryView(updated) },
    { headers: NO_STORE_HEADERS }
  );
}

export async function DELETE(request: Request) {
  const guard = guardAdminRequest(request);
  if (guard) return guard;

  let id = new URL(request.url).searchParams.get("id")?.trim() || "";

  if (!id) {
    const body = await request.json().catch(() => null);
    id = typeof body?.id === "string" ? body.id.trim() : "";
  }

  if (!id) {
    return NextResponse.json(
      { error: "문의 번호가 필요합니다." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const ok = await deleteInquiry(id);
  if (!ok) {
    return NextResponse.json(
      { error: "해당 문의를 찾을 수 없거나 삭제하지 못했습니다." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  console.log("[admin inquiry] delete", JSON.stringify({ id }));

  await appendAudit({
    action: "inquiry.delete",
    target: id,
    targetType: "inquiry",
    reason: "관리자 문의 삭제",
  });

  return NextResponse.json({ ok: true, id }, { headers: NO_STORE_HEADERS });
}
