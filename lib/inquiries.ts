import "server-only";

import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { deleteJson, listJson, readJson, writeJson } from "@/lib/store";
import { maskNameFirst } from "@/lib/masking";
import {
  INQUIRY_STATUS_LABELS,
  INQUIRY_TYPE_LABELS,
  type AdminInquiryView,
  type Inquiry,
  type InquiryStatus,
  type InquiryType,
  type PublicInquiryDetail,
  type PublicInquiryListItem,
} from "@/lib/inquiry-types";

/**
 * 고객 문의 저장소.
 * 주문·설정과 같은 공용 store(lib/store.ts)를 사용합니다.
 * (프로덕션: Vercel Blob 또는 Upstash Redis, 로컬: 메모리)
 */

export const INQUIRY_PREFIX = "inquiries";

function inquiryKey(id: string) {
  return `${INQUIRY_PREFIX}/${id}`;
}

/* ------------------------------------------------------------------ */
/* 비밀번호 해시 (scrypt, 평문 저장 금지)                              */
/* ------------------------------------------------------------------ */

export function hashInquiryPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 32).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyInquiryPassword(password: string, stored: string): boolean {
  try {
    const parts = (stored || "").split("$");
    if (parts.length !== 3 || parts[0] !== "scrypt") return false;

    const [, salt, hashHex] = parts;
    if (!salt || !hashHex || hashHex.length % 2 !== 0) return false;

    const expected = Buffer.from(hashHex, "hex");
    const actual = scryptSync(password, salt, expected.length);
    if (expected.length !== actual.length) return false;

    return timingSafeEqual(expected, actual);
  } catch (error) {
    console.error("inquiry password verify error", error);
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* ID 생성                                                             */
/* ------------------------------------------------------------------ */

function kstDateStamp(now = new Date()) {
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return [
    kst.getUTCFullYear(),
    String(kst.getUTCMonth() + 1).padStart(2, "0"),
    String(kst.getUTCDate()).padStart(2, "0"),
  ].join("");
}

async function createInquiryId(): Promise<string> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const id = `INQ-${kstDateStamp()}-${randomBytes(3).toString("hex").toUpperCase()}`;
    const existing = await readJson<Inquiry>(inquiryKey(id));
    if (!existing) return id;
  }
  return `INQ-${kstDateStamp()}-${randomBytes(5).toString("hex").toUpperCase()}`;
}

/* ------------------------------------------------------------------ */
/* CRUD                                                                */
/* ------------------------------------------------------------------ */

export type NewInquiryInput = {
  type: InquiryType;
  title: string;
  content: string;
  authorName: string;
  contact: string;
  email: string;
  orderNumber: string;
  isPublic: boolean;
  password: string;
  userId?: string;
};

export async function createInquiry(input: NewInquiryInput): Promise<Inquiry | null> {
  const now = new Date().toISOString();
  const id = await createInquiryId();

  const inquiry: Inquiry = {
    id,
    type: input.type,
    title: input.title,
    content: input.content,
    authorName: input.authorName,
    contact: input.contact,
    email: input.email,
    orderNumber: input.orderNumber,
    isPublic: input.isPublic,
    passwordHash: hashInquiryPassword(input.password),
    status: "received",
    answer: "",
    createdAt: now,
    updatedAt: now,
    userId: input.userId || undefined,
  };

  const ok = await writeJson(inquiryKey(id), inquiry);
  return ok ? inquiry : null;
}

export async function getInquiry(id: string): Promise<Inquiry | null> {
  const cleaned = (id || "").trim();
  if (!cleaned || !/^[A-Za-z0-9-]{6,60}$/.test(cleaned)) return null;
  return readJson<Inquiry>(inquiryKey(cleaned));
}

