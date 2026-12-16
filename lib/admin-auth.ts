import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

export const ADMIN_COOKIE_NAME = "ai_saju_admin";
export const ADMIN_SESSION_MAX_AGE_SECONDS = 60 * 60 * 12; // 12시간

export function isAdminConfigured() {
  return Boolean(process.env.ADMIN_PASSWORD?.trim());
}

function getAdminPassword() {
  return process.env.ADMIN_PASSWORD?.trim() || "";
}

function getSigningSecret() {
  const extra = process.env.ADMIN_SESSION_SECRET?.trim() || "";
  // 비밀번호가 바뀌면 기존 세션 쿠키도 자동으로 무효가 되도록 비밀번호를 섞습니다.
  return createHash("sha256")
    .update(`ai-saju-admin-session:${getAdminPassword()}:${extra}`)
    .digest("hex");
}

function sign(payload: string) {
  return createHmac("sha256", getSigningSecret()).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string) {
  const bufferA = Buffer.from(a);
  const bufferB = Buffer.from(b);

  if (bufferA.length !== bufferB.length) return false;

  return timingSafeEqual(bufferA, bufferB);
}

export function verifyAdminPassword(input: unknown) {
  if (typeof input !== "string") return false;

  const expected = getAdminPassword();
  if (!expected) return false;

  return safeEqual(input, expected);
}

export function createAdminSessionToken() {
  if (!isAdminConfigured()) return null;

  const expiresAt = Math.floor(Date.now() / 1000) + ADMIN_SESSION_MAX_AGE_SECONDS;
  const payload = `v1.${expiresAt}`;

  return `${payload}.${sign(payload)}`;
}

export function verifyAdminSessionToken(token: unknown) {
  if (typeof token !== "string" || !token) return false;
  if (!isAdminConfigured()) return false;

  const parts = token.split(".");
  if (parts.length !== 3) return false;

  const [version, expiresAtRaw, signature] = parts;
  if (version !== "v1") return false;

  const expiresAt = Number(expiresAtRaw);
  if (!Number.isFinite(expiresAt)) return false;
  if (expiresAt <= Math.floor(Date.now() / 1000)) return false;

  return safeEqual(signature, sign(`v1.${expiresAtRaw}`));
}

export function readCookie(request: Request, name: string) {
  const header = request.headers.get("cookie");
  if (!header) return null;

  for (const part of header.split(";")) {
    const trimmed = part.trim();
    const index = trimmed.indexOf("=");

    if (index === -1) continue;

    if (trimmed.slice(0, index) === name) {
      return decodeURIComponent(trimmed.slice(index + 1));
    }
  }

  return null;
}

export function isAdminRequestAuthorized(request: Request) {
  return verifyAdminSessionToken(readCookie(request, ADMIN_COOKIE_NAME));
}

const NOT_CONFIGURED_MESSAGE =
  "관리자 기능이 잠겨 있습니다. 서버 환경변수 ADMIN_PASSWORD를 설정한 뒤 다시 시도해 주세요.";

const UNAUTHORIZED_MESSAGE = "관리자 로그인이 필요합니다. /admin에서 비밀번호를 입력해 주세요.";

/**
 * 관리자 전용 API 앞단에서 호출합니다.
 * 관리자 비밀번호가 설정되지 않은 경우에도 관리자 API는 실행되지 않습니다.
 */
export function guardAdminRequest(request: Request) {
  if (!isAdminConfigured()) {
    return NextResponse.json(
      { error: NOT_CONFIGURED_MESSAGE, code: "ADMIN_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  if (!isAdminRequestAuthorized(request)) {
    return NextResponse.json(
      { error: UNAUTHORIZED_MESSAGE, code: "ADMIN_UNAUTHORIZED" },
      { status: 401 }
    );
  }

  return null;
}

export const ADMIN_MESSAGES = {
  notConfigured: NOT_CONFIGURED_MESSAGE,
  unauthorized: UNAUTHORIZED_MESSAGE,
};
