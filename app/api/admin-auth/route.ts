import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_MAX_AGE_SECONDS,
  createAdminSessionToken,
  isAdminConfigured,
  isAdminRequestAuthorized,
  verifyAdminPassword,
} from "@/lib/admin-auth";
import { getClientIp, rateLimit, tooManyRequestsResponse } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authCookieOptions() {
  return {
    name: ADMIN_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
  };
}

export async function GET(request: Request) {
  return NextResponse.json({
    configured: isAdminConfigured(),
    authenticated: isAdminRequestAuthorized(request),
  });
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = rateLimit(`admin-auth:${ip}`, 8, 10 * 60 * 1000);

  if (!limit.allowed) {
    return tooManyRequestsResponse(
      limit.retryAfterSeconds,
      "로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요."
    );
  }

  if (!isAdminConfigured()) {
    return NextResponse.json(
      {
        error:
          "관리자 비밀번호가 설정되지 않았습니다. 서버 환경변수 ADMIN_PASSWORD를 설정해 주세요.",
        code: "ADMIN_NOT_CONFIGURED",
      },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => null);
  const password = typeof body?.password === "string" ? body.password : "";

  if (!verifyAdminPassword(password)) {
    return NextResponse.json(
      { error: "비밀번호가 올바르지 않습니다.", code: "ADMIN_PASSWORD_INVALID" },
      { status: 401 }
    );
  }

  const token = createAdminSessionToken();

  if (!token) {
    return NextResponse.json(
      { error: "관리자 세션을 만들 수 없습니다.", code: "ADMIN_SESSION_FAILED" },
      { status: 500 }
    );
  }

  const response = NextResponse.json({ success: true, authenticated: true });
  response.cookies.set({ ...authCookieOptions(), value: token });

  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ success: true, authenticated: false });
  response.cookies.set({ ...authCookieOptions(), value: "", maxAge: 0 });

  return response;
}
