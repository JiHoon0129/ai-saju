// 공개 화면에서 공용으로 쓰는 외부 링크와 공개 자산 경로.
// (서버 전용 코드 없음 — 클라이언트/서버 컴포넌트 모두에서 사용)

// 승인된 카카오톡 비즈니스 채널 "다온 사주"
export const KAKAO_CHANNEL_URL = "https://kko.kakao.com/PQQvMs_goj";
export const KAKAO_CHANNEL_LABEL = "카카오톡 채널 '다온 사주'";

// public/sample/ 에 배치한 예시본(가상 인물) 4쪽 샘플
export const SAMPLE_PDF_URL = "/sample/daon-saju-2027-sample.pdf";
export const SAMPLE_PAGES = [
  { src: "/sample/sample_page_1.png", label: "표지" },
  { src: "/sample/sample_page_2.png", label: "01 기본 사주" },
  { src: "/sample/sample_page_3.png", label: "02 신년 흐름" },
  { src: "/sample/sample_page_4.png", label: "03 월별 운세" },
] as const;

// public/og-daonsaju.png (1200x630)
export const OG_IMAGE = {
  url: "/og-daonsaju.png",
  width: 1200,
  height: 630,
  alt: "다온 사주 — 생년월일로 보는 나의 사주 분석",
} as const;
