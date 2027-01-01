import { NextResponse } from "next/server";
import { getClientIp, rateLimit, tooManyRequestsResponse } from "@/lib/rate-limit";
import { createMember } from "@/lib/members";
import {
  CONSENT_VERSION,
  isValidEmail,
  normalizeEmail,
  toMemberPublic,
} from "@/lib/member-types";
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
 * POST /api/auth/signup
 * body: { email, password, name, contact, termsAgree, privacyAgree, age14Agree, marketingAgree }
 */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const ipLimit = rateLimit(`member-signup:${ip}`, 5, 10 * 60 * 1000);
  if (!ipLimit.allowed) {
    return tooManyRequestsResponse(
      ipLimit.retryAfterSeconds,
      "회원가입 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요."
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

  // honeypot
  if (text(data.website)) {
    return jsonError("요청을 처리할 수 없습니다.");
  }

  const email = normalizeEmail(text(data.email));
  const password = typeof data.password === "string" ? data.password : "";
  const name = text(data.name);
  const contact = text(data.contact);
  const termsAgree = data.termsAgree === true;
  const privacyAgree = data.privacyAgree === true;
  const age14Agree = data.age14Agree === true;
  const marketingAgree = data.marketingAgree === true;

  if (!email || !isValidEmail(email)) return jsonError("이메일 형식을 확인해주세요.");
  if (email.length > 120) return jsonError("이메일이 너무 깁니다.");
  if (password.length < 8) return jsonError("비밀번호는 8자 이상으로 설정해주세요.");
  if (password.length > 100) return jsonError("비밀번호는 100자 이내로 설정해주세요.");
  if (!name) return jsonError("이름을 입력해주세요.");
  if (Array.from(name).length > 30) return jsonError("이름은 30자 이내로 입력해주세요.");
  if (contact.length > 30) return jsonError("연락처가 너무 깁니다.");

  if (!termsAgree) return jsonError("이용약관에 동의해주세요.");
  if (!privacyAgree) return jsonError("개인정보 수집·이용에 동의해주세요.");
  if (!age14Agree) return jsonError("만 14세 이상 확인에 동의해주세요.");

  // 이메일 기준 시도 제한 (IP 우회 대비)
  const emailLimit = rateLimit(`member-signup:email:${email}`, 5, 60 * 60 * 1000);
  if (!emailLimit.allowed) {
    return tooManyRequestsResponse(
      emailLimit.retryAfterSeconds,
      "해당 이메일로의 가입 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요."
    );
  }

  const now = new Date().toISOString();

  try {
    const result = await createMember({
      email,
      password,
      name,
      contact,
      consents: {
        terms: { version: CONSENT_VERSION, agreedAt: now },
        privacy: { version: CONSENT_VERSION, agreedAt: now },
        age14: { version: CONSENT_VERSION, agreedAt: now },
        marketing: {
          version: CONSENT_VERSION,
          agreed: marketingAgree,
          agreedAt: marketingAgree ? now : null,
        },
      },
    });

    if (!result.ok) {
      if (result.reason === "banned") {
        return jsonError("이용이 정지된 이메일입니다. 재가입할 수 없습니다.", 403, {
          code: "ACCOUNT_BANNED",
        });
      }
      if (result.reason === "duplicate") {
        return jsonError("이미 가입된 이메일입니다. 로그인해 주세요.", 409);
      }
      return jsonError("회원가입 처리에 실패했습니다. 잠시 후 다시 시도해 주세요.", 500);
    }

    const token = createMemberSessionToken(result.member.id, result.member.sessionVersion);
    if (!token) {
      return jsonError("세션을 만들 수 없습니다. 잠시 후 다시 시도해 주세요.", 500);
    }

    console.log("[member] signup", JSON.stringify({ id: result.member.id }));

    const response = NextResponse.json(
      {
        ok: true,
        member: toMemberPublic(result.member),
        message: "회원가입이 완료되었습니다.",
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );
    response.cookies.set({ ...memberCookieOptions(), value: token });
    return response;
  } catch (error) {
    console.error("member signup error", error);
    return jsonError("회원가입 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.", 500);
  }
}
