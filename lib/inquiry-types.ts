// 고객 문의 타입과 라벨 정의 (서버·클라이언트 공용, 서버 전용 코드 없음)

export const INQUIRY_TYPES = ["payment", "pdf", "service", "refund", "other"] as const;

export type InquiryType = (typeof INQUIRY_TYPES)[number];

export const INQUIRY_TYPE_LABELS: Record<InquiryType, string> = {
  payment: "결제/입금",
  pdf: "PDF 수령",
  service: "서비스 이용",
  refund: "환불/취소",
  other: "기타",
};

export const INQUIRY_STATUSES = ["received", "answered"] as const;

export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

export const INQUIRY_STATUS_LABELS: Record<InquiryStatus, string> = {
  received: "접수",
  answered: "답변완료",
};

export function isInquiryType(value: unknown): value is InquiryType {
  return typeof value === "string" && (INQUIRY_TYPES as readonly string[]).includes(value);
}

export function isInquiryStatus(value: unknown): value is InquiryStatus {
  return typeof value === "string" && (INQUIRY_STATUSES as readonly string[]).includes(value);
}

/** 저장소에 보관하는 문의 원문 (관리자 전용 필드 포함) */
export type Inquiry = {
  id: string;
  type: InquiryType;
  title: string;
  content: string;
  authorName: string;
  contact: string;
  email: string;
  orderNumber: string;
  isPublic: boolean;
  passwordHash: string;
  status: InquiryStatus;
  answer: string;
  answeredAt?: string;
  createdAt: string;
  updatedAt: string;
  /** 로그인 회원이 남긴 문의인 경우 회원 ID (마이페이지 문의 내역 연결용) */
  userId?: string;
};

/** 공개 목록에 내려주는 최소 정보 (비밀글 제목·원문·연락처·이메일 미포함) */
export type PublicInquiryListItem = {
  id: string;
  maskedName: string;
  type: InquiryType;
  typeLabel: string;
  title: string | null;
  isPublic: boolean;
  status: InquiryStatus;
  statusLabel: string;
  createdAt: string;
};

/** 본인 확인(비밀번호 또는 주문번호+이메일)을 통과한 뒤에만 내려주는 상세 */
export type PublicInquiryDetail = {
  id: string;
  maskedName: string;
  type: InquiryType;
  typeLabel: string;
  title: string;
  content: string;
  orderNumber: string;
  isPublic: boolean;
  status: InquiryStatus;
  statusLabel: string;
  answer: string;
  answeredAt: string | null;
  createdAt: string;
  updatedAt: string;
};

/** 관리자 화면에서만 보는 문의 정보 (연락처·이메일·주문번호 포함) */
export type AdminInquiryView = {
  id: string;
  maskedName: string;
  authorName: string;
  contact: string;
  email: string;
  orderNumber: string;
  type: InquiryType;
  typeLabel: string;
  title: string;
  content: string;
  isPublic: boolean;
  status: InquiryStatus;
  statusLabel: string;
  answer: string;
  answeredAt: string | null;
  createdAt: string;
  updatedAt: string;
};
