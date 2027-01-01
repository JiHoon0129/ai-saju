// AI 사주 결과를 PDF로 만드는 순수 함수 모음.
// 기존 app/api/admin-pdf/route.ts 의 PDF 생성 로직을 옮겨 재사용하고,
// 원국(四柱 原局) 표·오행 분포·섹션 제목 서식·페이지 번호·자동 줄바꿈을 추가했습니다.
// 페이지 수 제한은 없습니다. 내용이 길면 필요한 만큼 페이지를 이어서 만듭니다.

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
  productName?: string;
  birthDate?: string;
  birthTime?: string;
  gender?: string;
  customerName?: string;
  orderNumber?: string;
  generatedAt?: string;
  fourPillars?: PdfPillar | null;
  fiveElements?: PdfFiveElements | null;
  partnerName?: string;
  partnerFourPillars?: PdfPillar | null;
  partnerFiveElements?: PdfFiveElements | null;
};

const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const LEFT_X = 50;
const RIGHT_X = 545;
const TOP_Y = 792;
const BOTTOM_Y = 68;

const BODY_SIZE = 11;
const BODY_LINE_HEIGHT = 18;

const STEM_ELEMENT: Record<string, string> = {
  甲: "목",
  乙: "목",
  丙: "화",
  丁: "화",
  戊: "토",
  己: "토",
  庚: "금",
  辛: "금",
  壬: "수",
  癸: "수",
};

const BRANCH_ELEMENT: Record<string, string> = {
  子: "수",
  丑: "토",
  寅: "목",
  卯: "목",
  辰: "토",
  巳: "화",
  午: "화",
  未: "토",
  申: "금",
  酉: "금",
  戌: "토",
  亥: "수",
};

const ELEMENT_LABELS: Array<{ key: keyof PdfFiveElements; ko: string; hanja: string }> = [
  { key: "wood", ko: "목", hanja: "木" },
  { key: "fire", ko: "화", hanja: "火" },
  { key: "earth", ko: "토", hanja: "土" },
  { key: "metal", ko: "금", hanja: "金" },
  { key: "water", ko: "수", hanja: "水" },
];

const HEADING_COLORS: Array<[number, number, number]> = [
  [0.14, 0.36, 0.66],
  [0.16, 0.52, 0.34],
  [0.72, 0.36, 0.14],
  [0.5, 0.28, 0.66],
  [0.69, 0.21, 0.32],
  [0.76, 0.5, 0.08],
  [0.1, 0.46, 0.56],
  [0.38, 0.38, 0.38],
];

const COLOR_DARK: [number, number, number] = [0.1, 0.1, 0.12];
const COLOR_INFO: [number, number, number] = [0.28, 0.28, 0.32];
const COLOR_MUTED: [number, number, number] = [0.42, 0.42, 0.46];
const COLOR_NOTICE: [number, number, number] = [0.4, 0.4, 0.44];

