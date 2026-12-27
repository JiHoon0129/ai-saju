// 사업자등록증명(다온파트너스, 간이과세자) 기준 공개용 사업자 정보.
// 개인 사업장의 동·호수는 공개 화면에 포함하지 않습니다.
export const BUSINESS_INFO = {
  brandName: "다온 사주",
  operatorName: "다온파트너스",
  representative: "최지훈",
  registrationNumber: "502-43-65369",
  taxType: "간이과세자",
  address: "대전광역시 서구 계백로1158번길 113 (가수원동, 은아아파트2단지)",
  businessType: "도매 및 소매업(SNS마켓)",
  businessItem: "협회 및 단체, 수리 및 기타 개인서비스업(점술 및 유사 서비스업)",
  openedAt: "2026년 10월 8일",
} as const;

export const BUSINESS_NAME_LINE = `${BUSINESS_INFO.brandName} (운영: ${BUSINESS_INFO.operatorName})`;
