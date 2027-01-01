// AI 사주 리포트 PDF 생성기 — pdf-lib + 한글 폰트(Noto Sans KR, OFL) 서브셋 임베드.
// · 한글 폰트를 실제로 임베드하고 /ToUnicode CMap을 함께 생성해
//   PDFium(크롬)과 MuPDF(pymupdf) 모두에서 한글이 정상 렌더·추출됩니다.
// · 표지 + 사주 원국(컬러 오행 배지·십성) + 오행 비율 막대 차트 +
//   대운·세운·월운 표 + 목차(쪽수) + 본문 섹션으로 구성됩니다.
import fs from "node:fs";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage, type RGB } from "pdf-lib";
import { REPORT_SPECS, getFullSectionList, getReportSpec } from "./report-spec";
import {
  buildSipsin,
  calculateDaYun,
  calculateSaju,
  getTenGod,
  getUpcomingMonthLuck,
  getUpcomingYearLuck,
  isUnknownTime,
  type DaYunResult,
  type FiveElementsAnalysis,
  type FourPillars,
  type MonthLuck,
  type Sipsin,
  type YearLuck,
} from "./saju-calc";

export type PdfPillar = {
  year: string;
  month: string;
  day: string;
  time: string;
};

export type PdfFiveElements = {
  wood: number;
  fire: number;
  earth: number;
  metal: number;
  water: number;
};

export type PdfSajuInput = {
  result: string;
  productId?: string;
  productName?: string;
  birthDate?: string;
  birthTime?: string;
  gender?: string;
  /** 서머타임 자동 보정 여부 (기본 true) */
  dstCorrection?: boolean;
  customerName?: string;
  orderNumber?: string;
  generatedAt?: string;
  fourPillars?: PdfPillar | null;
  fiveElements?: PdfFiveElements | null;
  partnerName?: string;
  partnerFourPillars?: PdfPillar | null;
  partnerFiveElements?: PdfFiveElements | null;
  /** 아래는 생략 시 birthDate·birthTime·gender로 자동 계산합니다. */
  sipsin?: Sipsin | null;
  elementAnalysis?: FiveElementsAnalysis | null;
  daYun?: DaYunResult | null;
  partnerDaYun?: DaYunResult | null;
  yearLuck?: YearLuck[];
  monthLuck?: { year: number; months: MonthLuck[] }[];
  dstNote?: string;
};

/* ───────────────────────── 레이아웃 상수 ───────────────────────── */

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN_X = 56;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const RIGHT_X = PAGE_W - MARGIN_X;
const CONTENT_TOP = 764;
const CONTENT_BOTTOM = 84;

const BODY_SIZE = 11.5;
const BODY_LINE_HEIGHT = 20.5;

type Color = RGB;
const C = {
  white: rgb(1, 1, 1),
  ink: rgb(0.1, 0.12, 0.18),
  inkSoft: rgb(0.24, 0.27, 0.34),
  muted: rgb(0.43, 0.46, 0.53),
  faint: rgb(0.62, 0.65, 0.7),
  line: rgb(0.87, 0.88, 0.91),
  lineStrong: rgb(0.76, 0.78, 0.82),
  paper: rgb(1, 1, 1),
  navy: rgb(0.09, 0.12, 0.2),
  navySoft: rgb(0.16, 0.2, 0.31),
  gold: rgb(0.72, 0.56, 0.27),
  goldSoft: rgb(0.9, 0.82, 0.62),
  goldLight: rgb(0.96, 0.9, 0.76),
  cream: rgb(0.985, 0.975, 0.955),
  plum: rgb(0.45, 0.28, 0.52),
  plumSoft: rgb(0.96, 0.93, 0.97),
  rowAlt: rgb(0.975, 0.978, 0.985),
  headerBg: rgb(0.955, 0.965, 0.98),
  highlight: rgb(0.985, 0.96, 0.89),
};

type ElementKey = keyof PdfFiveElements;

const ELEMENT_STYLE: Record<
  ElementKey,
  { ko: string; hanja: string; main: Color; tint: Color; bright: Color }
> = {
  wood: {
    ko: "목",
    hanja: "木",
    main: rgb(0.13, 0.46, 0.29),
    tint: rgb(0.91, 0.96, 0.92),
    bright: rgb(0.55, 0.85, 0.67),
  },
  fire: {
    ko: "화",
    hanja: "火",
    main: rgb(0.77, 0.26, 0.22),
    tint: rgb(0.99, 0.93, 0.91),
    bright: rgb(1, 0.62, 0.55),
  },
  earth: {
    ko: "토",
    hanja: "土",
    main: rgb(0.64, 0.44, 0.14),
    tint: rgb(0.98, 0.95, 0.88),
    bright: rgb(0.93, 0.77, 0.48),
  },
  metal: {
    ko: "금",
    hanja: "金",
    main: rgb(0.35, 0.41, 0.49),
    tint: rgb(0.93, 0.95, 0.97),
    bright: rgb(0.82, 0.87, 0.93),
  },
  water: {
    ko: "수",
    hanja: "水",
    main: rgb(0.16, 0.4, 0.64),
    tint: rgb(0.9, 0.95, 0.99),
    bright: rgb(0.58, 0.8, 0.97),
  },
};

const ELEMENT_ORDER: ElementKey[] = ["wood", "fire", "earth", "metal", "water"];

const STEM_ELEMENT: Record<string, ElementKey> = {
  甲: "wood",
  乙: "wood",
  丙: "fire",
  丁: "fire",
  戊: "earth",
  己: "earth",
  庚: "metal",
  辛: "metal",
  壬: "water",
  癸: "water",
};

const BRANCH_ELEMENT: Record<string, ElementKey> = {
  子: "water",
  丑: "earth",
  寅: "wood",
  卯: "wood",
  辰: "earth",
  巳: "fire",
  午: "fire",
  未: "earth",
  申: "metal",
  酉: "metal",
  戌: "earth",
  亥: "water",
};

/* ───────────────────────── 폰트 로딩·정리 ───────────────────────── */

let cachedFontBytes: Buffer | null = null;
let cachedCharset: Set<number> | null = null;

function loadFontBytes() {
  if (cachedFontBytes) return cachedFontBytes;
  const fontPath = path.join(process.cwd(), "lib", "fonts", "NotoSansKR-Regular-subset.ttf");
  cachedFontBytes = fs.readFileSync(fontPath);
  return cachedFontBytes;
}

/** 폰트에 없는 글자(이모지·특수기호 등)는 깨진 글자를 남기지 않고 제거합니다. */
function sanitizeForFont(font: PDFFont, text: string) {
  if (!cachedCharset) {
    cachedCharset = new Set<number>(font.getCharacterSet());
  }
  let out = "";
  for (const char of text) {
    const codePoint = char.codePointAt(0) ?? 0;
    if (codePoint === 0x0a || codePoint === 0x0d || codePoint === 0x09) {
      out += " ";
      continue;
    }
    if (codePoint === 0x200b || codePoint === 0x200c || codePoint === 0x200d || codePoint === 0xfe0f) {
      continue;
    }
    if (codePoint > 0xffff) continue; // 이모지 등 비BMP 문자 제거
    if (cachedCharset.has(codePoint)) {
      out += char;
    }
  }
  return out;
}

