import { NextResponse } from "next/server";
import { getClientIp, rateLimit, tooManyRequestsResponse } from "@/lib/rate-limit";
import { bannedResponse, loginRequiredResponse, resolveMemberFromRequest } from "@/lib/member-guard";
import { verifySecret, hashSecret } from "@/lib/password";
import { saveMember } from "@/lib/members";
import { createMemberSessionToken, memberCookieOptions } from "@/lib/member-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE_HEADERS });
}

/**
 * POST /api/auth/password
 * body: { currentPassword, newPassword }
 * 현재 비밀번호를 확인한 뒤 새 비밀번호(scrypt+salt 해시)로 변경하고 세션을 갱신합니다.
 */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = rateLimit(`member-password:${ip}`, 8, 10 * 60 * 1000);
  if (!limit.allowed) {
    return tooManyRequestsResponse(
      limit.retryAfterSeconds,
      "비밀번호 변경 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요."
    );
  }

  const resolution = await resolveMemberFromRequest(request);
  if (resolution.status === "banned") return bannedResponse();
  if (resolution.status !== "ok") return loginRequiredResponse();

  const body = await request.json().catch(() => null);
  const currentPassword = typeof body?.currentPassword === "string" ? body.currentPassword : "";
  const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";

  if (!currentPassword) return jsonError("현재 비밀번호를 입력해주세요.");
  if (newPassword.length < 8) return jsonError("새 비밀번호는 8자 이상으로 설정해주세요.");
  if (newPassword.length > 100) return jsonError("새 비밀번호는 100자 이내로 설정해주세요.");
  if (currentPassword === newPassword) {
    return jsonError("현재 비밀번호와 다른 비밀번호를 입력해주세요.");
  }

  const member = resolution.member;
  if (!verifySecret(currentPassword, member.passwordHash)) {
    return jsonError("현재 비밀번호가 올바르지 않습니다.", 401);
  }

  const updated = await saveMember({
    ...member,
    passwordHash: hashSecret(newPassword),
    sessionVersion: member.sessionVersion + 1,
  });

  if (!updated) return jsonError("비밀번호 변경에 실패했습니다. 잠시 후 다시 시도해 주세요.", 500);

  const token = createMemberSessionToken(updated.id, updated.sessionVersion);
  const response = NextResponse.json(
    { ok: true, message: "비밀번호가 변경되었습니다." },
    { headers: NO_STORE_HEADERS }
  );
  if (token) response.cookies.set({ ...memberCookieOptions(), value: token });
  return response;
}
