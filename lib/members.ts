import "server-only";

import { randomBytes } from "node:crypto";
import { listJson, readJson, writeJson } from "@/lib/store";
import { hashSecret, verifySecret } from "@/lib/password";
import {
  CONSENT_VERSION,
  normalizeEmail,
  toMemberPublic,
  type Member,
  type MemberConsents,
  type MemberPublic,
} from "@/lib/member-types";

/**
 * 회원 저장소.
 * 주문·설정·문의와 같은 공용 store(lib/store.ts)를 사용합니다.
 * (프로덕션: Vercel Blob 또는 Upstash Redis, 로컬: 메모리)
 */

export const MEMBER_PREFIX = "members";

function memberKey(id: string) {
  return `${MEMBER_PREFIX}/${id}`;
}

function fallbackConsents(createdAt: string): MemberConsents {
  return {
    terms: { version: CONSENT_VERSION, agreedAt: createdAt },
    privacy: { version: CONSENT_VERSION, agreedAt: createdAt },
    age14: { version: CONSENT_VERSION, agreedAt: createdAt },
    marketing: { version: CONSENT_VERSION, agreed: false, agreedAt: null },
  };
}

function cleanMember(raw: Member): Member {
  const createdAt = typeof raw.createdAt === "string" ? raw.createdAt : "";
  const consentsRaw = (raw as Partial<Member>).consents;

  const consents: MemberConsents =
    consentsRaw && typeof consentsRaw === "object"
      ? {
          terms: {
            version: consentsRaw.terms?.version || CONSENT_VERSION,
            agreedAt: consentsRaw.terms?.agreedAt || createdAt,
          },
          privacy: {
            version: consentsRaw.privacy?.version || CONSENT_VERSION,
            agreedAt: consentsRaw.privacy?.agreedAt || createdAt,
          },
          age14: {
            version: consentsRaw.age14?.version || CONSENT_VERSION,
            agreedAt: consentsRaw.age14?.agreedAt || createdAt,
          },
          marketing: {
            version: consentsRaw.marketing?.version || CONSENT_VERSION,
            agreed: consentsRaw.marketing?.agreed === true,
            agreedAt: consentsRaw.marketing?.agreedAt || null,
          },
        }
      : fallbackConsents(createdAt);

  return {
    id: raw.id,
    email: normalizeEmail(raw.email || ""),
    name: typeof raw.name === "string" ? raw.name : "",
    contact: typeof raw.contact === "string" ? raw.contact : "",
    passwordHash: typeof raw.passwordHash === "string" ? raw.passwordHash : "",
    consents,
    sessionVersion: Number.isFinite(Number(raw.sessionVersion))
      ? Math.max(1, Math.floor(Number(raw.sessionVersion)))
      : 1,
    banned: raw.banned === true,
    banReason: typeof raw.banReason === "string" ? raw.banReason : undefined,
    bannedAt: typeof raw.bannedAt === "string" ? raw.bannedAt : undefined,
    withdrawnAt: typeof raw.withdrawnAt === "string" ? raw.withdrawnAt : undefined,
    createdAt,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : createdAt,
  };
}

async function createMemberId(): Promise<string> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const id = `MBR-${randomBytes(5).toString("hex").toUpperCase()}`;
    const existing = await readJson<Member>(memberKey(id));
    if (!existing) return id;
  }
  return `MBR-${randomBytes(8).toString("hex").toUpperCase()}`;
}

