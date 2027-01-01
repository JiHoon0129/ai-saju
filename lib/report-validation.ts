// 고객에게 보내기 전에 생성된 사주 리포트 텍스트와 PDF를 자동으로 검증합니다.
// 서버 전용 코드가 없는 순수 함수 모음이라 단독 테스트도 가능합니다.

import type { ReportValidation } from "./order-types";
import { REPORT_SPECS, getFullSectionList, getReportSpec } from "./report-spec";

export type ValidateSajuReportInput = {
  text: string;
  pdf?: Uint8Array | Buffer | null;
  productId: string;
  partnerRequired?: boolean;
  /** 고객이 태어난 시간을 몰라 시주를 제외한 3기둥 리포트인지 */
  timeUnknown?: boolean;
  /** 궁합 상대방이 태어난 시간을 몰라 시주를 제외했는지 */
  partnerTimeUnknown?: boolean;
  /** 계산된 원국(간지 일치 검사용) */
  fourPillars?: { year: string; month: string; day: string; time: string } | null;
  fiveElements?: { wood: number; fire: number; earth: number; metal: number; water: number } | null;
  timeUnknownPillars?: boolean;
  partnerFourPillars?: { year: string; month: string; day: string; time: string } | null;
  partnerTimeUnknownPillars?: boolean;
};

export type ParsedHeading = {
  number: number;
  title: string;
  raw: string;
};

