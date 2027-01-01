import "server-only";

import { getMember, type Member } from "@/lib/members";
import { getMemberSessionFromRequest } from "@/lib/member-auth";
import { NextResponse } from "next/server";

export type MemberResolution =
  | { status: "ok"; member: Member }
  | { status: "none" }
  | { status: "banned"; member: Member }
  | { status: "withdrawn"; member: Member };

/**
 * 요청의 세션 쿠키를 검증하고 회원 상태까지 확인합니다.
 * - 세션 버전 불일치(밴 등으로 무효화된 쿠키) → none
 * - banned → banned (호출부에서 403 반환)
 */
export async function resolveMemberFromRequest(request: Request): Promise<MemberResolution> {
  const session = getMemberSessionFromRequest(request);
  if (!session) return { status: "none" };

  const member = await getMember(session.memberId);
  if (!member) return { status: "none" };
  // 밴/탈퇴는 세션 버전과 무관하게 먼저 확인해 403으로 명확히 알립니다.
  if (member.banned) return { status: "banned", member };
  if (member.withdrawnAt) return { status: "withdrawn", member };
  if (member.sessionVersion !== session.sessionVersion) return { status: "none" };

  return { status: "ok", member };
}

export function bannedResponse() {
  return NextResponse.json(
    {
      error: "계정 이용이 정지되었습니다. 문의가 필요하시면 고객 문의를 이용해 주세요.",
      code: "ACCOUNT_BANNED",
    },
    { status: 403, headers: { "Cache-Control": "no-store" } }
  );
}

export function loginRequiredResponse(message = "로그인이 필요합니다.") {
  return NextResponse.json(
    { error: message, code: "LOGIN_REQUIRED" },
    { status: 401, headers: { "Cache-Control": "no-store" } }
  );
}