export async function listMembers(): Promise<Member[]> {
  const items = await listJson<Member>(MEMBER_PREFIX);
  return items
    .map((item) => item.value)
    .filter((member): member is Member => Boolean(member?.id && member?.email))
    .map(cleanMember)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function getMember(id: string): Promise<Member | null> {
  const cleaned = (id || "").trim();
  if (!cleaned || !/^[A-Za-z0-9-]{6,60}$/.test(cleaned)) return null;
  const raw = await readJson<Member>(memberKey(cleaned));
  return raw ? cleanMember(raw) : null;
}

export async function findMemberByEmail(email: string): Promise<Member | null> {
  const target = normalizeEmail(email);
  if (!target) return null;

  const members = await listMembers();
  return members.find((member) => member.email === target) ?? null;
}

export type SignupInput = {
  email: string;
  password: string;
  name: string;
  contact: string;
  consents: MemberConsents;
};

export async function createMember(
  input: SignupInput
): Promise<
  | { ok: true; member: Member }
  | { ok: false; reason: "duplicate" | "banned" | "failed"; member?: Member }
> {
  const email = normalizeEmail(input.email);
  const existing = await findMemberByEmail(email);
  if (existing) {
    if (existing.banned) return { ok: false, reason: "banned", member: existing };
    return { ok: false, reason: "duplicate", member: existing };
  }

  const now = new Date().toISOString();
  const id = await createMemberId();

  const member: Member = {
    id,
    email,
    name: input.name.trim(),
    contact: input.contact.trim(),
    passwordHash: hashSecret(input.password),
    consents: input.consents,
    sessionVersion: 1,
    banned: false,
    createdAt: now,
    updatedAt: now,
  };

  const ok = await writeJson(memberKey(id), member);
  if (!ok) return { ok: false, reason: "failed" };

  return { ok: true, member };
}

export type CredentialResult =
  | { ok: true; member: Member }
  | { ok: false; reason: "invalid" | "banned" | "withdrawn" };

export async function verifyMemberCredentials(
  email: string,
  password: string
): Promise<CredentialResult> {
  const member = await findMemberByEmail(email);
  if (!member || !member.passwordHash) return { ok: false, reason: "invalid" };
  if (!verifySecret(password, member.passwordHash)) return { ok: false, reason: "invalid" };
  if (member.banned) return { ok: false, reason: "banned" };
  if (member.withdrawnAt) return { ok: false, reason: "withdrawn" };
  return { ok: true, member };
}

export async function saveMember(member: Member): Promise<Member | null> {
  const next: Member = { ...cleanMember(member), updatedAt: new Date().toISOString() };
  const ok = await writeJson(memberKey(next.id), next);
  return ok ? next : null;
}

/** 영구 정지(Ban) — 세션 버전 증가로 기존 쿠키 즉시 무효화 */
export async function banMember(id: string, reason: string): Promise<Member | null> {
  const member = await getMember(id);
  if (!member) return null;
  const now = new Date().toISOString();
  return saveMember({
    ...member,
    banned: true,
    banReason: reason.trim().slice(0, 300) || "운영 정책 위반",
    bannedAt: now,
    sessionVersion: member.sessionVersion + 1,
  });
}

/** 정지 해제 — 세션 버전은 유지(정지 중 발급됐을 수 있는 쿠키도 계속 무효) */
export async function unbanMember(id: string): Promise<Member | null> {
  const member = await getMember(id);
  if (!member) return null;
  return saveMember({
    ...member,
    banned: false,
    banReason: undefined,
    bannedAt: undefined,
    sessionVersion: member.sessionVersion + 1,
  });
}

/**
 * 회원 탈퇴/개인정보 파기.
 * 주문 통계(주문 문서의 userId·금액·상태)는 법적 보존을 위해 그대로 두고,
 * 회원 문서의 이름·연락처·이메일·비밀번호 해시를 익명화합니다.
 */
export async function withdrawMember(id: string): Promise<Member | null> {
  const member = await getMember(id);
  if (!member) return null;
  const now = new Date().toISOString();
  return saveMember({
    ...member,
    email: `withdrawn-${member.id.toLowerCase()}@deleted.local`,
    name: "탈퇴회원",
    contact: "",
    passwordHash: "",
    banned: false,
    banReason: undefined,
    bannedAt: undefined,
    withdrawnAt: now,
    sessionVersion: member.sessionVersion + 1,
  });
}

export { toMemberPublic };
export type { Member, MemberPublic };