const HEADING_RE = /^\s*(?:#{1,6}\s*)?(\d{1,2})\s*[\.\)]\s*(.+?)\s*$/;
const SENTENCE_ENDING_RE =
  /(니다|합니다|입니다|됩니다|습니다|어요|아요|해요|예요|이에요|였다|이다|한다|보입니다|있습니다|없습니다)[\s.!?…]*$/;

const ALL_SECTION_KEYWORDS: string[] = (() => {
  const keywords = new Set<string>();
  const specs = [...Object.values(REPORT_SPECS), getReportSpec("__generic__")];
  for (const spec of specs) {
    for (const section of [getFullSectionList("__generic__")[0], ...spec.sections]) {
      for (const keyword of section.match) keywords.add(keyword);
    }
  }
  return [...keywords];
})();

/**
 * 번호 제목(섹션 제목)만 뽑습니다.
 * 본문 안의 번호 목록(예: "1. 첫 번째 항목처럼 보이는 문장입니다.")이
 * 섹션 제목으로 오인되지 않도록, 문장부호·서술형 어미로 끝나거나
 * 알려진 섹션 키워드가 없는 줄은 제외합니다.
 */
export function parseHeadings(text: string, productId?: string): ParsedHeading[] {
  const headings: ParsedHeading[] = [];
  const keywords = productId && REPORT_SPECS[productId]
    ? getFullSectionList(productId).flatMap((section) => section.match)
    : ALL_SECTION_KEYWORDS;

  for (const line of text.split(/\r?\n/)) {
    const match = line.match(HEADING_RE);
    if (!match) continue;

    const title = match[2].replace(/\*\*/g, "").trim();
    if (!title) continue;
    if (/[.!?…]$/.test(title)) continue;
    if (SENTENCE_ENDING_RE.test(title)) continue;
    if (/[.!?]\s/.test(title)) continue;
    if (!keywords.some((keyword) => title.includes(keyword))) continue;

    headings.push({
      number: Number(match[1]),
      title,
      raw: line.trim(),
    });
  }

  return headings;
}

const ERROR_PATTERNS: Array<{ re: RegExp; label: string }> = [
  {
    re: /(?:오류|에러)\s*(?:가\s*)?(?:발생|났)|알\s*수\s*없는\s*오류|서버\s*오류/,
    label: "오류 문구",
  },
  { re: /다시\s*시도해\s*(?:주세요|주십시오)/, label: "다시 시도 안내 문구" },
  { re: /분석이\s*중간에\s*끊겼/, label: "중간에 끊긴 분석 문구" },
  { re: /생성하지\s*못했습니다/, label: "생성 실패 문구" },
  { re: /Internal\s+Server\s+Error/i, label: "서버 오류 문구" },
  { re: /\bundefined\b/, label: "undefined 문구" },
  { re: /\bNaN\b/, label: "NaN 문구" },
  { re: /\[object\s+Object\]/, label: "[object Object] 문구" },
  { re: /이하\s*생략/, label: "생략 문구" },
  { re: /Lorem\s+ipsum/i, label: "자리표시자 문구" },
];

function countNonWhitespace(text: string) {
  return text.replace(/\s/g, "").length;
}

function findRepeatedLine(text: string) {
  const counts = new Map<string, number>();

  for (const line of text.split(/\r?\n/)) {
    const normalized = line.replace(/\s+/g, " ").trim();
    if (normalized.length < 30) continue;

    const next = (counts.get(normalized) ?? 0) + 1;
    counts.set(normalized, next);

    if (next >= 4) return normalized;
  }

  return "";
}

export function countPdfPages(pdf: Uint8Array | Buffer) {
  const raw = Buffer.from(pdf).toString("latin1");
  const pageObjects = (raw.match(/\/Type\s*\/Page\b/g) ?? []).length;
  const declaredMatch = raw.match(
    /\/Type\s*\/Pages[\s\S]{0,800}?\/Count\s+(\d+)/
  );
  const declared = declaredMatch ? Number(declaredMatch[1]) : null;

  return { pageObjects, declared };
}

function validateText(
  text: string,
  productId: string,
  options: { timeUnknown?: boolean } = {}
) {
  const issues: string[] = [];
  const spec = getReportSpec(productId);
  const sections = getFullSectionList(productId);

  const trimmed = (text ?? "").trim();
  if (!trimmed) {
    issues.push("리포트 본문이 비어 있습니다.");
    return { issues, headings: [] as ParsedHeading[], charCount: 0 };
  }

  // 1) 최소 분량
  const charCount = countNonWhitespace(trimmed);
  if (charCount < spec.minChars) {
    issues.push(
      `본문 분량이 부족합니다. (${charCount}자 / 최소 ${spec.minChars}자)`
    );
  }

  // 2) 깨진 문자
  if (trimmed.includes("\uFFFD")) {
    issues.push("깨진 문자()가 포함되어 있습니다.");
  }

  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(trimmed)) {
    issues.push("허용되지 않는 제어 문자가 포함되어 있습니다.");
  }

  const wellFormed = (trimmed as string & { isWellFormed?: () => boolean })
    .isWellFormed;
  if (typeof wellFormed === "function" && !wellFormed.call(trimmed)) {
    issues.push("문자열 인코딩이 깨져 있습니다.");
  }

  // 3) 오류 문구
  for (const pattern of ERROR_PATTERNS) {
    const match = trimmed.match(pattern.re);
    if (match) {
      issues.push(`${pattern.label}가 포함되어 있습니다: "${match[0]}"`);
    }
  }

  const repeated = findRepeatedLine(trimmed);
  if (repeated) {
    issues.push(`동일한 문장이 반복됩니다: "${repeated.slice(0, 40)}..."`);
  }

  // 4) 필수 섹션 (순서대로 하나씩 매칭)
  const headings = parseHeadings(trimmed, productId);
  const missingSections: string[] = [];
  let pointer = 0;
  let originMatched = false;

  for (let index = 0; index < sections.length; index += 1) {
    const section = sections[index];
    let matched = -1;

    for (let h = pointer; h < headings.length; h += 1) {
      const title = headings[h].title;
      if (section.match.some((keyword) => title.includes(keyword))) {
        matched = h;
        break;
      }
    }

    if (matched === -1) {
      missingSections.push(`${index + 1}. ${section.title}`);
      continue;
    }

    if (index === 0) {
      originMatched = matched === 0;
    }
    pointer = matched + 1;
  }

  if (headings.length === 0) {
    issues.push("번호 제목(예: 1. 사주 원국 요약) 형식의 섹션 제목이 없습니다.");
  } else if (!originMatched) {
    issues.push(
      "첫 섹션이 '1. 사주 원국(四柱 原局) 요약'으로 시작하지 않습니다."
    );
  }

  if (missingSections.length > 0) {
    const preview = missingSections.slice(0, 6).join(", ");
    const more =
      missingSections.length > 6
        ? ` 외 ${missingSections.length - 6}개`
        : "";
    issues.push(`필수 섹션 누락: ${preview}${more}`);
  }

  // 5) 원국 기점 데이터가 본문에 실제로 들어갔는지
  const timeUnknown = options.timeUnknown === true;
  const requiredTerms: Array<{ label: string; test: () => boolean }> = [
    { label: "연주", test: () => trimmed.includes("연주") },
    { label: "월주", test: () => trimmed.includes("월주") },
    { label: "일주", test: () => trimmed.includes("일주") },
    // 태어난 시간을 모르는 리포트는 시주 대신 3기둥(6글자) 기준임을 밝히면 통과합니다.
    {
      label: timeUnknown ? "시주 제외(3기둥) 안내" : "시주",
      test: () =>
        trimmed.includes("시주") ||
        (timeUnknown &&
          (trimmed.includes("3기둥") ||
            trimmed.includes("세 기둥") ||
            trimmed.includes("6글자") ||
            trimmed.includes("여섯 글자"))),
    },
    { label: "오행", test: () => trimmed.includes("오행") },
    { label: "보완 기운", test: () => trimmed.includes("보완") },
  ];

  const missingTerms = requiredTerms
    .filter((term) => !term.test())
    .map((term) => term.label);

  if (missingTerms.length > 0) {
    issues.push(
      `원국 섹션에 필요한 내용이 빠져 있습니다: ${missingTerms.join(", ")}`
    );
  }

  return { issues, headings, charCount };
}

