// 회원 타입·동의 버전 (서버·클라이언트 공용, 서버 전용 코드 없음)

export const CONSENT_VERSION = "2027-01-01";

export type ConsentRecord = {
  version: string;
  agreedAt: string;
};

export type MarketingConsent = {
  version: string;
  agreed: boolean;
  agreedAt: string | null;
};

export type MemberConsents = {
  terms: ConsentRecord;
  privacy: ConsentRecord;
  age14: ConsentRecord;
  marketing: MarketingConsent;
};

export type Member = {
  id: string;
  email: string; // 소문자 정규화 저장
  name: string;
  contact: string;
  passwordHash: string;
  consents: MemberConsents;
  /** 세션 버전: 밴/강제 로그아웃 시 증가 → 기존 쿠키 즉시 무효화 */
  sessionVersion: number;
  banned: boolean;
  banReason?: string;
  bannedAt?: string;
  /** 탈퇴(개인정보 파기) 시각. 값이 있으면 로그인 불가 */
  withdrawnAt?: string;
  createdAt: string;
  updatedAt: string;
};

/** 클라이언트에 내려도 되는 회원 정보 (passwordHash 절대 미포함) */
export type MemberPublic = {
  id: string;
  email: string;
  name: string;
  contact: string;
  createdAt: string;
};

export type MemberWithStats = MemberPublic & {
  orderCount: number;
  inquiryCount: number;
  banned: boolean;
  banReason: string;
  bannedAt: string | null;
  withdrawnAt: string | null;
  sessionVersion: number;
};

export function normalizeEmail(email: string) {
  return (email || "").trim().toLowerCase();
}

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function toMemberPublic(
  member: Pick<Member, "id" | "email" | "name" | "contact" | "createdAt">
): MemberPublic {
  return {
    id: member.id,
    email: member.email,
    name: member.name,
    contact: member.contact,
    createdAt: member.createdAt,
  };
}
