import "server-only";

import type { Order, OrderStatus, ReportValidation } from "@/lib/order-types";
import { ORDER_STATUS_LABELS } from "@/lib/order-types";
import { calculateSaju, type FiveElements, type FourPillars } from "@/lib/saju-calc";
import { getDownloadStatus } from "@/lib/download-policy";

// 고객용 "내 주문조회 / PDF 다시보기" 공용 로직.
// 주문번호 + 주문 시 입력한 연락처(휴대폰 숫자 또는 이메일)가 모두 일치할 때만
// 주문 정보를 돌려주며, 연락처·이메일·생년월일 같은 민감 정보는 응답에 넣지 않습니다.

const ORDER_NUMBER_PATTERN = /^[A-Z0-9][A-Z0-9-]{4,39}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeOrderNumber(value: unknown) {
  return text(value).toUpperCase();
}

export function isValidOrderNumber(value: string) {
  return ORDER_NUMBER_PATTERN.test(value) && value.includes("-");
}

/**
 * 연락처 입력 검사: 이메일 형식이거나, 구분 기호를 뺀 휴대폰 번호 9~11자리.
 */
export function isValidLookupContact(value: unknown) {
  const raw = text(value);
  if (!raw) return false;

  if (raw.includes("@")) {
    return EMAIL_PATTERN.test(raw) && raw.length <= 254;
  }

  if (!/^[0-9\s\-().]+$/.test(raw)) return false;
  const digits = raw.replace(/[^0-9]/g, "");
  return digits.length >= 9 && digits.length <= 11;
}

/**
 * 주문번호와 함께 입력한 연락처가 주문의 휴대폰 번호(숫자만 비교) 또는
 * 이메일(대소문자 무시)과 일치하는지 확인합니다.
 */
export function contactMatchesOrder(order: Order, value: unknown) {
  const raw = text(value);
  if (!raw) return false;

  if (raw.includes("@")) {
    const orderEmail = text(order.email).toLowerCase();
    return Boolean(orderEmail) && orderEmail === raw.toLowerCase();
  }

  const inputDigits = raw.replace(/[^0-9]/g, "");
  const orderDigits = text(order.contact).replace(/[^0-9]/g, "");

  if (inputDigits.length < 9 || inputDigits.length > 11 || orderDigits.length < 9) {
    return false;
  }

  return inputDigits === orderDigits;
}

export function maskName(name: string) {
  const trimmed = text(name);
  if (!trimmed) return "";
  if (trimmed.length === 1) return trimmed;
  if (trimmed.length === 2) return `${trimmed[0]}*`;
  return `${trimmed[0]}${"*".repeat(trimmed.length - 2)}${trimmed[trimmed.length - 1]}`;
}

export type LookupValidation = {
  ok: boolean;
  checkedAt: string;
  pageCount: number;
  issueCount: number;
  issues: string[];
};

export type OrderLookupResult = {
  orderNumber: string;
  status: OrderStatus;
  statusLabel: string;
  /** 1: 입금 확인 대기 → 2: 원국 PDF 제작·오류 검증 → 3: 다운로드 가능/발송 완료 */
  stage: 1 | 2 | 3;
  productId: string;
  productName: string;
  amount: number;
  createdAt: string;
  depositConfirmedAt: string | null;
  analysisGeneratedAt: string | null;
  emailSentAt: string | null;
  deliveredAt: string | null;
  receiptEmailSentAt: string | null;
  customerNameMasked: string;
  validation: LookupValidation | null;
  /** 리포트 본문 공개·PDF 다운로드 가능 여부 */
  reportReady: boolean;
  canDownloadPdf: boolean;
  emailed: boolean;
  /** PDF 다운로드 기한 (기본 90일) */
  downloadExpiresAt: string;
  downloadExpired: boolean;
  downloadDaysRemaining: number;
  analysis: string | null;
  fourPillars: FourPillars | null;
  fiveElements: FiveElements | null;
};

/**
 * 제작이 끝났고 오류 검증을 통과했거나(validation.ok === true),
 * 이미 발송 완료(delivered)된 주문만 리포트 본문을 공개합니다.
 */
export function isReportPublic(order: Order) {
  const analysis = order.analysis?.trim() || "";
  if (!analysis) return false;
  return order.validation?.ok === true || order.status === "delivered";
}

export function getPublicValidation(
  validation: ReportValidation | undefined
): LookupValidation | null {
  if (!validation) return null;

  const issues = Array.isArray(validation.issues) ? validation.issues : [];

  return {
    ok: validation.ok === true,
    checkedAt: validation.checkedAt || "",
    pageCount: Number(validation.pageCount) || 0,
    issueCount: issues.length,
    issues,
  };
}

export function buildOrderLookupResult(order: Order): OrderLookupResult {
  const reportReady = isReportPublic(order);
  const status = order.status;
  const download = getDownloadStatus(order);

  const stage: 1 | 2 | 3 =
    status === "awaiting_deposit"
      ? 1
      : reportReady || status === "delivered"
        ? 3
        : 2;

  let fourPillars: FourPillars | null = null;
  let fiveElements: FiveElements | null = null;

  if (reportReady) {
    try {
      const saju = calculateSaju(order.birthDate, order.birthTime, order.gender);
      if (saju) {
        fourPillars = saju.fourPillars;
        fiveElements = saju.fiveElements;
      }
    } catch (error) {
      console.error("order lookup saju calc error", order.orderNumber, error);
    }
  }

  return {
    orderNumber: order.orderNumber,
    status,
    statusLabel: ORDER_STATUS_LABELS[status] ?? status,
    stage,
    productId: order.productId,
    productName: order.productName,
    amount: Number(order.amount) || 0,
    createdAt: order.createdAt,
    depositConfirmedAt: order.depositConfirmedAt ?? null,
    analysisGeneratedAt: order.analysisGeneratedAt ?? null,
    emailSentAt: order.emailSentAt ?? null,
    deliveredAt: order.deliveredAt ?? null,
    receiptEmailSentAt: order.receiptEmailSentAt ?? null,
    customerNameMasked: maskName(order.customerName),
    validation: getPublicValidation(order.validation),
    reportReady,
    canDownloadPdf: reportReady && !download.expired,
    emailed: Boolean(order.emailSentAt),
    downloadExpiresAt: download.expiresAt,
    downloadExpired: download.expired,
    downloadDaysRemaining: download.daysRemaining,
    analysis: reportReady ? order.analysis?.trim() || null : null,
    fourPillars,
    fiveElements,
  };
}
