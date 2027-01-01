import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { readCookie } from "@/lib/admin-auth";

export const MEMBER_COOKIE_NAME = "ai_saju_session";
export const MEMBER_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30일

function env(name: string) {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

/**
 * 세션 서명 시크릿.
 * 1) SESSION_SECRET 이 있으면 우선 사용
 * 2) 없으면 기존 ADMIN_PASSWORD(와 ADMIN_SESSION_SECRET)에서 파생
 * 둘 다 없으면 회원 세션을 만들 수 없습니다. (하드코딩 시크릿 없음)
 */
function getSessionSigningSecret() {
  const direct = env("SESSION_SECRET");
  if (direct) return direct;

  const adminPassword = env("ADMIN_PASSWORD");
  if (!adminPassword) return "";

  const extra = env("ADMIN_SESSION_SECRET");
  return createHash("sha256")
    .update(`ai-saju-member-session:${adminPassword}:${extra}`)
    .digest("hex");
}

export function isMemberSessionConfigured() {
  return Boolean(getSessionSigningSecret());
}

function sign(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string) {
  const bufferA = Buffer.from(a);
  const bufferB = Buffer.from(b);
  if (bufferA.length !== bufferB.length) return false;
  return timingSafeEqual(bufferA, bufferB);
}

export type MemberSession = {
  memberId: string;
  sessionVersion: number;
};

export function createMemberSessionToken(
  memberId: string,
  sessionVersion: number
): string | null {
  const secret = getSessionSigningSecret();
  if (!secret || !memberId) return null;

  const expiresAt = Math.floor(Date.now() / 1000) + MEMBER_SESSION_MAX_AGE_SECONDS;
  const payload = `v2.${memberId}.${sessionVersion}.${expiresAt}`;
  return `${payload}.${sign(payload, secret)}`;
}

export function verifyMemberSessionToken(token: unknown): MemberSession | null {
  if (typeof token !== "string" || !token) return null;

  const secret = getSessionSigningSecret();
  if (!secret) return null;

  const parts = token.split(".");
  if (parts.length !== 5) return null;

  const [version, memberId, sessionVersionRaw, expiresAtRaw, signature] = parts;
  if (version !== "v2" || !memberId) return null;

  const sessionVersion = Number(sessionVersionRaw);
  const expiresAt = Number(expiresAtRaw);
  if (!Number.isFinite(sessionVersion) || !Number.isFinite(expiresAt)) return null;
  if (expiresAt <= Math.floor(Date.now() / 1000)) return null;

  if (!safeEqual(signature, sign(`v2.${memberId}.${sessionVersionRaw}.${expiresAtRaw}`, secret))) {
    return null;
  }

  return { memberId, sessionVersion };
}

export function getMemberSessionFromRequest(request: Request): MemberSession | null {
  return verifyMemberSessionToken(readCookie(request, MEMBER_COOKIE_NAME));
}

export function memberCookieOptions() {
  return {
    name: MEMBER_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MEMBER_SESSION_MAX_AGE_SECONDS,
  };
}