export function normalizeText(text: string) {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\t/g, "    ")
    // 이모지·비BMP 문자와 장식용 기호를 제거합니다.
    .replace(/[\u{10000}-\u{10FFFF}]/gu, "")
    .replace(/[\u2600-\u27BF\u25A0-\u25FF\uFE0F]/g, "")
    .split("\n")
    .map((line) =>
      line
        .replace(/^\s*#{1,6}\s*/, "")
        .replace(/\*\*/g, "")
        .replace(/`/g, "")
        .replace(/[ \t]+$/g, "")
    )
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/* ───────────────────────── 제목 판별 (M5) ───────────────────────── */

const SENTENCE_ENDING_RE =
  /(니다|합니다|입니다|됩니다|습니다|어요|아요|해요|예요|이에요|였다|이다|한다|보입니다|있습니다|없습니다|좋습니다|필요합니다|합니다)[\s.!?…]*$/;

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

export function isHeadingLine(line: string, productId?: string) {
  const trimmed = String(line ?? "").trim();
  const match = /^(\d{1,2})\s*[\.\)]\s*(.+)$/.exec(trimmed);
  if (!match) return false;

  const title = match[2].trim();
  if (!title) return false;
  if (/[.!?]$/.test(title)) return false;
  if (SENTENCE_ENDING_RE.test(title)) return false;
  if (/[.!?]\s/.test(title)) return false;

  const spec = productId ? REPORT_SPECS[productId] : undefined;
  if (spec) {
    const sections = getFullSectionList(productId as string);
    return sections.some((section) =>
      section.match.some((keyword) => title.includes(keyword))
    );
  }

  // 상품 ID가 없으면 알려진 섹션 키워드에 맞는 제목만 인정합니다.
  if (title.length > 80) return false;
  return ALL_SECTION_KEYWORDS.some((keyword) => title.includes(keyword));
}

export function extractHeadings(result: string, productId?: string) {
  const lines = normalizeText(result).split("\n");
  return lines
    .map((line) => line.trim())
    .filter((line) => isHeadingLine(line, productId));
}

/* ───────────────────────── 텍스트 줄바꿈 ───────────────────────── */

function wrapText(
  font: PDFFont,
  rawText: string,
  size: number,
  maxWidth: number
): string[] {
  const text = sanitizeForFont(font, rawText);
  if (!text.trim()) return [];

  const lines: string[] = [];
  let current = "";

  const fits = (value: string) => font.widthOfTextAtSize(value, size) <= maxWidth;

  for (const char of text) {
    if (char === "\n") {
      if (current.trim()) lines.push(current.trimEnd());
      current = "";
      continue;
    }

    const candidate = current + char;
    if (!fits(candidate) && current.length > 0) {
      const spaceIndex = current.lastIndexOf(" ");
      if (spaceIndex > 0 && current.length - spaceIndex <= 16) {
        const head = current.slice(0, spaceIndex);
        const tail = current.slice(spaceIndex + 1);
        if (head.trim()) lines.push(head.trimEnd());
        current = tail + char;
        continue;
      }
      lines.push(current.trimEnd());
      current = char === " " ? "" : char;
      continue;
    }
    current = candidate;
  }

  if (current.trim()) lines.push(current.trimEnd());
  return lines;
}

/** 폭 제한 없이 한 줄을 잘라 페이지 넘침을 막습니다. */
function clampText(font: PDFFont, rawText: string, size: number, maxWidth: number) {
  const text = sanitizeForFont(font, rawText);
  if (font.widthOfTextAtSize(text, size) <= maxWidth) return text;
  let result = "";
  for (const char of text) {
    if (font.widthOfTextAtSize(result + char + "…", size) > maxWidth) break;
    result += char;
  }
  return result ? `${result}…` : "";
}

function drawText(
  page: PDFPage,
  font: PDFFont,
  rawText: string,
  x: number,
  y: number,
  size: number,
  color: Color,
  opacity?: number
) {
  const text = sanitizeForFont(font, rawText);
  if (!text) return;
  page.drawText(text, {
    x,
    y,
    size,
    font,
    color,
    ...(opacity !== undefined ? { opacity } : {}),
  });
}

function drawTextRight(
  page: PDFPage,
  font: PDFFont,
  rawText: string,
  rightX: number,
  y: number,
  size: number,
  color: Color,
  opacity?: number
) {
  const text = sanitizeForFont(font, rawText);
  if (!text) return;
  const width = font.widthOfTextAtSize(text, size);
  drawText(page, font, text, rightX - width, y, size, color, opacity);
}

function drawTextCenter(
  page: PDFPage,
  font: PDFFont,
  rawText: string,
  centerX: number,
  y: number,
  size: number,
  color: Color
) {
  const text = sanitizeForFont(font, rawText);
  if (!text) return;
  const width = font.widthOfTextAtSize(text, size);
  drawText(page, font, text, centerX - width / 2, y, size, color);
}

/* ───────────────────────── 블록 모델 ───────────────────────── */

type Block = {
  height: number;
  draw: (page: PDFPage, topY: number) => void;
  keepWithNext?: boolean;
  pageBreakBefore?: boolean;
  headingIndex?: number;
  headingText?: string;
};

function blockHeightForLines(lines: string[], lineHeight: number) {
  return Math.max(lines.length, 0) * lineHeight;
}

/* ───────────────────────── 표·차트 블록 ───────────────────────── */

function elementOfChar(char: string) {
  return STEM_ELEMENT[char] ?? BRANCH_ELEMENT[char] ?? null;
}

function countElementsFromPillars(pillars: string[]): PdfFiveElements {
  const result: PdfFiveElements = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 };
  for (const pillar of pillars) {
    for (const char of String(pillar ?? "")) {
      const element = elementOfChar(char);
      if (element) result[element] += 1;
    }
  }
  return result;
}

function buildElementAnalysisFromCounts(
  fourPillars: PdfPillar,
  fiveElements: PdfFiveElements
): FiveElementsAnalysis {
  const total = ELEMENT_ORDER.reduce((sum, key) => sum + fiveElements[key], 0);
  const ratios = ELEMENT_ORDER.reduce((acc, key) => {
    acc[key] = total > 0 ? Math.round((fiveElements[key] / total) * 1000) / 10 : 0;
    return acc;
  }, {} as PdfFiveElements);
  const max = Math.max(...ELEMENT_ORDER.map((key) => fiveElements[key]));
  const min = Math.min(...ELEMENT_ORDER.map((key) => fiveElements[key]));
  const strongest = ELEMENT_ORDER.filter((key) => fiveElements[key] === max);
  const weakest = ELEMENT_ORDER.filter((key) => fiveElements[key] === min);
  const dayStem = [...String(fourPillars.day ?? "")][0] ?? "";
  const dayElement = STEM_ELEMENT[dayStem] ?? "earth";
  return {
    counts: fiveElements,
    total,
    ratios,
    strongest,
    weakest,
    tieStrongest: strongest.length > 1,
    tieWeakest: weakest.length > 1,
    dayMaster: {
      stem: dayStem,
      element: ELEMENT_STYLE[dayElement].ko,
      elementHanja: ELEMENT_STYLE[dayElement].hanja,
    },
  };
}

/** M1: "보완 기운 = 최약 오행" 단정 없이 중립적으로 요약합니다. (동점 안전) */
export function buildElementSummary(analysis: FiveElementsAnalysis, timeUnknown: boolean) {
  const { counts, total, ratios, strongest, weakest, tieStrongest, tieWeakest } = analysis;
  const distribution = ELEMENT_ORDER.map(
    (key) => `${ELEMENT_STYLE[key].ko} ${counts[key]}`
  ).join(" · ");
  const strongLabel = strongest
    .map((key) => `${ELEMENT_STYLE[key].ko}(${ELEMENT_STYLE[key].hanja})`)
    .join("·");
  const weakLabel = weakest
    .map((key) => `${ELEMENT_STYLE[key].ko}(${ELEMENT_STYLE[key].hanja})`)
    .join("·");
  const maxCount = Math.max(...strongest.map((key) => counts[key]));
  const minCount = Math.min(...weakest.map((key) => counts[key]));
  const ratioText = strongest
    .map((key) => `${ratios[key]}%`)
    .join("·");

  const lines = [
    `오행 분포: ${distribution} (총 ${total}글자${timeUnknown ? " · 시주 제외 3기둥" : ""})`,
    `가장 많은 오행${tieStrongest ? "(공동)" : ""}: ${strongLabel} ${maxCount}개 (${ratioText}) · 가장 적은 오행${tieWeakest ? "(공동)" : ""}: ${weakLabel} ${minCount}개`,
    `일간: ${analysis.dayMaster.stem}(${analysis.dayMaster.elementHanja}·${analysis.dayMaster.element})`,
  ];
  return lines;
}

function buildPillarTableBlock(params: {
  font: PDFFont;
  title: string;
  caption?: string;
  fourPillars: PdfPillar;
  fiveElements: PdfFiveElements | null | undefined;
  sipsin: Sipsin;
  accent: Color;
  accentTint: Color;
}): Block {
  const { font, title, caption, fourPillars, fiveElements, sipsin, accent, accentTint } = params;
  const raw = [
    String(fourPillars.year ?? "").trim(),
    String(fourPillars.month ?? "").trim(),
    String(fourPillars.day ?? "").trim(),
    String(fourPillars.time ?? "").trim(),
  ];
  const counts =
    fiveElements ?? countElementsFromPillars(raw);
  const analysis = buildElementAnalysisFromCounts(fourPillars, counts);
  const summaryLines = buildElementSummary(analysis, !raw[3]);

  const titleHeight = caption ? 36 : 26;
  const headerH = 24;
  const stemRowH = 52;
  const branchRowH = 52;
  const sipsinRowH = 42;
  const summaryGap = 10;
  const summaryLineH = 16;
  const tableH = headerH + stemRowH + branchRowH + sipsinRowH;
  const height = titleHeight + tableH + summaryGap + summaryLines.length * summaryLineH + 14;

  const labelW = 56;
  const colW = (CONTENT_W - labelW) / 4;
  const pillarLabels = ["연주", "월주", "일주", "시주"];
  const sipsinList = [sipsin.year, sipsin.month, sipsin.day, sipsin.time];

  return {
    height,
    draw: (page, topY) => {
      let y = topY;
      drawText(page, font, title, MARGIN_X, y - 14, 13.5, accent);
      if (caption) {
        drawText(page, font, caption, MARGIN_X, y - 29, 8.8, C.muted);
      }
      y -= titleHeight;

      const tableTop = y;
      const tableLeft = MARGIN_X;
      const tableW = CONTENT_W;

      // 헤더
      page.drawRectangle({
        x: tableLeft,
        y: tableTop - headerH,
        width: tableW,
        height: headerH,
        color: accent,
      });
      drawText(page, font, "구분", tableLeft + 14, tableTop - 16, 8.8, C.white);
      for (let col = 0; col < 4; col += 1) {
        const cellX = tableLeft + labelW + col * colW;
        drawTextCenter(
          page,
          font,
          pillarLabels[col],
          cellX + colW / 2,
          tableTop - 16,
          9.4,
          raw[col] ? C.white : C.goldSoft
        );
      }

      const drawRowLabel = (label: string, rowTop: number, rowH: number) => {
        page.drawRectangle({
          x: tableLeft,
          y: rowTop - rowH,
          width: labelW,
          height: rowH,
          color: accentTint,
        });
        drawText(page, font, label, tableLeft + 13, rowTop - rowH / 2 - 3.4, 8.6, accent);
      };

      // 천간 행
      let rowTop = tableTop - headerH;
      drawRowLabel("천간", rowTop, stemRowH);
      for (let col = 0; col < 4; col += 1) {
        const cellX = tableLeft + labelW + col * colW;
        page.drawRectangle({
          x: cellX,
          y: rowTop - stemRowH,
          width: colW,
          height: stemRowH,
          color: raw[col] ? C.white : C.rowAlt,
          borderColor: C.line,
          borderWidth: 0.5,
        });
        const stem = [...raw[col]][0] ?? "";
        if (!stem) {
          drawTextCenter(page, font, "미상", cellX + colW / 2, rowTop - stemRowH / 2 - 4, 11, C.faint);
          continue;
        }
        const element = STEM_ELEMENT[stem] ?? "earth";
        const style = ELEMENT_STYLE[element];
        page.drawRectangle({
          x: cellX + 8,
          y: rowTop - stemRowH + 8,
          width: 32,
          height: stemRowH - 16,
          color: style.tint,
          borderColor: style.main,
          borderWidth: 0.8,
        });
        drawTextCenter(page, font, stem, cellX + 24, rowTop - stemRowH / 2 - 6.2, 20, style.main);
        drawText(
          page,
          font,
          `${style.ko}(${style.hanja})`,
          cellX + 46,
          rowTop - stemRowH / 2 - 2.8,
          8.6,
          style.main
        );
        drawText(
          page,
          font,
          `${sipsinList[col]?.stem ?? ""}`,
          cellX + 46,
          rowTop - stemRowH / 2 - 14,
          7.6,
          C.muted
        );
      }

      // 지지 행
      rowTop -= stemRowH;
      drawRowLabel("지지", rowTop, branchRowH);
      for (let col = 0; col < 4; col += 1) {
        const cellX = tableLeft + labelW + col * colW;
        page.drawRectangle({
          x: cellX,
          y: rowTop - branchRowH,
          width: colW,
          height: branchRowH,
          color: raw[col] ? C.white : C.rowAlt,
          borderColor: C.line,
          borderWidth: 0.5,
        });
        const branch = [...raw[col]][1] ?? "";
        if (!branch) {
          drawTextCenter(page, font, "미상", cellX + colW / 2, rowTop - branchRowH / 2 - 4, 11, C.faint);
          continue;
        }
        const element = BRANCH_ELEMENT[branch] ?? "earth";
        const style = ELEMENT_STYLE[element];
        page.drawRectangle({
          x: cellX + 8,
          y: rowTop - branchRowH + 8,
          width: 32,
          height: branchRowH - 16,
          color: style.tint,
          borderColor: style.main,
          borderWidth: 0.8,
        });
        drawTextCenter(page, font, branch, cellX + 24, rowTop - branchRowH / 2 - 6.2, 20, style.main);
        drawText(
          page,
          font,
          `${style.ko}(${style.hanja})`,
          cellX + 46,
          rowTop - branchRowH / 2 - 2.8,
          8.6,
          style.main
        );
        drawText(
          page,
          font,
          (sipsinList[col]?.branch ?? []).join("·"),
          cellX + 46,
          rowTop - branchRowH / 2 - 14,
          7.2,
          C.muted
        );
      }

      // 십성 행
      rowTop -= branchRowH;
      drawRowLabel("십성", rowTop, sipsinRowH);
      for (let col = 0; col < 4; col += 1) {
        const cellX = tableLeft + labelW + col * colW;
        page.drawRectangle({
          x: cellX,
          y: rowTop - sipsinRowH,
          width: colW,
          height: sipsinRowH,
          color: raw[col] ? C.cream : C.rowAlt,
          borderColor: C.line,
          borderWidth: 0.5,
        });
        const item = sipsinList[col];
        if (!item) {
          drawTextCenter(page, font, "태어난 시간 모름", cellX + colW / 2, rowTop - sipsinRowH / 2 - 3, 8, C.faint);
          continue;
        }
        drawText(page, font, `천간 ${item.stem}`, cellX + 8, rowTop - 17, 8.2, C.inkSoft);
        const branchLine = clampText(font, `지지 ${item.branch.join("·")}`, 7.4, colW - 14);
        drawText(page, font, branchLine, cellX + 8, rowTop - 31, 7.4, C.muted);
      }

      // 바깥 테두리
      page.drawRectangle({
        x: tableLeft,
        y: tableTop - tableH,
        width: tableW,
        height: tableH,
        borderColor: C.lineStrong,
        borderWidth: 0.7,
      });

      y = tableTop - tableH - summaryGap;
      for (const line of summaryLines) {
        drawText(page, font, clampText(font, line, 9.2, CONTENT_W), MARGIN_X, y - 10, 9.2, C.inkSoft);
        y -= summaryLineH;
      }
    },
  };
}

function buildElementChartBlock(
  font: PDFFont,
  analysis: FiveElementsAnalysis,
  accent: Color
): Block {
  const titleH = 24;
  const rowH = 25;
  const footerH = 18;
  const height = titleH + rowH * 5 + footerH + 6;
  const maxCount = Math.max(...ELEMENT_ORDER.map((key) => analysis.counts[key]), 1);
  const barX = MARGIN_X + 62;
  const barW = 286;

  return {
    height,
    draw: (page, topY) => {
      let y = topY;
      drawText(page, font, "오행 비율", MARGIN_X, y - 13, 11.5, accent);
      y -= titleH;

      for (const key of ELEMENT_ORDER) {
        const style = ELEMENT_STYLE[key];
        const count = analysis.counts[key];
        const ratio = analysis.ratios[key];
        const rowTop = y;

        drawText(page, font, `${style.ko} ${style.hanja}`, MARGIN_X, rowTop - 15, 9.4, style.main);
        page.drawRectangle({
          x: barX,
          y: rowTop - 16,
          width: barW,
          height: 11,
          color: rgb(0.94, 0.95, 0.97),
        });
        const fillW = maxCount > 0 ? (count / maxCount) * barW : 0;
        if (fillW > 0) {
          page.drawRectangle({
            x: barX,
            y: rowTop - 16,
            width: fillW,
            height: 11,
            color: style.main,
          });
        }
        drawText(
          page,
          font,
          `${count}개 · ${ratio}%`,
          barX + barW + 12,
          rowTop - 15,
          8.8,
          C.inkSoft
        );
        y -= rowH;
      }

      drawText(
        page,
        font,
        `총 ${analysis.total}글자 기준 · 막대 길이는 가장 많은 오행(${maxCount}개) 대비 비율입니다.`,
        MARGIN_X,
        y - 10,
        8.2,
        C.muted
      );
    },
  };
}

function buildSectionLabelBlock(
  font: PDFFont,
  title: string,
  subtitle: string,
  accent: Color
): Block {
  const height = 48;
  return {
    height,
    keepWithNext: true,
    draw: (page, topY) => {
      page.drawRectangle({
        x: MARGIN_X,
        y: topY - 27,
        width: 4,
        height: 24,
        color: accent,
      });
      drawText(page, font, title, MARGIN_X + 13, topY - 21, 18, C.ink);
      drawText(page, font, clampText(font, subtitle, 8.8, CONTENT_W - 14), MARGIN_X + 13, topY - 37, 8.8, C.muted);
    },
  };
}

function buildDaYunBlock(font: PDFFont, daYun: DaYunResult): Block {
  const titleH = 40;
  const headerH = 22;
  const rowH = 21;
  const rows = daYun.items.slice(0, 10);
  const tableH = headerH + rows.length * rowH;
  const height = titleH + tableH + 12;
  const widths = [95, 160, 114, 114];
  const headers = ["대운", "기간(년)", "나이(세는나이)", "만 나이(근사)"];
  const currentYear = new Date(Date.now() + 9 * 60 * 60 * 1000).getUTCFullYear();

  return {
    height,
    draw: (page, topY) => {
      let y = topY;
      drawText(page, font, "대운(大運)", MARGIN_X, y - 13, 11.5, C.ink);
      drawText(
        page,
        font,
        clampText(
          font,
          `${daYun.forward ? "순행" : "역행"} · ${daYun.startText}${daYun.startDate ? ` (${daYun.startDate}경)` : ""} · 나이는 한국식 세는나이(만 나이는 세는나이-1 근사)`,
          8.4,
          CONTENT_W
        ),
        MARGIN_X,
        y - 28,
        8.4,
        C.muted
      );
      y -= titleH;

      const tableTop = y;
      const tableLeft = MARGIN_X;
      page.drawRectangle({
        x: tableLeft,
        y: tableTop - headerH,
        width: CONTENT_W,
        height: headerH,
        color: C.headerBg,
      });
      let x = tableLeft;
      for (let index = 0; index < headers.length; index += 1) {
        drawText(page, font, headers[index], x + 10, tableTop - 15, 8.2, C.muted);
        x += widths[index];
      }

      rows.forEach((item, rowIndex) => {
        const rowTop = tableTop - headerH - rowIndex * rowH;
        const isCurrent = currentYear >= item.startYear && currentYear <= item.endYear;
        if (isCurrent) {
          page.drawRectangle({
            x: tableLeft,
            y: rowTop - rowH,
            width: CONTENT_W,
            height: rowH,
            color: C.highlight,
          });
        }
        const cells = [
          item.ganZhi,
          `${item.startYear} ~ ${item.endYear}`,
          `${item.startAge} ~ ${item.endAge}세`,
          `${item.startAgeInternational} ~ ${item.endAgeInternational}세`,
        ];
        let cx = tableLeft;
        for (let col = 0; col < cells.length; col += 1) {
          drawText(
            page,
            font,
            cells[col],
            cx + 10,
            rowTop - 14.5,
            9.1,
            col === 0 ? C.ink : C.inkSoft
          );
          cx += widths[col];
        }
        page.drawLine({
          start: { x: tableLeft, y: rowTop - rowH },
          end: { x: RIGHT_X, y: rowTop - rowH },
          thickness: 0.4,
          color: C.line,
        });
      });
      page.drawRectangle({
        x: tableLeft,
        y: tableTop - tableH,
        width: CONTENT_W,
        height: tableH,
        borderColor: C.lineStrong,
        borderWidth: 0.6,
      });
    },
  };
}

function buildSeWoonBlock(font: PDFFont, yearLuck: YearLuck[], dayStem: string): Block {
  const titleH = 36;
  const headerH = 22;
  const rowH = 21;
  const tableH = headerH + yearLuck.length * rowH;
  const height = titleH + tableH + 12;
  const widths = [90, 90, 150, 153];
  const headers = ["연도", "세운", "천간 십성", "지지 본기 십성"];
  const currentYear = new Date(Date.now() + 9 * 60 * 60 * 1000).getUTCFullYear();

  return {
    height,
    draw: (page, topY) => {
      let y = topY;
      drawText(page, font, "세운(歲運)", MARGIN_X, y - 13, 11.5, C.ink);
      drawText(
        page,
        font,
        "세운은 양력 1월 1일이 아니라 입춘부터 바뀝니다. (표: 1월 1일 기준 달력 연도별 간지)",
        MARGIN_X,
        y - 28,
        8.4,
        C.muted
      );
      y -= titleH;
      const tableTop = y;
      page.drawRectangle({
        x: MARGIN_X,
        y: tableTop - headerH,
        width: CONTENT_W,
        height: headerH,
        color: C.headerBg,
      });
      let x = MARGIN_X;
      for (let index = 0; index < headers.length; index += 1) {
        drawText(page, font, headers[index], x + 10, tableTop - 15, 8.2, C.muted);
        x += widths[index];
      }
      yearLuck.forEach((item, rowIndex) => {
        const rowTop = tableTop - headerH - rowIndex * rowH;
        if (item.year === currentYear) {
          page.drawRectangle({
            x: MARGIN_X,
            y: rowTop - rowH,
            width: CONTENT_W,
            height: rowH,
            color: C.highlight,
          });
        }
        const stem = item.ganZhi[0] ?? "";
        const branch = item.ganZhi[1] ?? "";
        const mainHiddenChar = branch ? getBranchMainStem(branch) : "";
        const cells = [
          `${item.year}년`,
          item.ganZhi,
          getTenGod(dayStem, stem),
          mainHiddenChar ? `${getTenGod(dayStem, mainHiddenChar)} (${mainHiddenChar})` : "",
        ];
        let cx = MARGIN_X;
        for (let col = 0; col < cells.length; col += 1) {
          drawText(page, font, cells[col], cx + 10, rowTop - 14.5, 9.1, col === 1 ? C.ink : C.inkSoft);
          cx += widths[col];
        }
        page.drawLine({
          start: { x: MARGIN_X, y: rowTop - rowH },
          end: { x: RIGHT_X, y: rowTop - rowH },
          thickness: 0.4,
          color: C.line,
        });
      });
      page.drawRectangle({
        x: MARGIN_X,
        y: tableTop - tableH,
        width: CONTENT_W,
        height: tableH,
        borderColor: C.lineStrong,
        borderWidth: 0.6,
      });
    },
  };
}

function getBranchMainStem(branch: string) {
  const map: Record<string, string> = {
    子: "癸",
    丑: "己",
    寅: "甲",
    卯: "乙",
    辰: "戊",
    巳: "丙",
    午: "丁",
    未: "己",
    申: "庚",
    酉: "辛",
    戌: "戊",
    亥: "壬",
  };
  return map[branch] ?? "";
}

function buildMonthLuckBlock(
  font: PDFFont,
  group: { year: number; months: MonthLuck[] },
  dayStem: string
): Block {
  const titleH = 34;
  const headerH = 22;
  const rowH = 19;
  const rows = group.months;
  const tableH = headerH + rows.length * rowH;
  const height = titleH + tableH + 12;
  const widths = [82, 56, 200, 145];
  const headers = ["월", "월건", "절입 기간 (한국 표준시)", "십성(천간 / 지지 본기)"];

  return {
    height,
    keepWithNext: false,
    draw: (page, topY) => {
      let y = topY;
      drawText(page, font, `월운(月運) — ${group.year}년`, MARGIN_X, y - 13, 11.5, C.ink);
      drawText(
        page,
        font,
        "1월(소한~입춘 전)은 전년도 연간의 마지막 월건입니다. 절입 시각은 한국 표준시 기준입니다.",
        MARGIN_X,
        y - 27,
        8.2,
        C.muted
      );
      y -= titleH;
      const tableTop = y;
      page.drawRectangle({
        x: MARGIN_X,
        y: tableTop - headerH,
        width: CONTENT_W,
        height: headerH,
        color: C.headerBg,
      });
      let x = MARGIN_X;
      for (let index = 0; index < headers.length; index += 1) {
        drawText(page, font, headers[index], x + 9, tableTop - 15, 8.0, C.muted);
        x += widths[index];
      }
      rows.forEach((item, rowIndex) => {
        const rowTop = tableTop - headerH - rowIndex * rowH;
        if (rowIndex % 2 === 1) {
          page.drawRectangle({
            x: MARGIN_X,
            y: rowTop - rowH,
            width: CONTENT_W,
            height: rowH,
            color: C.rowAlt,
          });
        }
        const startDate = shortMonthDay(item.startDate);
        const endDate = shortMonthDay(item.endDate);
        const period = `${startDate} ${item.startTime} ~ ${endDate} ${item.endTime}`;
        const stem = item.ganZhi[0] ?? "";
        const branch = item.ganZhi[1] ?? "";
        const mainHiddenChar = getBranchMainStem(branch);
        const sipsinText = `${getTenGod(dayStem, stem)} / ${
          mainHiddenChar ? getTenGod(dayStem, mainHiddenChar) : ""
        }`;
        const cells = [`${item.month}월`, item.ganZhi, period, sipsinText];
        let cx = MARGIN_X;
        for (let col = 0; col < cells.length; col += 1) {
          drawText(page, font, cells[col], cx + 9, rowTop - 13.2, col === 1 ? 8.8 : 8.2, col === 1 ? C.ink : C.inkSoft);
          cx += widths[col];
        }
        page.drawLine({
          start: { x: MARGIN_X, y: rowTop - rowH },
          end: { x: RIGHT_X, y: rowTop - rowH },
          thickness: 0.35,
          color: C.line,
        });
      });
      page.drawRectangle({
        x: MARGIN_X,
        y: tableTop - tableH,
        width: CONTENT_W,
        height: tableH,
        borderColor: C.lineStrong,
        borderWidth: 0.6,
      });
    },
  };
}

function shortMonthDay(dateText: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateText ?? "");
  if (!match) return dateText || "";
  return `${Number(match[2])}/${Number(match[3])}`;
}

function buildTocBlocks(
  font: PDFFont,
  headings: string[],
  headingPageMap: Map<number, number>,
  accent: Color
): Block[] {
  if (headings.length === 0) return [];
  const blocks: Block[] = [];
  blocks.push({
    height: 44,
    keepWithNext: true,
    pageBreakBefore: true,
    draw: (page, topY) => {
      drawText(page, font, "목차", MARGIN_X, topY - 18, 16, C.ink);
      page.drawLine({
        start: { x: MARGIN_X, y: topY - 28 },
        end: { x: RIGHT_X, y: topY - 28 },
        thickness: 0.8,
        color: accent,
      });
    },
  });

  headings.forEach((heading, index) => {
    const lines = wrapText(font, heading, 10.4, CONTENT_W - 44);
    const lineH = 16.5;
    const height = lines.length * lineH + 5;
    blocks.push({
      height,
      draw: (page, topY) => {
        lines.forEach((line, lineIndex) => {
          drawText(page, font, line, MARGIN_X + 4, topY - 12 - lineIndex * lineH, 10.4, C.inkSoft);
        });
        const pageNumber = headingPageMap.get(index);
        if (pageNumber) {
          drawTextRight(page, font, `${pageNumber}`, RIGHT_X - 2, topY - 12, 10.2, C.muted);
        }
      },
    });
  });

  blocks.push({ height: 16, draw: () => {} });
  return blocks;
}

/* ───────────────────────── 본문 블록 ───────────────────────── */

const HEADING_PALETTE: Color[] = [
  rgb(0.11, 0.28, 0.52),
  rgb(0.12, 0.4, 0.28),
  rgb(0.6, 0.3, 0.12),
  rgb(0.4, 0.22, 0.52),
  rgb(0.56, 0.2, 0.28),
  rgb(0.55, 0.38, 0.08),
  rgb(0.1, 0.36, 0.44),
  rgb(0.3, 0.33, 0.38),
];

function buildHeadingBlock(
  font: PDFFont,
  text: string,
  index: number,
  headingIndex: number,
  productId?: string
): Block {
  const color = HEADING_PALETTE[index % HEADING_PALETTE.length];
  const lines = wrapText(font, text, 15.5, CONTENT_W - 18);
  const lineH = 23;
  const height = lines.length * lineH + 22;

  return {
    height,
    keepWithNext: true,
    headingIndex,
    headingText: text,
    draw: (page, topY) => {
      page.drawRectangle({
        x: MARGIN_X,
        y: topY - height + 8,
        width: 3.5,
        height: height - 15,
        color,
      });
      lines.forEach((line, lineIndex) => {
        drawText(page, font, line, MARGIN_X + 14, topY - 17 - lineIndex * lineH, 15.5, color);
      });
    },
  };
}

function buildBodyLineBlock(font: PDFFont, text: string): Block {
  return {
    height: BODY_LINE_HEIGHT,
    draw: (page, topY) => {
      drawText(page, font, text, MARGIN_X, topY - 14.5, BODY_SIZE, C.ink);
    },
  };
}

/* ───────────────────────── 표지 ───────────────────────── */

function drawCover(
  page: PDFPage,
  font: PDFFont,
  info: {
    productName: string;
    customerName: string;
    birthDate: string;
    birthTime: string;
    gender: string;
    orderNumber: string;
    generatedAt: string;
    fourPillars: PdfPillar | null;
    sipsin: Sipsin | null;
    dstNote?: string;
  }
) {
  // 배경
  page.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: C.navy });
  // 상단 장식 띠
  page.drawRectangle({ x: 0, y: PAGE_H - 10, width: PAGE_W, height: 10, color: C.gold });
  // 안쪽 프레임
  page.drawRectangle({
    x: 26,
    y: 26,
    width: PAGE_W - 52,
    height: PAGE_H - 52,
    borderColor: rgb(0.55, 0.45, 0.28),
    borderWidth: 0.7,
  });

  drawText(page, font, "DAON SAJU  ·  AI SAJU REPORT", 56, PAGE_H - 68, 9, C.goldSoft);
  drawTextRight(page, font, "사주 원국과 흐름을 한 권으로", RIGHT_X, PAGE_H - 68, 9, rgb(0.65, 0.68, 0.76));

  drawText(page, font, info.productName || "사주 분석", 56, PAGE_H - 168, 15, C.gold);
  drawText(page, font, "AI 사주 리포트", 56, PAGE_H - 218, 36, C.white);
  page.drawLine({
    start: { x: 56, y: PAGE_H - 238 },
    end: { x: 128, y: PAGE_H - 238 },
    thickness: 2.4,
    color: C.gold,
  });

  let infoY = PAGE_H - 278;
  if (info.customerName) {
    drawText(page, font, `${info.customerName} 님`, 56, infoY, 17, C.white);
    infoY -= 26;
  }
  const birthParts = [
    info.birthDate ? `양력 ${info.birthDate}` : "",
    info.birthTime ? (isUnknownTime(info.birthTime) ? "태어난 시간 모름(시주 제외)" : `태어난 시간 ${info.birthTime}`) : "",
    info.gender,
  ].filter(Boolean);
  if (birthParts.length > 0) {
    drawText(page, font, birthParts.join("  ·  "), 56, infoY, 10.5, rgb(0.79, 0.82, 0.88));
    infoY -= 18;
  }
  if (info.dstNote) {
    drawText(page, font, clampText(font, info.dstNote, 8.6, CONTENT_W), 56, infoY, 8.6, C.goldSoft);
    infoY -= 16;
  }

  // 표지 원국 카드
  if (info.fourPillars) {
    const pillars = [
      { label: "연주", value: info.fourPillars.year },
      { label: "월주", value: info.fourPillars.month },
      { label: "일주", value: info.fourPillars.day },
      { label: "시주", value: info.fourPillars.time },
    ];
    const cardW = 100;
    const gap = 12;
    const totalW = cardW * 4 + gap * 3;
    const startX = (PAGE_W - totalW) / 2;
    const cardH = 158;
    const cardTop = 430;

    pillars.forEach((pillar, index) => {
      const x = startX + index * (cardW + gap);
      const stem = [...pillar.value][0] ?? "";
      const branch = [...pillar.value][1] ?? "";
      const stemElement = stem ? STEM_ELEMENT[stem] : null;
      const branchElement = branch ? BRANCH_ELEMENT[branch] : null;

      page.drawRectangle({
        x,
        y: cardTop - cardH,
        width: cardW,
        height: cardH,
        color: rgb(0.13, 0.17, 0.28),
        borderColor: pillar.value ? rgb(0.35, 0.39, 0.5) : rgb(0.22, 0.26, 0.36),
        borderWidth: 0.8,
      });
      if (stemElement) {
        page.drawRectangle({
          x,
          y: cardTop - 4,
          width: cardW,
          height: 4,
          color: ELEMENT_STYLE[stemElement].bright,
        });
      }
      drawTextCenter(page, font, pillar.label, x + cardW / 2, cardTop - 22, 8.8, rgb(0.66, 0.7, 0.8));

      if (!pillar.value) {
        drawTextCenter(page, font, "미상", x + cardW / 2, cardTop - 80, 20, rgb(0.46, 0.5, 0.6));
        drawTextCenter(page, font, "태어난 시간 모름", x + cardW / 2, cardTop - 104, 7.8, rgb(0.5, 0.54, 0.64));
        return;
      }

      drawTextCenter(
        page,
        font,
        stem,
        x + cardW / 2,
        cardTop - 68,
        29,
        ELEMENT_STYLE[stemElement ?? "earth"].bright
      );
      drawTextCenter(
        page,
        font,
        branch,
        x + cardW / 2,
        cardTop - 104,
        29,
        ELEMENT_STYLE[branchElement ?? "earth"].bright
      );

      const stemStyle = ELEMENT_STYLE[stemElement ?? "earth"];
      const branchStyle = ELEMENT_STYLE[branchElement ?? "earth"];
      drawTextCenter(
        page,
        font,
        `${stemStyle.ko}(${stemStyle.hanja}) · ${branchStyle.ko}(${branchStyle.hanja})`,
        x + cardW / 2,
        cardTop - 126,
        7.8,
        rgb(0.7, 0.74, 0.84)
      );

      const pillarSipsin =
        index === 0
          ? info.sipsin?.year
          : index === 1
            ? info.sipsin?.month
            : index === 2
              ? info.sipsin?.day
              : info.sipsin?.time;
      if (pillarSipsin) {
        const label = pillarSipsin.stem === "일간(나)" ? "일간" : pillarSipsin.stem;
        drawTextCenter(page, font, label, x + cardW / 2, cardTop - 144, 7.8, C.goldSoft);
      }
    });
  }

  // 하단 정보
  const footerY = 118;
  page.drawLine({
    start: { x: 56, y: footerY },
    end: { x: RIGHT_X, y: footerY },
    thickness: 0.5,
    color: rgb(0.3, 0.34, 0.45),
  });
  if (info.orderNumber) {
    drawText(page, font, `주문번호 ${info.orderNumber}`, 56, footerY - 22, 9.2, rgb(0.7, 0.74, 0.84));
  }
  if (info.generatedAt) {
    drawTextRight(page, font, `발행일 ${formatGeneratedAt(info.generatedAt)}`, RIGHT_X, footerY - 22, 9.2, rgb(0.7, 0.74, 0.84));
  }
  drawText(
    page,
    font,
    "이 리포트는 전통 사주 해석을 참고한 AI 콘텐츠이며 미래를 확정적으로 예측하지 않습니다.",
    56,
    66,
    8.2,
    rgb(0.52, 0.56, 0.67)
  );
  drawText(page, font, "다온 사주  ·  카카오톡 채널 ‘다온 사주’", 56, 48, 8.2, C.goldSoft);
}

function formatGeneratedAt(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

/* ───────────────────────── 페이지 머리·꼬리 ───────────────────────── */

function drawPageChrome(
  page: PDFPage,
  font: PDFFont,
  productName: string,
  footerLeft: string,
  pageNumber: number,
  totalPages: number
) {
  drawText(page, font, "다온 사주", MARGIN_X, PAGE_H - 52, 9.2, C.gold);
  drawTextRight(page, font, productName, RIGHT_X, PAGE_H - 52, 8.8, C.muted);
  page.drawLine({
    start: { x: MARGIN_X, y: PAGE_H - 62 },
    end: { x: RIGHT_X, y: PAGE_H - 62 },
    thickness: 0.6,
    color: C.line,
  });

  page.drawLine({
    start: { x: MARGIN_X, y: 62 },
    end: { x: RIGHT_X, y: 62 },
    thickness: 0.5,
    color: C.line,
  });
  drawText(page, font, clampText(font, footerLeft, 8.2, 380), MARGIN_X, 45, 8.2, C.muted);
  drawTextRight(page, font, `${pageNumber} / ${totalPages}`, RIGHT_X, 45, 8.2, C.muted);
}

/* ───────────────────────── 메인 빌더 ───────────────────────── */

export async function buildSajuPdf(input: PdfSajuInput): Promise<Buffer> {
  const {
    result,
    productId,
    productName = "사주 분석",
    birthDate = "",
    birthTime = "",
    gender = "",
    customerName = "",
    orderNumber = "",
    generatedAt = "",
    fourPillars = null,
    fiveElements = null,
    partnerName = "",
    partnerFourPillars = null,
    partnerFiveElements = null,
  } = input;

  // 원국·대운·세운·월운 데이터가 직접 주어지지 않으면 입력값으로 계산합니다.
  let computed: ReturnType<typeof calculateSaju> | null = null;
  if ((!fourPillars || !fiveElements) && birthDate && gender) {
    computed = calculateSaju(birthDate, birthTime || "", gender, {
      dstCorrection: input.dstCorrection !== false,
    });
  }
  const effectiveFourPillars: PdfPillar | null =
    fourPillars ?? computed?.fourPillars ?? null;
  const effectiveFiveElements: PdfFiveElements | null =
    fiveElements ?? computed?.fiveElements ?? null;
  const timeUnknown = Boolean(
    effectiveFourPillars &&
      (!String(effectiveFourPillars.time ?? "").trim() || isUnknownTime(birthTime))
  );
  const customerSipsin: Sipsin | null = input.sipsin ?? (effectiveFourPillars ? buildSipsin(effectiveFourPillars) : null);
  const customerElementAnalysis: FiveElementsAnalysis | null =
    input.elementAnalysis ??
    (effectiveFourPillars && effectiveFiveElements
      ? buildElementAnalysisFromCounts(effectiveFourPillars, effectiveFiveElements)
      : null);

  let daYun: DaYunResult | null = input.daYun ?? null;
  if (!daYun && birthDate && gender) {
    daYun = calculateDaYun(birthDate, birthTime || "", gender, {
      dstCorrection: input.dstCorrection !== false,
    });
  }
  let partnerDaYun: DaYunResult | null = input.partnerDaYun ?? null;
  if (!partnerDaYun && partnerFourPillars && input.partnerName) {
    // partner birth info is not passed separately; skip safely
    partnerDaYun = null;
  }
  const yearLuck: YearLuck[] = input.yearLuck ?? getUpcomingYearLuck(4);
  const monthLuck: { year: number; months: MonthLuck[] }[] =
    input.monthLuck ?? getUpcomingMonthLuck();

  const partnerSipsin = partnerFourPillars ? buildSipsin(partnerFourPillars) : null;
  const partnerElementAnalysis =
    partnerFourPillars && partnerFiveElements
      ? buildElementAnalysisFromCounts(partnerFourPillars, partnerFiveElements)
      : null;

  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  pdfDoc.setTitle(`AI 사주 리포트 · ${productName}`);
  pdfDoc.setAuthor("다온 사주");
  pdfDoc.setSubject("사주 원국과 운세 해석 리포트");
  pdfDoc.setCreator("다온 사주 (ai-saju)");
  pdfDoc.setProducer("다온 사주 PDF Engine (pdf-lib)");
  const creationDate = generatedAt ? new Date(generatedAt) : new Date();
  if (!Number.isNaN(creationDate.getTime())) {
    pdfDoc.setCreationDate(creationDate);
    pdfDoc.setModificationDate(creationDate);
  }

  // 주의: 이 폰트(Noto Sans CJK KR 서브셋)에 pdf-lib의 subset:true 를 적용하면
  // fontkit 재서브셋 과정에서 일부 한글 글리프가 비어 나오는 문제가 있어
  // 이미 서브셋된 폰트를 통째로 임베드합니다. (PDF 약 1.1MB)
  const font = await pdfDoc.embedFont(loadFontBytes(), {
    subset: false,
    customName: "NotoSansKR-Regular",
  });

  const dstNote = input.dstNote ?? (computed?.dst.applied ? computed.dst.note : undefined);

  /* 1) 표지 */
  const coverPage = pdfDoc.addPage([PAGE_W, PAGE_H]);
  drawCover(coverPage, font, {
    productName,
    customerName,
    birthDate,
    birthTime,
    gender,
    orderNumber,
    generatedAt,
    fourPillars: effectiveFourPillars,
    sipsin: customerSipsin,
    dstNote,
  });

  /* 2) 내용 블록 구성 */
  const blocks: Block[] = [];
  let headingCounter = 0;

  // 고객 원국 + 오행 차트
  if (effectiveFourPillars && customerSipsin) {
    blocks.push(
      buildSectionLabelBlock(
        font,
        "사주 원국 (四柱 原局)",
        "프로그램이 계산한 원국입니다. 절입 시각은 한국 표준시(KST) 기준으로 보정했습니다.",
        C.navy
      )
    );
    blocks.push(
      buildPillarTableBlock({
        font,
        title: customerName ? `${customerName} 님의 사주 원국` : "사주 원국",
        caption: "천간·지지의 오행과 십성(일간 기준)입니다. 왼쪽 표시는 일간(나)을 기준으로 한 십성입니다.",
        fourPillars: effectiveFourPillars,
        fiveElements: effectiveFiveElements,
        sipsin: customerSipsin,
        accent: C.navy,
        accentTint: rgb(0.93, 0.95, 0.98),
      })
    );
    if (customerElementAnalysis) {
      blocks.push(buildElementChartBlock(font, customerElementAnalysis, C.navy));
    }
    blocks.push({ height: 12, draw: () => {} });
  }

  // 궁합 상대방 원국
  if (partnerFourPillars && partnerSipsin) {
    blocks.push(
      buildSectionLabelBlock(
        font,
        "상대방 사주 원국",
        "두 사람의 사주와 오행을 비교해 궁합을 풀었습니다.",
        C.plum
      )
    );
    blocks.push(
      buildPillarTableBlock({
        font,
        title: `${partnerName ? `${partnerName} ` : "상대방 "}사주 원국`,
        caption: "상대방의 천간·지지 오행과 십성입니다.",
        fourPillars: partnerFourPillars,
        fiveElements: partnerFiveElements,
        sipsin: partnerSipsin,
        accent: C.plum,
        accentTint: C.plumSoft,
      })
    );
    if (partnerElementAnalysis) {
      blocks.push(buildElementChartBlock(font, partnerElementAnalysis, C.plum));
    }
    blocks.push({ height: 12, draw: () => {} });
  }

  // 대운·세운·월운
  const dayStem = [...String(effectiveFourPillars?.day ?? "")][0] ?? "";
  const hasFortuneTables = Boolean(daYun) || yearLuck.length > 0 || monthLuck.length > 0;
  if (hasFortuneTables) {
    blocks.push(
      buildSectionLabelBlock(
        font,
        "운세 한눈에 보기",
        "대운·세운·월운을 표로 정리했습니다. 절입 시각은 한국 표준시 기준입니다.",
        C.navy
      )
    );
    if (daYun) {
      blocks.push(buildDaYunBlock(font, daYun));
      blocks.push({ height: 10, draw: () => {} });
    }
    if (yearLuck.length > 0 && dayStem) {
      blocks.push(buildSeWoonBlock(font, yearLuck, dayStem));
      blocks.push({ height: 10, draw: () => {} });
    }
    if (dayStem) {
      for (const group of monthLuck) {
        if (group.months.length === 0) continue;
        blocks.push(buildMonthLuckBlock(font, group, dayStem));
        blocks.push({ height: 10, draw: () => {} });
      }
    }
  }

  // 목차 (placeholder 블록 — 쪽수는 레이아웃 후 채워집니다)
  const headingTexts = extractHeadings(result, productId);
  const headingPageMap = new Map<number, number>();
  const tocBlocks = buildTocBlocks(font, headingTexts, headingPageMap, C.gold);
  blocks.push(...tocBlocks);

  // 본문
  const normalized = normalizeText(result);
  const rawLines = normalized.split("\n");
  let headingIndexInBody = 0;

  for (const paragraph of rawLines) {
    if (!paragraph.trim()) {
      blocks.push({ height: 8, draw: () => {} });
      continue;
    }

    if (isHeadingLine(paragraph, productId)) {
      const headingIndex = headingCounter;
      headingCounter += 1;
      blocks.push(
        buildHeadingBlock(font, paragraph.trim(), headingIndex, headingIndex, productId)
      );
      headingIndexInBody += 1;
      continue;
    }

    const wrapped = wrapText(font, paragraph.trim(), BODY_SIZE, CONTENT_W);
    for (const line of wrapped) {
      blocks.push(buildBodyLineBlock(font, line));
    }
  }
  void headingIndexInBody;

  // 마무리 안내
  blocks.push({ height: 14, draw: () => {} });
  const noticeLines = [
    "※ 본 리포트는 전통 사주 해석을 참고한 AI 콘텐츠이며 미래를 확정적으로 예측하지 않습니다.",
    "※ 원국 표의 오행 표시는 천간·지지의 기본 오행 기준이며, 절입 경계는 한국 표준시(KST)로 보정했습니다.",
    "※ 서머타임(일광절약시간) 기간 출생은 표준시로 환산해 계산했습니다. (해제 옵션으로 입력한 경우 제외)",
  ];
  for (const notice of noticeLines) {
    const wrapped = wrapText(font, notice, 8.8, CONTENT_W);
    for (const line of wrapped) {
      blocks.push({
        height: 14.5,
        draw: (page, topY) => {
          drawText(page, font, line, MARGIN_X, topY - 10, 8.8, C.muted);
        },
      });
    }
  }

  /* 3) 페이지 나누기 */
  type PlacedBlock = { block: Block; topY: number };
  const pages: PlacedBlock[][] = [];
  let currentPage: PlacedBlock[] = [];
  let cursor = CONTENT_TOP;

  const newPage = () => {
    if (currentPage.length > 0) pages.push(currentPage);
    currentPage = [];
    cursor = CONTENT_TOP;
  };

  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index];

    if (block.pageBreakBefore && currentPage.length > 0) {
      newPage();
    }

    const needed = block.height;
    let reserving = needed;
    if (block.keepWithNext && index + 1 < blocks.length) {
      // 다음 블록이 큰 표라면 제목이 페이지 끝에 홀로 남지 않도록 표 높이까지 확보합니다.
      reserving += Math.min(blocks[index + 1].height, 420);
    }

    if (cursor - reserving < CONTENT_BOTTOM && currentPage.length > 0) {
      newPage();
    }

    currentPage.push({ block, topY: cursor });
    cursor -= block.height;

    if (block.headingIndex !== undefined) {
      // 내용 페이지는 표지(1쪽) 다음부터 시작 → 절대 쪽수 = 내용 페이지 인덱스 + 2
      headingPageMap.set(block.headingIndex, pages.length + 2);
    }
  }
  if (currentPage.length > 0) pages.push(currentPage);

  /* 4) 내용 페이지 렌더링 */
  const footerLeft = ["AI 사주 리포트", productName, orderNumber || ""]
    .filter(Boolean)
    .join(" · ");
  const totalPages = pages.length + 1;

  pages.forEach((placedBlocks, pageIndex) => {
    const page = pdfDoc.addPage([PAGE_W, PAGE_H]);
    drawPageChrome(page, font, productName, footerLeft, pageIndex + 2, totalPages);
    for (const placed of placedBlocks) {
      placed.block.draw(page, placed.topY);
    }
  });

  const bytes = await pdfDoc.save();
  return Buffer.from(bytes);
}
