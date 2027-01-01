import { NextResponse } from "next/server";
import { getClientIp, rateLimit, tooManyRequestsResponse } from "@/lib/rate-limit";
import { bannedResponse, loginRequiredResponse, resolveMemberFromRequest } from "@/lib/member-guard";
import { verifySecret } from "@/lib/password";
import { purgeMember } from "@/lib/member-purge";
import { memberCookieOptions } from "@/lib/member-auth";
import { appendAudit } from "@/lib/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE_HEADERS });
}

/**
 * POST /api/auth/withdraw
 * body: { password, confirm: "탈퇴" }
 * 본인 비밀번호 확인 후 탈퇴·개인정보 파기를 진행하고 세션 쿠키를 삭제합니다.
 */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = rateLimit(`member-withdraw:${ip}`, 5, 10 * 60 * 1000);
  if (!limit.allowed) {
    return tooManyRequestsResponse(
      limit.retryAfterSeconds,
      "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요."
    );
  }

  const resolution = await resolveMemberFromRequest(request);
  if (resolution.status === "banned") return bannedResponse();
  if (resolution.status !== "ok") return loginRequiredResponse();

  const body = await request.json().catch(() => null);
  const password = typeof body?.password === "string" ? body.password : "";
  const confirm = typeof body?.confirm === "string" ? body.confirm.trim() : "";

  if (confirm !== "탈퇴") {
    return jsonError("확인 칸에 '탈퇴'를 정확히 입력해주세요.");
  }
  if (!password) return jsonError("비밀번호를 입력해주세요.");

  const member = resolution.member;
  if (!verifySecret(password, member.passwordHash)) {
    return jsonError("비밀번호가 올바르지 않습니다.", 401);
  }

  const withdrawn = await purgeMember(member.id);
  if (!withdrawn) return jsonError("탈퇴 처리에 실패했습니다. 잠시 후 다시 시도해 주세요.", 500);

  console.log("[member] withdraw", JSON.stringify({ id: member.id }));

  await appendAudit({
    action: "member.withdraw",
    target: member.id,
    targetType: "member",
    reason: "회원 본인 탈퇴 요청",
  });

  const response = NextResponse.json(
    {
      ok: true,
      message: "회원 탈퇴 및 개인정보 파기가 완료되었습니다.",
    },
    { headers: NO_STORE_HEADERS }
  );
  response.cookies.set({ ...memberCookieOptions(), value: "", maxAge: 0 });
  return response;
}