/** M12: 프로그램이 계산한 원국 간지가 본문에 실제로 등장하는지 검사합니다. */
function validatePillars(
  text: string,
  fourPillars: { year: string; month: string; day: string; time: string } | null | undefined,
  timeUnknown: boolean,
  label: string
): string[] {
  if (!fourPillars) return [];
  const issues: string[] = [];
  const entries: Array<[string, string, boolean]> = [
    ["연주", fourPillars.year, false],
    ["월주", fourPillars.month, false],
    ["일주", fourPillars.day, false],
    ["시주", fourPillars.time, timeUnknown],
  ];
  for (const [name, value, skip] of entries) {
    const ganZhi = String(value ?? "").trim();
    if (!ganZhi || skip) continue;
    if (!text.includes(ganZhi)) {
      issues.push(
        `${label}계산된 ${name} 간지(${ganZhi})가 본문에 그대로 나타나지 않습니다.`
      );
    }
  }
  return issues;
}

function validatePdf(pdf: Uint8Array | Buffer | null | undefined) {
  const issues: string[] = [];

  if (!pdf || pdf.byteLength === 0) {
    return {
      issues: ["PDF가 생성되지 않았습니다."],
      pageCount: 0,
      byteLength: 0,
    };
  }

  const bytes = Buffer.from(pdf);
  const raw = bytes.toString("latin1");
  const byteLength = bytes.byteLength;

  if (!raw.startsWith("%PDF-")) {
    issues.push("PDF 헤더(%PDF-)가 없습니다.");
  }

  if (!raw.trimEnd().endsWith("%%EOF")) {
    issues.push("PDF 파일이 끝까지 온전하지 않습니다(%%EOF 없음).");
  }

  const { pageObjects, declared } = countPdfPages(bytes);
  const pageCount = pageObjects;

  if (pageCount < 2) {
    issues.push(
      `PDF 페이지 수가 ${pageCount}쪽입니다. 최소 2페이지 이상이어야 합니다.`
    );
  }

  if (declared !== null && declared !== pageCount) {
    issues.push(
      `PDF 페이지 수 정보가 일치하지 않습니다. (선언 ${declared}쪽 / 실제 ${pageCount}쪽)`
    );
  }

  if (byteLength < 6000) {
    issues.push(`PDF 파일 크기가 비정상적으로 작습니다. (${byteLength} bytes)`);
  }

  if (byteLength > 25 * 1024 * 1024) {
    issues.push(`PDF 파일 크기가 너무 큽니다. (${byteLength} bytes)`);
  }

  if (
    !raw.includes("/Font") ||
    !raw.includes("/Contents") ||
    !raw.includes("/Root")
  ) {
    issues.push("PDF 구조가 손상되었습니다.");
  }

  const textOpCount = (raw.match(/\bTj\b/g) ?? []).length;
  if (textOpCount < 30) {
    issues.push("PDF에 본문 텍스트가 충분히 들어 있지 않습니다.");
  }

  return { issues, pageCount, byteLength };
}

export function validateSajuReport(
  input: ValidateSajuReportInput
): ReportValidation {
  const issues: string[] = [];

  const textResult = validateText(input.text, input.productId, {
    timeUnknown: input.timeUnknown === true,
  });
  issues.push(...textResult.issues);

  // 계산된 원국 간지와 본문이 일치하는지 검사합니다. (3기둥 timeUnknown은 시주 제외)
  if (input.text) {
    issues.push(
      ...validatePillars(
        input.text,
        input.fourPillars,
        input.timeUnknown === true || input.timeUnknownPillars === true,
        "고객 "
      )
    );
    issues.push(
      ...validatePillars(
        input.text,
        input.partnerFourPillars,
        input.partnerTimeUnknown === true || input.partnerTimeUnknownPillars === true,
        "상대방 "
      )
    );
  }

  if (
    input.partnerRequired &&
    input.text &&
    !input.text.includes("상대방") &&
    !input.text.includes("궁합")
  ) {
    issues.push("궁합 분석에 필요한 상대방 원국 비교 내용이 빠져 있습니다.");
  }

  const pdfResult = validatePdf(input.pdf);
  issues.push(...pdfResult.issues);

  const uniqueIssues = [...new Set(issues)];

  return {
    ok: uniqueIssues.length === 0,
    issues: uniqueIssues,
    pageCount: pdfResult.pageCount,
    byteLength: pdfResult.byteLength,
    checkedAt: new Date().toISOString(),
  };
}
