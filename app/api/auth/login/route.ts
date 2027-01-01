import { NextResponse } from "next/server";
import { getClientIp, rateLimit, tooManyRequestsResponse } from "@/lib/rate-limit";
import { verifyMemberCredentials } from "@/lib/members";
import { normalizeEmail, toMemberPublic } from "@/lib/member-types";
import {
  createMemberSessionToken,
  isMemberSessionConfigured,
  memberCookieOptions,
} from "@/lib/member-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function jsonError(message: string, status = 400, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ error: message, ...extra }, { status, headers: NO_STORE_HEADERS });
}

/**
 * POST /api/auth/login
 * body: { email, password }
 */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const ipLimit = rateLimit(`member-login:${ip}`, 10, 10 * 60 * 1000);
  if (!ipLimit.allowed) {
    return tooManyRequestsResponse(
      ipLimit.retryAfterSeconds,
      "로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요."
    );
  }

  if (!isMemberSessionConfigured()) {
    return jsonError(
      "회원 세션 설정이 아직 준비되지 않았습니다. 서버에 SESSION_SECRET 또는 ADMIN_PASSWORD 환경변수를 설정해 주세요.",
      503
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return jsonError("요청 형식이 올바르지 않습니다.");
  }

  const data = body as Record<string, unknown>;
  const email = normalizeEmail(text(data.email));
  const password = typeof data.password === "string" ? data.password : "";

  if (!email || !password) {
    return jsonError("이메일과 비밀번호를 입력해주세요.");
  }

  const emailLimit = rateLimit(`member-login:email:${email}`, 10, 10 * 60 * 1000);
  if (!emailLimit.allowed) {
    return tooManyRequestsResponse(
      emailLimit.retryAfterSeconds,
      "해당 이메일의 로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요."
    );
  }

  try {
    const result = await verifyMemberCredentials(email, password);

    if (!result.ok) {
      if (result.reason === "banned") {
        return jsonError(
          "계정 이용이 정지되었습니다. 문의가 필요하시면 고객 문의를 이용해 주세요.",
          403,
          { code: "ACCOUNT_BANNED" }
        );
      }
      if (result.reason === "withdrawn") {
        return jsonError("탈퇴한 계정입니다.", 401);
      }
      return jsonError("이메일 또는 비밀번호가 올바르지 않습니다.", 401);
    }

    const member = result.member;
    const token = createMemberSessionToken(member.id, member.sessionVersion);
    if (!token) {
      return jsonError("세션을 만들 수 없습니다. 잠시 후 다시 시도해 주세요.", 500);
    }

    console.log("[member] login", JSON.stringify({ id: member.id }));

    const response = NextResponse.json(
      { ok: true, member: toMemberPublic(member) },
      { headers: NO_STORE_HEADERS }
    );
    response.cookies.set({ ...memberCookieOptions(), value: token });
    return response;
  } catch (error) {
    console.error("member login error", error);
    return jsonError("로그인 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.", 500);
  }
}