function toUtf16Hex(text: string) {
  const bytes: number[] = [];

  for (const char of text) {
    const codePoint = char.codePointAt(0) ?? 0;

    if (codePoint <= 0xffff) {
      bytes.push((codePoint >> 8) & 0xff, codePoint & 0xff);
    } else {
      const value = codePoint - 0x10000;
      const high = 0xd800 + (value >> 10);
      const low = 0xdc00 + (value & 0x3ff);
      bytes.push(
        (high >> 8) & 0xff,
        high & 0xff,
        (low >> 8) & 0xff,
        low & 0xff
      );
    }
  }

  return bytes.map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function escapePdfText(text: string) {
  return `<${toUtf16Hex(text)}>`;
}

function normalizeText(text: string) {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\t/g, "    ")
    .split("\n")
    // AI가 가끔 남기는 Markdown 기호는 PDF에서는 정리해서 보여줍니다.
    .map((line) => line.replace(/^\s*#{1,6}\s*/, "").replace(/\*\*/g, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * 글자 폭을 em 단위로 셉니다.
 * 이 PDF가 쓰는 한글 CID 폰트(HYSMyeongJo-Medium, DW 1000)는
 * 한글뿐 아니라 영문·숫자·기호도 모두 전각(1em)으로 그려지므로
 * 모든 글자를 1em(1글자 = 1em)로 계산합니다.
 */
function measureTextEm(text: string) {
  return Array.from(text).length;
}

/** 본문 한 줄을 최대 글자 수(em)에 맞춰 줄바꿈합니다. 가능하면 띄어쓰기에서 끊습니다. */
function wrapLine(text: string, maxEm = 43) {
  const lines: string[] = [];
  let current = "";

  for (const char of text) {
    if (current.length >= maxEm && current.length > 0) {
      // 최근 12글자 안에 띄어쓰기가 있으면 그곳에서 끊어 단어가 덜 깨지게 합니다.
      const spaceIndex = current.lastIndexOf(" ");
      if (spaceIndex > 0 && current.length - spaceIndex <= 12) {
        const head = current.slice(0, spaceIndex);
        const tail = current.slice(spaceIndex + 1);
        if (head.trim()) lines.push(head.trimEnd());
        current = tail + char;
        continue;
      }

      lines.push(current);
      current = char === " " ? "" : char;
      continue;
    }

    current += char;
  }

  if (current.trim()) lines.push(current.trimEnd());
  return lines;
}

function isHeadingLine(line: string) {
  return /^\s*\d{1,2}\s*[\.\)]\s*\S+/.test(line);
}

function headingColor(index: number): [number, number, number] {
  return HEADING_COLORS[index % HEADING_COLORS.length];
}

function colorString(color: [number, number, number]) {
  return `${color[0].toFixed(3)} ${color[1].toFixed(3)} ${color[2].toFixed(3)} rg`;
}

function textOp(
  x: number,
  y: number,
  size: number,
  color: [number, number, number],
  text: string
) {
  return `BT /F1 ${size} Tf ${colorString(color)} 1 0 0 1 ${x.toFixed(
    1
  )} ${y.toFixed(1)} Tm ${escapePdfText(text)} Tj ET`;
}

type PageItem =
  | { kind: "title"; text: string }
  | { kind: "info"; text: string }
  | { kind: "tableTitle"; text: string; colorIndex: number }
  | { kind: "table"; headers: string[]; rows: string[][]; colWidths: number[] }
  | { kind: "summary"; text: string }
  | { kind: "tocTitle"; text: string }
  | { kind: "toc"; text: string; colorIndex: number }
  | { kind: "heading"; text: string; colorIndex: number }
  | { kind: "body"; text: string }
  | { kind: "gap"; height: number }
  | { kind: "notice"; text: string };

const TABLE_ROW_HEIGHT = 24;
const TABLE_HEADER_HEIGHT = 27;

function itemHeight(item: PageItem) {
  switch (item.kind) {
    case "title":
      return 40;
    case "info":
      return 15;
    case "tableTitle":
      return 24;
    case "table":
      return TABLE_HEADER_HEIGHT + item.rows.length * TABLE_ROW_HEIGHT + 10;
    case "summary":
      return 14;
    case "tocTitle":
      return 28;
    case "toc":
      return 19;
    case "heading":
      return 32;
    case "body":
      return item.text ? BODY_LINE_HEIGHT : 8;
    case "gap":
      return item.height;
    case "notice":
      return 18;
  }
}

function buildPillarTableItems(
  title: string,
  colorIndex: number,
  fourPillars: PdfPillar,
  fiveElements: PdfFiveElements | null | undefined
): PageItem[] {
  const pillars = [fourPillars.year, fourPillars.month, fourPillars.day, fourPillars.time];
  const raw = pillars.map((value) => String(value ?? "").trim());
  // 태어난 시간을 몰라 시주가 비어 있으면 간지 칸에 "미상"으로 표시합니다.
  const displayRaw = raw.map((value, index) =>
    !value && index === 3 ? "미상" : value || "-"
  );

  const stemCells = raw.map((value) => {
    const stem = [...value][0] ?? "";
    const element = STEM_ELEMENT[stem];
    return element ? `${stem}(${element})` : stem || "-";
  });

  const branchCells = raw.map((value) => {
    const branch = [...value][1] ?? "";
    const element = BRANCH_ELEMENT[branch];
    return element ? `${branch}(${element})` : branch || "-";
  });

  const items: PageItem[] = [
    { kind: "tableTitle", text: title, colorIndex },
    {
      kind: "table",
      headers: ["구분", "연주", "월주", "일주", "시주"],
      rows: [
        ["간지", ...displayRaw],
        ["천간", ...stemCells],
        ["지지", ...branchCells],
      ],
      colWidths: [69, 106.5, 106.5, 106.5, 106.5],
    },
  ];

  const summaryLines = buildElementSummary(fiveElements ?? countElementsFromPillars(raw));
  for (const line of summaryLines) {
    for (const wrapped of wrapLine(line, 44)) {
      items.push({ kind: "summary", text: wrapped });
    }
  }

  return items;
}

function countElementsFromPillars(pillars: string[]): PdfFiveElements {
  const result: PdfFiveElements = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 };

  const add = (element: string | undefined) => {
    if (!element) return;
    if (element === "목") result.wood += 1;
    if (element === "화") result.fire += 1;
    if (element === "토") result.earth += 1;
    if (element === "금") result.metal += 1;
    if (element === "수") result.water += 1;
  };

  for (const pillar of pillars) {
    const chars = [...pillar];
    add(STEM_ELEMENT[chars[0] ?? ""]);
    add(BRANCH_ELEMENT[chars[1] ?? ""]);
  }

  return result;
}

function buildElementSummary(fiveElements: PdfFiveElements) {
  const entries = ELEMENT_LABELS.map((item) => ({
    ...item,
    count: Number(fiveElements[item.key]) || 0,
  }));
  const total = entries.reduce((sum, item) => sum + item.count, 0);
  const max = Math.max(...entries.map((item) => item.count));
  const min = Math.min(...entries.map((item) => item.count));

  const distribution = entries
    .map((item) => `${item.ko} ${item.count}`)
    .join(" · ");
  const strong = entries
    .filter((item) => item.count === max)
    .map((item) => `${item.ko}(${item.hanja})`)
    .join("·");
  const weak = entries
    .filter((item) => item.count === min)
    .map((item) => `${item.ko}(${item.hanja})`)
    .join("·");

  return [
    `오행 분포: ${distribution} (총 ${total}글자)`,
    `강한 기운 ${strong} ${max} · 부족한 기운 ${weak} ${min} · 보완 기운 ${weak}`,
  ];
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

function buildTableOps(item: Extract<PageItem, { kind: "table" }>, topY: number): string[] {
  const ops: string[] = [];
  const totalWidth = item.colWidths.reduce((sum, width) => sum + width, 0);
  const totalHeight =
    TABLE_HEADER_HEIGHT + item.rows.length * TABLE_ROW_HEIGHT;

  // 헤더 배경
  ops.push("q");
  ops.push("0.965 0.94 0.86 rg");
  ops.push(
    `${LEFT_X} ${(topY - TABLE_HEADER_HEIGHT).toFixed(1)} ${totalWidth} ${TABLE_HEADER_HEIGHT} re f`
  );

  // 테두리와 구분선
  ops.push("0.70 0.60 0.38 RG");
  ops.push("0.7 w");
  ops.push(
    `${LEFT_X} ${(topY - totalHeight).toFixed(1)} ${totalWidth} ${totalHeight.toFixed(1)} re S`
  );

  for (let rowIndex = 0; rowIndex < item.rows.length; rowIndex += 1) {
    const lineY = topY - TABLE_HEADER_HEIGHT - rowIndex * TABLE_ROW_HEIGHT;
    ops.push(`${LEFT_X} ${lineY.toFixed(1)} m ${(LEFT_X + totalWidth).toFixed(1)} ${lineY.toFixed(1)} l S`);
  }

  let xCursor = LEFT_X;
  for (let col = 0; col < item.colWidths.length - 1; col += 1) {
    xCursor += item.colWidths[col];
    ops.push(
      `${xCursor.toFixed(1)} ${topY.toFixed(1)} m ${xCursor.toFixed(1)} ${(topY - totalHeight).toFixed(1)} l S`
    );
  }
  ops.push("Q");

  const drawRow = (cells: string[], baseline: number, size: number, color: [number, number, number]) => {
    let x = LEFT_X;
    for (let col = 0; col < item.colWidths.length; col += 1) {
      const cellWidth = item.colWidths[col];
      const text = cells[col] ?? "";
      const textWidth = (measureTextEm(text) * size) / 1;
      const cellX = x + Math.max(4, (cellWidth - textWidth) / 2);
      ops.push(textOp(cellX, baseline, size, color, text));
      x += cellWidth;
    }
  };

  drawRow(
    item.headers,
    topY - TABLE_HEADER_HEIGHT / 2 - 3.6,
    10.5,
    COLOR_DARK
  );

  item.rows.forEach((row, rowIndex) => {
    const rowTop = topY - TABLE_HEADER_HEIGHT - rowIndex * TABLE_ROW_HEIGHT;
    drawRow(
      row,
      rowTop - TABLE_ROW_HEIGHT / 2 - 3.8,
      10.5,
      rowIndex === 0 ? COLOR_DARK : COLOR_INFO
    );
  });

  return ops;
}

function buildPageContent(
  items: PageItem[],
  pageNumber: number,
  totalPages: number,
  footerLeft: string
) {
  const ops: string[] = [];
  let y = TOP_Y;

  for (const item of items) {
    switch (item.kind) {
      case "title":
        ops.push(textOp(LEFT_X, y - 16, 21, COLOR_DARK, item.text));
        y -= itemHeight(item);
        break;
      case "info":
        ops.push(textOp(LEFT_X, y - 9, 10.5, COLOR_INFO, item.text));
        y -= itemHeight(item);
        break;
      case "tableTitle":
        ops.push(
          textOp(LEFT_X, y - 11, 13.5, headingColor(item.colorIndex), item.text)
        );
        y -= itemHeight(item);
        break;
      case "table":
        ops.push(...buildTableOps(item, y));
        y -= itemHeight(item);
        break;
      case "summary":
        ops.push(textOp(LEFT_X, y - 9, 10.5, COLOR_DARK, item.text));
        y -= itemHeight(item);
        break;
      case "tocTitle":
        ops.push(textOp(LEFT_X, y - 12, 16, headingColor(0), item.text));
        y -= itemHeight(item);
        break;
      case "toc":
        ops.push(
          textOp(LEFT_X, y - 9, 10.5, headingColor(item.colorIndex), item.text)
        );
        y -= itemHeight(item);
        break;
      case "heading":
        ops.push(
          textOp(LEFT_X, y - 14, 14.5, headingColor(item.colorIndex), item.text)
        );
        y -= itemHeight(item);
        break;
      case "body":
        if (item.text) {
          ops.push(textOp(LEFT_X, y - 10, BODY_SIZE, COLOR_DARK, item.text));
        }
        y -= itemHeight(item);
        break;
      case "gap":
        y -= item.height;
        break;
      case "notice":
        ops.push(textOp(LEFT_X, y - 9, 9, COLOR_NOTICE, item.text));
        y -= itemHeight(item);
        break;
    }
  }

  // 바닥글: 왼쪽은 문서 정보, 오른쪽은 페이지 번호
  const safeFooter =
    measureTextEm(footerLeft) * 8.5 > 400
      ? wrapLine(footerLeft, 46)[0] ?? footerLeft
      : footerLeft;
  ops.push(textOp(LEFT_X, 30, 8.5, COLOR_MUTED, safeFooter));
  const pageText = `${pageNumber} / ${totalPages}`;
  const pageX = RIGHT_X - measureTextEm(pageText) * 8.5;
  ops.push(textOp(pageX, 30, 8.5, COLOR_MUTED, pageText));

  return Buffer.from(ops.join("\n"), "utf8");
}

function objectBuffer(header: string, body: Buffer | string) {
  const bodyBuffer = Buffer.isBuffer(body) ? body : Buffer.from(body, "utf8");

  return Buffer.concat([
    Buffer.from(`${header}\nstream\n`, "utf8"),
    bodyBuffer,
    Buffer.from("\nendstream", "utf8"),
  ]);
}

function paginate(items: PageItem[]): PageItem[][] {
  const pages: PageItem[][] = [];
  let current: PageItem[] = [];
  let cursor = TOP_Y;

  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    let needed = itemHeight(item);

    // 제목이 페이지 맨 아래에 홀로 남지 않도록 다음 줄 높이까지 함께 확인합니다.
    if (item.kind === "heading" && index + 1 < items.length) {
      needed += Math.min(itemHeight(items[index + 1]), 20);
    }

    if (cursor - needed < BOTTOM_Y && current.length > 0) {
      pages.push(current);
      current = [];
      cursor = TOP_Y;
    }

    current.push(item);
    cursor -= itemHeight(item);
  }

  if (current.length > 0) pages.push(current);
  return pages;
}

function buildPdfDocument(
  pages: PageItem[][],
  footerLeft: string
): Buffer {
  const objects: Buffer[] = [];
  const pageCount = pages.length;
  const firstPageId = 3;
  const firstContentId = firstPageId + pageCount;
  const fontId = firstContentId + pageCount;

  objects[0] = Buffer.from("<< /Type /Catalog /Pages 2 0 R >>", "utf8");

  const pageIds = Array.from(
    { length: pageCount },
    (_, index) => firstPageId + index
  );

  // PDF 스펙상 /Kids 항목은 간접 참조("3 0 R")여야 합니다.
  // (예전 코드처럼 맨 숫자 "3"만 쓰면 일부 뷰어가 페이지를 빈 페이지로 읽습니다.)
  objects[1] = Buffer.from(
    `<< /Type /Pages /Kids [${pageIds
      .map((id) => `${id} 0 R`)
      .join(" ")}] /Count ${pageCount} >>`,
    "utf8"
  );

  for (let index = 0; index < pageCount; index += 1) {
    const pageId = firstPageId + index;
    const contentId = firstContentId + index;
    const content = buildPageContent(
      pages[index],
      index + 1,
      pageCount,
      footerLeft
    );

    objects[pageId - 1] = Buffer.from(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>`,
      "utf8"
    );

    objects[contentId - 1] = objectBuffer(
      `<< /Length ${content.length} >>`,
      content
    );
  }

  objects[fontId - 1] = Buffer.from(
    `<< /Type /Font /Subtype /Type0 /BaseFont /HYSMyeongJo-Medium /Encoding /UniKS-UCS2-H /DescendantFonts [${fontId + 1} 0 R] >>`,
    "utf8"
  );

  objects[fontId] = Buffer.from(
    `<< /Type /Font /Subtype /CIDFontType0 /BaseFont /HYSMyeongJo-Medium /CIDSystemInfo << /Registry (Adobe) /Ordering (Korea1) /Supplement 2 >> /DW 1000 >>`,
    "utf8"
  );

  const chunks: Buffer[] = [
    Buffer.from("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n", "binary"),
  ];

  const offsets: number[] = [0];
  let currentOffset = chunks[0].length;

  for (let index = 0; index < objects.length; index += 1) {
    offsets.push(currentOffset);

    const object = Buffer.concat([
      Buffer.from(`${index + 1} 0 obj\n`, "utf8"),
      objects[index],
      Buffer.from("\nendobj\n", "utf8"),
    ]);

    chunks.push(object);
    currentOffset += object.length;
  }

  const xrefOffset = currentOffset;

  const xref: string[] = [
    "xref",
    `0 ${objects.length + 1}`,
    "0000000000 65535 f ",
  ];

  for (let index = 1; index < offsets.length; index += 1) {
    xref.push(`${String(offsets[index]).padStart(10, "0")} 00000 n `);
  }

  chunks.push(
    Buffer.from(
      `${xref.join("\n")}\ntrailer\n<< /Size ${
        objects.length + 1
      } /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`,
      "utf8"
    )
  );

  return Buffer.concat(chunks);
}

export function extractHeadings(result: string) {
  const lines = normalizeText(result).split("\n");
  return lines
    .map((line) => line.trim())
    .filter((line) => isHeadingLine(line));
}

export function buildSajuPdf(input: PdfSajuInput): Buffer {
  const {
    result,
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

  const title = "AI 사주 리포트";

  const items: PageItem[] = [{ kind: "title", text: title }];

  const infoLines: string[] = [`상품: ${productName}`];
  if (orderNumber) infoLines.push(`주문번호: ${orderNumber}`);
  if (customerName) infoLines.push(`고객: ${customerName}`);

  const sajuParts = [
    birthDate ? `생년월일 ${birthDate}` : "",
    birthTime ? `태어난 시간 ${birthTime}` : "",
    gender ? `성별 ${gender}` : "",
  ].filter(Boolean);
  if (sajuParts.length > 0) infoLines.push(sajuParts.join(" · "));
  if (generatedAt) infoLines.push(`발행일: ${formatGeneratedAt(generatedAt)}`);

  for (const line of infoLines) {
    items.push({ kind: "info", text: line });
  }

  if (fourPillars) {
    items.push({ kind: "gap", height: 6 });
    items.push(
      ...buildPillarTableItems(
        "사주 원국 (四柱 原局)",
        0,
        fourPillars,
        fiveElements
      )
    );
    items.push({ kind: "gap", height: 6 });
  }

  if (partnerFourPillars) {
    items.push({ kind: "gap", height: 4 });
    items.push(
      ...buildPillarTableItems(
        `${partnerName ? `${partnerName} ` : "상대방 "}사주 원국 (四柱 原局)`,
        2,
        partnerFourPillars,
        partnerFiveElements
      )
    );
    items.push({ kind: "gap", height: 6 });
  }

  const tocLines = extractHeadings(result);

  if (tocLines.length > 0) {
    items.push({ kind: "tocTitle", text: "목차" });
    tocLines.slice(0, 40).forEach((line, index) => {
      items.push({ kind: "toc", text: line, colorIndex: index });
    });
    items.push({ kind: "gap", height: 8 });
  }

  const rawLines = normalizeText(result).split("\n");
  let headingIndex = 0;

  for (const paragraph of rawLines) {
    if (!paragraph.trim()) {
      items.push({ kind: "body", text: "" });
      continue;
    }

    if (isHeadingLine(paragraph)) {
      items.push({
        kind: "heading",
        text: paragraph.trim(),
        colorIndex: headingIndex,
      });
      headingIndex += 1;
      continue;
    }

    for (const line of wrapLine(paragraph.trim(), 43)) {
      items.push({ kind: "body", text: line });
    }
  }

  items.push({ kind: "gap", height: 8 });
  items.push({
    kind: "notice",
    text: "※ 본 리포트는 전통 사주 해석을 참고한 AI 콘텐츠이며 미래를 확정적으로 예측하지 않습니다.",
  });
  items.push({
    kind: "notice",
    text: "※ 원국 표의 오행 표시는 천간·지지의 기본 오행 기준입니다.",
  });

  const pages = paginate(items);
  const footerLeft = [
    "AI 사주 리포트",
    productName,
    orderNumber ? orderNumber : "",
  ]
    .filter(Boolean)
    .join(" · ");

  return buildPdfDocument(pages, footerLeft);
}
