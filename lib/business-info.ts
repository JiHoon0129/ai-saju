// 사업자등록증명(다온파트너스, 간이과세자) 기준 공개용 최소 사업자 정보.
// 공개 화면에는 최소한의 정보만 표시합니다.
export const BUSINESS_INFO = {
  brandName: "다온 사주",
  operatorName: "다온파트너스",
  representative: "최지훈",
  registrationNumber: "502-43-65369",
  taxType: "간이과세자",
} as const;

export const BUSINESS_NAME_LINE = `${BUSINESS_INFO.brandName} (운영: ${BUSINESS_INFO.operatorName})`;
