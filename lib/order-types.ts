// 주문 데이터 타입과 상태 정의 (서버·클라이언트 공용, 저장소 코드 없음)

export type OrderStatus = "awaiting_deposit" | "deposit_confirmed" | "delivered";

export const ORDER_STATUSES: OrderStatus[] = [
  "awaiting_deposit",
  "deposit_confirmed",
  "delivered",
];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  awaiting_deposit: "입금대기",
  deposit_confirmed: "입금확인",
  delivered: "발송완료",
};

export function isOrderStatus(value: unknown): value is OrderStatus {
  return (
    typeof value === "string" && (ORDER_STATUSES as string[]).includes(value)
  );
}

export type OrderPartner = {
  name: string;
  birthDate: string;
  birthTime: string;
  gender: string;
  /** 서머타임 자동 보정 여부 (없으면 true) */
  dstCorrection?: boolean;
};

// 리포트 자동 검증 결과 (생성된 텍스트 + PDF 검증)
export type ReportValidation = {
  ok: boolean;
  issues: string[];
  pageCount: number;
  byteLength: number;
  checkedAt: string;
};

export type Order = {
  orderNumber: string;
  productId: string;
  productName: string;
  amount: number;
  customerName: string;
  birthDate: string;
  birthTime: string;
  gender: string;
  /** 서머타임 자동 보정 여부 (없으면 true) */
  dstCorrection?: boolean;
  contact: string;
  email: string;
  depositorName: string;
  partner: OrderPartner | null;
  note: string;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  depositConfirmedAt?: string;
  deliveredAt?: string;
  analysis?: string;
  analysisGeneratedAt?: string;
  validation?: ReportValidation;
  reportPageCount?: number;
  emailSentAt?: string;
  emailMessageId?: string;
  receiptEmailSentAt?: string;
  /** 리포트 발급 완료 시각 (PDF 다운로드 기한 기준) */
  reportReadyAt?: string;
  /** PDF 다운로드 만료 시각 (기본: 발급 완료 + 90일, 관리자 연장 가능) */
  downloadExpiresAt?: string;
  /** 로그인 회원 주문인 경우 귀속 정보 (비회원 과거 주문 호환을 위해 선택값) */
  userId?: string;
  userEmail?: string;
};

export type OrderSummary = {
  total: number;
  awaiting_deposit: number;
  deposit_confirmed: number;
  delivered: number;
  revenue: number;
};

export function countByStatus(orders: Order[]): OrderSummary {
  return {
    total: orders.length,
    awaiting_deposit: orders.filter((o) => o.status === "awaiting_deposit").length,
    deposit_confirmed: orders.filter((o) => o.status === "deposit_confirmed")
      .length,
    delivered: orders.filter((o) => o.status === "delivered").length,
    revenue: orders
      .filter((o) => o.status !== "awaiting_deposit")
      .reduce((sum, o) => sum + (Number(o.amount) || 0), 0),
  };
}

export function formatOrderDate(iso: string) {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}
