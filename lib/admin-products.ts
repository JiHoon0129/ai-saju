export type AdminProductId =
  | "free"
  | "love"
  | "money-job"
  | "detail"
  | "compatibility"
  | "comprehensive";

export type AdminProduct = {
  id: AdminProductId;
  name: string;
  price: number;
  description: string;
  // 홈페이지 상품 카드와 주문서에 표시하는 포함 항목
  highlights: string[];
  // 궁합처럼 상대방 정보가 필요한 상품
  needsPartner?: boolean;
};

export const ADMIN_PRODUCTS: AdminProduct[] = [
  {
    id: "free",
    name: "무료 사주 맛보기",
    price: 0,
    description: "사주 원국과 오행을 바탕으로 핵심 성향만 간단하게 확인",
    highlights: ["사주 원국(년·월·일·시)", "오행 분포", "핵심 성향 요약"],
  },
  {
    id: "love",
    name: "연애운 분석",
    price: 9900,
    description: "연애 성향·관계 패턴·인연 흐름을 중심으로 분석",
    highlights: [
      "연애 성향과 관계 패턴",
      "끌리는 사람의 특징",
      "갈등이 생길 수 있는 포인트",
      "실제 연애 상황 예시",
    ],
  },
  {
    id: "money-job",
    name: "재물·직업운 분석",
    price: 9900,
    description: "재물 흐름·직업 성향·커리어 방향을 중심으로 분석",
    highlights: [
      "돈을 대하는 기본 성향",
      "돈을 버는 방식의 강점",
      "잘 맞는 업무 환경",
      "직장·업무 상황 예시",
    ],
  },
  {
    id: "detail",
    name: "상세 사주 분석",
    price: 14900,
    description: "성향·오행·강점·주의점을 균형 있게 상세 분석",
    highlights: [
      "핵심 성향과 오행 특징",
      "강점과 주의점",
      "인간관계·연애·직업·재물",
      "가장 중요한 조언",
    ],
  },
  {
    id: "compatibility",
    name: "궁합 분석",
    price: 19900,
    description: "두 사람의 사주와 오행을 비교해 관계 특징을 분석",
    highlights: [
      "두 사람의 사주 원국·오행 비교",
      "잘 맞는 부분과 갈등 포인트",
      "감정·대화 방식의 차이",
      "관계를 오래 유지하는 방법",
    ],
    needsPartner: true,
  },
  {
    id: "comprehensive",
    name: "종합 사주 분석",
    price: 24900,
    description: "성향·재물·직업·연애·대인관계·전체 흐름을 종합 분석",
    highlights: [
      "성향·오행·강점 총정리",
      "인간관계·연애·재물·직업",
      "시기별 흐름과 활용법",
      "최종 총평",
    ],
  },
];

// 계좌이체로 주문할 수 있는 유료 상품 (무료 상품 제외)
export const PAID_PRODUCTS: AdminProduct[] = ADMIN_PRODUCTS.filter(
  (product) => product.price > 0
);

export function getAdminProduct(id: string) {
  return ADMIN_PRODUCTS.find((product) => product.id === id);
}

export function getPaidProduct(id: string) {
  return PAID_PRODUCTS.find((product) => product.id === id);
}

export function formatPrice(price: number) {
  return `${price.toLocaleString("ko-KR")}원`;
}