export async function listInquiries(): Promise<Inquiry[]> {
  const items = await listJson<Inquiry>(INQUIRY_PREFIX);

  return items
    .map((item) => item.value)
    .filter((inquiry): inquiry is Inquiry => Boolean(inquiry?.id && inquiry?.createdAt))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

function normalizeInquiry(raw: Inquiry): Inquiry {
  return {
    ...raw,
    type: raw.type in INQUIRY_TYPE_LABELS ? raw.type : "other",
    status: raw.status === "answered" ? "answered" : "received",
    title: typeof raw.title === "string" ? raw.title : "",
    content: typeof raw.content === "string" ? raw.content : "",
    authorName: typeof raw.authorName === "string" ? raw.authorName : "",
    contact: typeof raw.contact === "string" ? raw.contact : "",
    email: typeof raw.email === "string" ? raw.email : "",
    orderNumber: typeof raw.orderNumber === "string" ? raw.orderNumber : "",
    isPublic: raw.isPublic === true,
    answer: typeof raw.answer === "string" ? raw.answer : "",
    answeredAt: typeof raw.answeredAt === "string" ? raw.answeredAt : undefined,
    userId: typeof raw.userId === "string" ? raw.userId : undefined,
  };
}

export async function updateInquiry(
  id: string,
  patch: Partial<
    Pick<
      Inquiry,
      | "answer"
      | "status"
      | "answeredAt"
      | "title"
      | "content"
      | "type"
      | "isPublic"
      | "authorName"
      | "contact"
      | "email"
      | "orderNumber"
    >
  >
): Promise<Inquiry | null> {
  const current = await getInquiry(id);
  if (!current) return null;

  const now = new Date().toISOString();
  const next: Inquiry = normalizeInquiry({
    ...current,
    ...patch,
    id: current.id,
    createdAt: current.createdAt,
    updatedAt: now,
  });

  if (next.status === "answered" && !next.answeredAt) {
    next.answeredAt = now;
  }
  if (next.status === "received") {
    next.answeredAt = undefined;
  }

  const ok = await writeJson(inquiryKey(current.id), next);
  return ok ? next : null;
}

export async function deleteInquiry(id: string): Promise<boolean> {
  const current = await getInquiry(id);
  if (!current) return false;
  return deleteJson(inquiryKey(current.id));
}

/* ------------------------------------------------------------------ */
/* 공개/관리자 응답 변환                                               */
/* ------------------------------------------------------------------ */

export function toPublicInquiryListItem(inquiry: Inquiry): PublicInquiryListItem {
  const item = normalizeInquiry(inquiry);
  return {
    id: item.id,
    maskedName: maskNameFirst(item.authorName),
    type: item.type,
    typeLabel: INQUIRY_TYPE_LABELS[item.type],
    // 비공개 글은 제목조차 공개 목록에 내려주지 않습니다.
    title: item.isPublic ? item.title : null,
    isPublic: item.isPublic,
    status: item.status,
    statusLabel: INQUIRY_STATUS_LABELS[item.status],
    createdAt: item.createdAt,
  };
}

export function toPublicInquiryDetail(inquiry: Inquiry): PublicInquiryDetail {
  const item = normalizeInquiry(inquiry);
  return {
    id: item.id,
    maskedName: maskNameFirst(item.authorName),
    type: item.type,
    typeLabel: INQUIRY_TYPE_LABELS[item.type],
    title: item.title,
    content: item.content,
    orderNumber: item.orderNumber,
    isPublic: item.isPublic,
    status: item.status,
    statusLabel: INQUIRY_STATUS_LABELS[item.status],
    answer: item.answer,
    answeredAt: item.answeredAt ?? null,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

export function toAdminInquiryView(inquiry: Inquiry): AdminInquiryView {
  const item = normalizeInquiry(inquiry);
  return {
    id: item.id,
    maskedName: maskNameFirst(item.authorName),
    authorName: item.authorName,
    contact: item.contact,
    email: item.email,
    orderNumber: item.orderNumber,
    type: item.type,
    typeLabel: INQUIRY_TYPE_LABELS[item.type],
    title: item.title,
    content: item.content,
    isPublic: item.isPublic,
    status: item.status,
    statusLabel: INQUIRY_STATUS_LABELS[item.status],
    answer: item.answer,
    answeredAt: item.answeredAt ?? null,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

export type InquiryCounts = {
  all: number;
  received: number;
  answered: number;
};

export function countInquiries(inquiries: Inquiry[]): InquiryCounts {
  return {
    all: inquiries.length,
    received: inquiries.filter((item) => item.status !== "answered").length,
    answered: inquiries.filter((item) => item.status === "answered").length,
  };
}

export function isInquiryStatusFilter(value: unknown): value is "all" | InquiryStatus {
  return value === "all" || value === "received" || value === "answered";
}
