import "server-only";

import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/**
 * 비밀번호를 scrypt + 랜덤 salt 로 해시합니다. (평문 저장 금지)
 * 저장 형식: scrypt$<saltHex>$<hashHex>
 */
export function hashSecret(secret: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(secret, salt, 32).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifySecret(secret: string, stored: string): boolean {
  try {
    const parts = (stored || "").split("$");
    if (parts.length !== 3 || parts[0] !== "scrypt") return false;

    const [, salt, hashHex] = parts;
    if (!salt || !hashHex || hashHex.length % 2 !== 0) return false;

    const expected = Buffer.from(hashHex, "hex");
    const actual = scryptSync(secret, salt, expected.length);
    if (expected.length !== actual.length) return false;

    return timingSafeEqual(expected, actual);
  } catch (error) {
    console.error("secret verify error", error);
    return false;
  }
}
