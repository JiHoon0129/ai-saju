// 상품별 리포트 차례(목차)와 예상 쪽수.
// 차례는 실제 리포트를 만드는 lib/report-spec.ts 의 섹션 구성을 그대로 사용합니다.
import { REPORT_SPECS, getFullSectionList } from "./report-spec";

export type ProductOutline = {
  productId: string;
  label: string;
  /** 번호가 붙은 섹션 제목 목록 */
  sections: string[];
  sectionCount: number;
  /** 프롬프트 목표 분량(글자 수) */
  targetChars: number;
  /** 예상 A4 쪽수 범위 (분량에 따라 달라질 수 있음) */
  pageMin: number;
  pageMax: number;
};

export function getProductOutline(productId: string): ProductOutline | null {
  const spec = REPORT_SPECS[productId];
  if (!spec) return null;

  const sections = getFullSectionList(productId).map(
    (section, index) => `${index + 1}. ${section.title}`
  );
  const charsMatch = spec.targetChars.match(/[\d,]+/);
  const targetChars = charsMatch
    ? Number(charsMatch[0].replace(/,/g, "")) || 0
    : 0;

  // lib/pdf.ts 본문(11pt·줄 간격 18·한 줄 약 43자) 기준으로 한 쪽에 약 950~1,400자를 채웁니다.
  // 표지·원국 표·목차가 들어가는 첫 쪽을 더해 예상 범위를 계산합니다.
  const pageMin = Math.max(2, Math.ceil(targetChars / 1400) + 1);
  const pageMax = Math.max(pageMin + 1, Math.ceil(targetChars / 950) + 1);

  return {
    productId,
    label: spec.label,
    sections,
    sectionCount: sections.length,
    targetChars,
    pageMin,
    pageMax,
  };
}
