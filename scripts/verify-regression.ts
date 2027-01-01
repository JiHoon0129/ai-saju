// 만세력·프롬프트·검증·PDF 회귀 테스트 (S1·S4·S5·M1~M7·M12)
// 실행: npm run test:regression
// PDF 산출물을 남기려면: PDF_OUT_DIR=/절대경로 npm run test:regression
import fs from "node:fs";
import path from "node:path";
import {
  calculateDaYun,
  calculateSaju,
  getMonthLuck,
  getSajuInputError,
  getTenGod,
  getUpcomingMonthLuck,
  getUpcomingYearLuck,
  isUnknownTime,
  resolveBirthDate,
} from "../lib/saju-calc";
import { buildPrompt } from "../lib/analysis-prompt";
import { validateSajuReport, parseHeadings } from "../lib/report-validation";
import {
  buildElementSummary,
  buildSajuPdf,
  extractHeadings,
  isHeadingLine,
  normalizeText,
} from "../lib/pdf";
import { getFullSectionList, getReportSpec } from "../lib/report-spec";

let passed = 0;
const failures: string[] = [];

function check(name: string, condition: unknown, detail?: unknown) {
  if (condition) {
    passed += 1;
  } else {
    failures.push(`${name}${detail !== undefined ? ` — ${JSON.stringify(detail)}` : ""}`);
    console.error(`✗ ${name}`, detail !== undefined ? detail : "");
  }
}

function eq(name: string, actual: unknown, expected: unknown) {
  check(name, JSON.stringify(actual) === JSON.stringify(expected), { actual, expected });
}

/* ── S1: 절입 시각 KST(+1h) 보정 ── */
{
  const cases: Array<[string, string, string, string, string]> = [
    ["1999-02-04", "15:30", "남성", "戊寅", "乙丑"],
    ["2027-02-04", "10:00", "남성", "丙午", "辛丑"],
    ["2027-01-05", "22:30", "남성", "丙午", "庚子"],
    ["2027-03-06", "04:00", "남성", "丁未", "壬寅"],
  ];
  for (const [date, time, gender, year, month] of cases) {
    const r = calculateSaju(date, time, gender);
    eq(`S1 ${date} ${time} 년주`, r?.fourPillars.year, year);
    eq(`S1 ${date} ${time} 월주`, r?.fourPillars.month, month);
  }

  // 기존 한국 음력 테스트와 같은 경계 케이스 (절입 직후는 바뀌어야 함)
  eq("S1 1999-02-04 16:30 (입춘 후) 년주", calculateSaju("1999-02-04", "16:30", "남성")?.fourPillars.year, "己卯");
  eq("S1 1999-02-04 16:30 (입춘 후) 월주", calculateSaju("1999-02-04", "16:30", "남성")?.fourPillars.month, "丙寅");
  eq("S1 2027-02-04 11:00 (입춘 후) 월주", calculateSaju("2027-02-04", "11:00", "남성")?.fourPillars.month, "壬寅");
  eq("S1 2027-01-06 00:30 (소한 후) 월주", calculateSaju("2027-01-06", "00:30", "남성")?.fourPillars.month, "辛丑");
  eq("S1 2027-03-06 05:00 (경칩 후) 월주", calculateSaju("2027-03-06", "05:00", "남성")?.fourPillars.month, "癸卯");
  // 역사적 표준시(1954~1961 UTC+8:30)도 30분 보정으로 동작하는지 확인
  const historic = calculateSaju("1958-02-04", "10:30", "남성");
  check("S1 1958년(UTC+8:30) 계산 가능", Boolean(historic));
  // 대운의 절입 경계·순역행도 KST 기준 year/month와 일치해야 합니다.
  const dyBefore = calculateDaYun("1999-02-04", "15:30", "남성");
  const dyAfter = calculateDaYun("1999-02-04", "16:30", "남성");
  eq("S1 입춘 전(戊寅) 남성 대운 순행", dyBefore?.forward, true);
  eq("S1 입춘 전 대운 첫 간지", dyBefore?.items[0]?.ganZhi, "丙寅");
  eq("S1 입춘 후(己卯) 남성 대운 역행", dyAfter?.forward, false);
  eq("S1 입춘 후 대운 첫 간지", dyAfter?.items[0]?.ganZhi, "乙丑");
}

/* ── S4: 서머타임(1987~1988) 보정 ── */
{
  const a = calculateSaju("1988-06-05", "20:30", "남성");
  eq("S4 1988-06-05 20:30 월주", a?.fourPillars.month, "丁巳");
  check("S4 1988-06-05 서머타임 보정 표시", a?.dst.applied === true && a?.dst.standardTime === "19:30", a?.dst);

  const b = calculateSaju("1988-06-15", "23:30", "남성");
  eq("S4 1988-06-15 23:30 시주", b?.fourPillars.time, "己亥");
  eq("S4 1988-06-15 23:30 일주", b?.fourPillars.day, "辛丑");

  const c = calculateSaju("1988-10-09", "00:30", "남성");
  eq("S4 1988-10-09 00:30 일주", c?.fourPillars.day, "丙申");
  eq("S4 1988-10-09 00:30 표준시 날짜", c?.solarDate, "1988-10-08");

  const nonexistent = getSajuInputError("1988-05-08", "02:30", "남성");
  eq("S4 1988-05-08 02:30 존재하지 않는 시각 코드", nonexistent?.code, "dst_nonexistent");
  check("S4 존재하지 않는 시각 안내 문구", Boolean(nonexistent?.message.includes("존재하지 않는 시각")), nonexistent);
  check("S4 존재하지 않는 시각은 calculateSaju null", calculateSaju("1988-05-08", "02:30", "남성") === null);

  const noCorrection = calculateSaju("1988-06-05", "20:30", "남성", { dstCorrection: false });
  check("S4 토글 해제 시 입력 시각을 표준시로 간주", noCorrection?.dst.applied === false && noCorrection?.fourPillars.month === "戊午", noCorrection?.fourPillars);
  check("S4 토글 해제 시 02:30도 계산 가능", calculateSaju("1988-05-08", "02:30", "남성", { dstCorrection: false }) !== null);

  // 1987년 경계
  const d = calculateSaju("1987-05-10", "02:30", "남성");
  check("S4 1987-05-10 02:30 존재하지 않는 시각", d === null && getSajuInputError("1987-05-10", "02:30", "남성")?.code === "dst_nonexistent");
  const e = calculateSaju("1987-10-11", "00:30", "남성");
  check("S4 1987-10-11 00:30 서머타임 보정", e?.dst.applied === true && e?.dst.standardDate === "1987-10-10");
  // 1987-05-10 03:30은 존재하는 시각 (표준시 02:30)
  const f = calculateSaju("1987-05-10", "03:30", "남성");
  check("S4 1987-05-10 03:30 계산 가능 및 표준시 02:30", f?.dst.applied === true && f?.dst.standardTime === "02:30", f?.dst);
}

/* ── S5: 무효 날짜 롤오버 차단 ── */
{
  for (const date of ["2027-02-30", "2027-04-31", "2000-02-30", "2027-02-29", "2027-13-01", "2027-00-10", "2027-01-00"]) {
    check(`S5 무효 날짜 ${date}`, calculateSaju(date, "12:00", "남성") === null);
    check(`S5 무효 날짜 ${date} 오류코드`, getSajuInputError(date, "12:00", "남성")?.code === "invalid_date");
    check(`S5 무효 날짜 ${date} resolveBirthDate null`, resolveBirthDate(date) === null);
  }
  check("S5 윤년 2028-02-29 정상", calculateSaju("2028-02-29", "12:00", "남성") !== null);
  check("S5 평년 2100-02-29 무효", calculateSaju("2100-02-29", "12:00", "남성") === null);
  check("S5 잘못된 시간 24:00", calculateSaju("2027-01-01", "24:00", "남성") === null);
  check("S5 잘못된 성별", calculateSaju("2027-01-01", "12:00", "기타") === null);
}

/* ── 한국 음력/윤달 (KASI) ── */
{
  const lunar = [
    ["2027-01-01", false, "2027-02-07"],
    ["2020-02-01", false, "2020-02-24"],
    ["2012-03-15", true, "2012-05-05"],
    ["2017-05-15", true, "2017-07-08"],
    ["2020-04-15", true, "2020-06-06"],
    ["2025-06-15", true, "2025-08-08"],
    ["2028-05-15", true, "2028-07-07"],
  ] as const;
  for (const [input, leap, expected] of lunar) {
    const r = resolveBirthDate(input, { calendarType: "lunar", isLeapMonth: leap });
    eq(`음력 ${input}${leap ? " 윤달" : ""} → 양력`, r?.solarDate, expected);
  }
  // 2012년은 윤3월, 2017년은 윤5월이 한국 윤달 (중국 음력과 다름)
  check("음력 2012 윤4월은 존재하지 않음", resolveBirthDate("2012-04-15", { calendarType: "lunar", isLeapMonth: true }) === null);
  check("음력 2017 윤6월은 존재하지 않음", resolveBirthDate("2017-06-15", { calendarType: "lunar", isLeapMonth: true }) === null);
  check("음력 2027 윤6월은 존재하지 않음", resolveBirthDate("2027-06-15", { calendarType: "lunar", isLeapMonth: true }) === null);
  const lunarSaju = calculateSaju("2027-01-01", "12:00", "남성", { calendarType: "lunar" });
  eq("음력 2027-01-01 설날 원국 날짜", lunarSaju?.solarDate, "2027-02-07");
}

/* ── 시간 모름(3기둥·6글자) ── */
{
  const r = calculateSaju("1997-05-15", "모름", "남성", { timeUnknown: true });
  eq("시간 모름 시주 빈값", r?.fourPillars.time, "");
  eq("시간 모름 timeUnknown", r?.timeUnknown, true);
  eq("시간 모름 오행 합계 6", r ? Object.values(r.fiveElements).reduce((a, b) => a + b, 0) : -1, 6);
  check("시간 모름 십성 time null", r?.sipsin.time === null);
  check("isUnknownTime('모름')", isUnknownTime("모름"));
}

/* ── M1: 오행 요약 중립 표현 + 동점 안전 ── */
{
  const tie = calculateSaju("1999-02-03", "12:00", "남성");
  if (tie) {
    const lines = buildElementSummary(tie.elementAnalysis, false);
    const joined = lines.join(" | ");
    check("M1 '보완 기운' 단정 없음", !joined.includes("보완 기운"), joined);
    check("M1 동점 공동 표기", joined.includes("공동"), joined);
    check("M1 오행 분포 문구", joined.includes("오행 분포: 목 3 · 화 2 · 토 3 · 금 0 · 수 0"), joined);
  }
  const tu = calculateSaju("1997-05-15", "모름", "남성", { timeUnknown: true });
  if (tu) {
    const lines = buildElementSummary(tu.elementAnalysis, true);
    check("M1 3기둥 총 6글자 표기", lines[0].includes("총 6글자") && lines[0].includes("시주 제외"), lines[0]);
  }
}

/* ── M2: 월운(2027 정미년 12개월) 정확 계산 + 프롬프트 전달 ── */
{
  const months = getMonthLuck(2027);
  const ganZhi = months.map((m) => m.ganZhi);
  eq("M2 2027 월운 12개", ganZhi, [
    "辛丑",
    "壬寅",
    "癸卯",
    "甲辰",
    "乙巳",
    "丙午",
    "丁未",
    "戊申",
    "己酉",
    "庚戌",
    "辛亥",
    "壬子",
  ]);
  check("M2 2027 1월 소한 시작 1/5", months[0].startDate === "2027-01-05" && months[0].startTime === "23:10", months[0]);
  check("M2 2027 2월 입춘 2/4 10:46", months[1].startDate === "2027-02-04" && months[1].startTime === "10:46", months[1]);
  check("M2 2027 3월 경칩 3/6", months[2].startDate === "2027-03-06");
  const months2028 = getMonthLuck(2028);
  eq("M2 2028 월운 첫 달", months2028[0].ganZhi, "癸丑");
  eq("M2 2028 월운 마지막 달", months2028[11].ganZhi, "甲子");
  check("M2 2027 12월 종료가 2028-01-06", months[11].endDate === "2028-01-06", months[11]);

  const upcoming = getUpcomingMonthLuck(new Date("2027-01-01T09:00:00Z"));
  eq("M2 upcoming 월운 연도", upcoming.map((g) => g.year), [2027, 2028]);
  const months2027End = getMonthLuck(2027);
  eq("M2 2027 1월 메모", months2027End[0].note?.includes("2026년(丙午)"), true);
}

/* ── M3: 십성·오행 비율·대운 나이 기준 ── */
{
  const r = calculateSaju("1999-02-04", "15:30", "남성");
  eq("M3 일간", r?.elementAnalysis.dayMaster.stem, "丁");
  eq("M3 戊년 십성=상관", r?.sipsin.year.stem, "상관");
  eq("M3 getTenGod 丁→戊", getTenGod("丁", "戊"), "상관");
  eq("M3 오행 비율 합", r ? Math.round(Object.values(r.elementAnalysis.ratios).reduce((a, b) => a + b, 0)) : 0, 100);
  eq("M3 3기둥 비율 합", calculateSaju("1997-05-15", "모름", "남성", { timeUnknown: true })?.elementAnalysis.total, 6);

  const dy = calculateDaYun("1999-02-05", "12:00", "남성");
  eq("M3 대운 ageBasis", dy?.ageBasis, "세는나이");
  eq("M3 첫 대운 startAge(세는나이)", dy?.items[0]?.startAge, 1);
  eq("M3 첫 대운 만 나이", dy?.items[0]?.startAgeInternational, 0);
  eq("M3 대운 역행", dy?.forward, false);
  eq("M3 1984 남 순행", calculateDaYun("1984-03-15", "12:00", "남성")?.forward, true);
  eq("M3 1984 여 역행", calculateDaYun("1984-03-15", "12:00", "여성")?.forward, false);

  const saju = calculateSaju("1997-05-15", "14:00", "남성")!;
  const prompt = buildPrompt({
    productName: "종합 사주 분석",
    productId: "comprehensive",
    customer: { birthDate: "1997-05-15", birthTime: "14:00", gender: "남성" },
    fourPillars: saju.fourPillars,
    fiveElements: saju.fiveElements,
    sipsin: saju.sipsin,
    elementAnalysis: saju.elementAnalysis,
    daYun: dy,
    yearLuck: getUpcomingYearLuck(4, new Date("2027-01-01T09:00:00Z")),
    monthLuck: getUpcomingMonthLuck(new Date("2027-01-01T09:00:00Z")),
  });
  check("M2 프롬프트에 월운 2027년 2월 壬寅", prompt.includes("2027년 2월") && prompt.includes("壬寅"));
  check("M2 프롬프트 월운 추측 금지 규칙", prompt.includes("추측하거나 지어내지 마세요"));
  check("M3 프롬프트에 십성 포함", prompt.includes("상관") && prompt.includes("일간(나)"));
  check("M3 프롬프트에 세는나이 안내", prompt.includes("세는나이") && prompt.includes("startAgeInternational"));
  check("M6 프롬프트 이모지 금지", prompt.includes("이모지") && prompt.includes("사용하지 마세요"));
  check("M3 프롬프트 오행 비율 포함", prompt.includes("ratios") && prompt.includes("strongest"));
  check("M2 프롬프트 입춘 안내", prompt.includes("입춘부터 바뀝니다"));
}

/* ── M4: 자시 안내문과 실제 계산 일치 ── */
{
  const a = calculateSaju("2027-01-01", "23:30", "남성");
  const b = calculateSaju("2027-01-02", "00:30", "남성");
  eq("M4 23:30 일주=당일(야자시)", a?.fourPillars.day, "庚辰");
  eq("M4 23:30 시주=다음날 자시", a?.fourPillars.time, "戊子");
  eq("M4 00:30 일주=다음날", b?.fourPillars.day, "辛巳");
  eq("M4 00:30 시주", b?.fourPillars.time, "戊子");
  const clientSource = fs.readFileSync(path.join(process.cwd(), "app", "SajuClient.tsx"), "utf8");
  check("M4 UI 문구: 야자시설·일주 당일 안내", clientSource.includes("일주는 당일") && clientSource.includes("야자시설"));
}

/* ── M5/M6/M7: 목차 오탐·긴 제목·이모지 제거 ── */
{
  const longHeading = "3. 대운·세운·월별 흐름 — 2027년 정미년부터 2030년 경술년까지 아주 길게 이어지는 제목";
  check("M5 본문 번호 목록은 제목 아님", !isHeadingLine("1. 첫 번째 항목처럼 보이는 본문일 수도 있습니다.", "comprehensive"));
  check("M5 두 번째 목록도 제목 아님", !isHeadingLine("2) 두 번째 항목처럼 보이는 문장", "comprehensive"));
  check("M5 실제 섹션 제목은 인정", isHeadingLine("1. 사주 원국(四柱 原局) 요약", "comprehensive"));
  check("M6 긴 제목도 실제 섹션이면 인정", isHeadingLine(longHeading, "comprehensive"));
  const mixed = normalizeText(
    "1. 사주 원국(四柱 原局) 요약\n1. 본문 번호 목록처럼 보이는 문장입니다.\n2) 두 번째 항목처럼…\n\n2. 핵심 성향 😊🔥🌿💧🪙 ★ ✓ □ ‘따옴표’ · 줄표 — 화살표 → ①"
  );
  check("M7 이모지·장식기호 제거", !/😊|🔥|🌿|💧|🪙|★|✓|□/.test(mixed), mixed);
  check("M7 문장부호는 유지", mixed.includes("·") && mixed.includes("—") && mixed.includes("→") && mixed.includes("①"), mixed);
  const headings = extractHeadings(mixed, "comprehensive");
  eq("M5 목차에 실제 제목만", headings.length, 2);
  check("M5 목차 첫 제목", headings[0].includes("사주 원국"));
  check("M5 목차 둘째 제목", headings[1].includes("핵심 성향"));
  const parsed = parseHeadings(mixed, "comprehensive");
  eq("M5 검증기 parseHeadings 오탐 없음", parsed.length, 2);
}

/* ── M12: 계산된 원국 간지 일치 검사 + 3기둥 호환 ── */
{
  const productId = "love";
  const sections = getFullSectionList(productId);
  const calc = calculateSaju("1997-05-15", "14:00", "남성")!;
  const filler = "타고난 기질과 오행의 흐름을 차분히 살펴보면 사람을 대하는 방식과 일의 리듬이 조금씩 드러납니다. ".repeat(8);
  const body = sections
    .map((section, index) => `${index + 1}. ${section.title}\n${filler} (${index + 1}번 섹션)\n연주 ${calc.fourPillars.year} 월주 ${calc.fourPillars.month} 일주 ${calc.fourPillars.day} 시주 ${calc.fourPillars.time} 오행 보완 기운 — ${index + 1}번 확인`)
    .join("\n\n");
  const fakePdf = Buffer.from("%PDF-1.4\n" + "/Type /Page ".repeat(3) + "/Font /Contents /Root " + "Tj ".repeat(40) + "x".repeat(6000) + "\n%%EOF");
  const ok = validateSajuReport({
    text: body,
    pdf: fakePdf,
    productId,
    fourPillars: calc.fourPillars,
    fiveElements: calc.fiveElements,
    timeUnknown: false,
  });
  check("M12 간지 일치 통과", ok.ok, ok.issues);

  const wrong = validateSajuReport({
    text: body.replaceAll(calc.fourPillars.year, "甲子"),
    pdf: fakePdf,
    productId,
    fourPillars: calc.fourPillars,
    fiveElements: calc.fiveElements,
    timeUnknown: false,
  });
  check("M12 간지 불일치 검출", !wrong.ok && wrong.issues.some((i) => i.includes("간지")), wrong.issues);

  const tu = calculateSaju("1997-05-15", "모름", "남성", { timeUnknown: true })!;
  const tuBody = sections
    .map((section, index) => `${index + 1}. ${section.title}\n${filler} (${index + 1}번 섹션)\n연주 ${tu.fourPillars.year} 월주 ${tu.fourPillars.month} 일주 ${tu.fourPillars.day} 오행 보완 기운 3기둥 6글자 — ${index + 1}번 확인`)
    .join("\n\n");
  const tuResult = validateSajuReport({
    text: tuBody,
    pdf: fakePdf,
    productId,
    timeUnknown: true,
    fourPillars: tu.fourPillars,
    fiveElements: tu.fiveElements,
    timeUnknownPillars: true,
  });
  check("M12 시간 모름 3기둥 호환", tuResult.ok, tuResult.issues);
}

/* ── PDF 생성 테스트(선택 저장) ── */
function makeMockReport(productId: string, opts: { emoji?: boolean; longHeading?: boolean } = {}) {
  const sections = getFullSectionList(productId);
  const lines: string[] = [];
  for (let i = 0; i < sections.length; i += 1) {
    let title = sections[i].title;
    if (opts.longHeading && i === 2) {
      title += " — 2027년 정미년부터 2030년 경술년까지 아주 길게 이어지는 제목으로 줄바꿈과 우측 잘림 여부를 확인";
    }
    lines.push(`${i + 1}. ${title}`);
    for (let p = 0; p < 2; p += 1) {
      lines.push(
        opts.emoji
          ? `문단 ${p + 1}. 타고난 기질을 살펴보면 겉으로 드러나는 모습과 속마음이 조금 다를 수 있습니다. 😊🔥🌿💧🪙 이모지와 ★ ✓ □ 같은 기호, ‘따옴표’ · 줄표 — 화살표 → ① 문장부호가 섞여도 깨지지 않아야 합니다.`
          : `문단 ${p + 1}. 타고난 기질을 살펴보면 겉으로 드러나는 모습과 속마음이 조금 다를 수 있습니다. 일간의 기운을 중심으로 원국의 흐름을 풀어보면 사람을 대할 때는 부드럽지만 중요한 순간에 단단한 중심을 보여주는 편입니다.`
      );
      lines.push("");
    }
  }
  return lines.join("\n");
}

async function pdfTests() {
  const outDir = process.env.PDF_OUT_DIR;
  if (outDir) fs.mkdirSync(outDir, { recursive: true });
  const run = async (name: string, input: Parameters<typeof buildSajuPdf>[0]) => {
    const pdf = await buildSajuPdf(input);
    check(`PDF ${name} 생성`, pdf.byteLength > 100000 && pdf.subarray(0, 5).toString() === "%PDF-", pdf.byteLength);
    if (outDir) fs.writeFileSync(path.join(outDir, `${name}.pdf`), pdf);
    return pdf;
  };

  const now = new Date("2027-01-01T09:00:00Z");
  const yearLuck = getUpcomingYearLuck(4, now);
  const monthLuck = getUpcomingMonthLuck(now);

  for (const [name, productId, date, time, gender, opts] of [
    ["comprehensive-24900", "comprehensive", "1997-05-15", "14:00", "남성", {}],
    ["detail-14900", "detail", "1999-02-04", "15:30", "남성", {}],
    ["love-9900", "love", "2027-02-04", "10:00", "여성", {}],
    ["money-job-9900", "money-job", "1999-01-29", "12:00", "남성", {}],
    ["tie-elements", "comprehensive", "1999-02-03", "12:00", "남성", {}],
    ["long-emoji-symbols", "comprehensive", "1988-06-05", "20:30", "남성", { emoji: true, longHeading: true }],
  ] as Array<[string, string, string, string, string, { emoji?: boolean; longHeading?: boolean }]>) {
    const s = calculateSaju(date, time, gender)!;
    await run(name, {
      result: makeMockReport(productId, opts),
      productId,
      productName: getReportSpec(productId).label,
      birthDate: date,
      birthTime: time,
      gender,
      customerName: "김도윤",
      orderNumber: "DSA-20270101-A1B2C3",
      generatedAt: "2027-01-01T09:00:00.000Z",
      fourPillars: s.fourPillars,
      fiveElements: s.fiveElements,
      sipsin: s.sipsin,
      elementAnalysis: s.elementAnalysis,
      daYun: calculateDaYun(date, time, gender),
      yearLuck,
      monthLuck,
      dstNote: s.dst.applied ? s.dst.note : undefined,
    });
  }

  // 시간 모름 3기둥 PDF
  const tu = calculateSaju("1997-05-15", "모름", "남성", { timeUnknown: true })!;
  await run("timeunknown-3pillars", {
    result: makeMockReport("love"),
    productId: "love",
    productName: "연애운 분석",
    birthDate: "1997-05-15",
    birthTime: "모름",
    gender: "남성",
    customerName: "김도윤",
    orderNumber: "DSA-20270101-TIMEUNKNOWN",
    generatedAt: "2027-01-01T09:00:00.000Z",
    fourPillars: tu.fourPillars,
    fiveElements: tu.fiveElements,
    sipsin: tu.sipsin,
    elementAnalysis: tu.elementAnalysis,
    daYun: calculateDaYun("1997-05-15", "모름", "남성", { timeUnknown: true }),
    yearLuck,
    monthLuck,
  });

  // 궁합(상대 원국 포함)
  const cu = calculateSaju("1997-05-15", "14:00", "남성")!;
  const pa = calculateSaju("1998-09-03", "08:00", "여성")!;
  await run("compatibility-19900", {
    result: makeMockReport("compatibility"),
    productId: "compatibility",
    productName: "궁합 분석",
    birthDate: "1997-05-15",
    birthTime: "14:00",
    gender: "남성",
    customerName: "김도윤",
    orderNumber: "DSA-20270101-COMPAT",
    generatedAt: "2027-01-01T09:00:00.000Z",
    fourPillars: cu.fourPillars,
    fiveElements: cu.fiveElements,
    sipsin: cu.sipsin,
    elementAnalysis: cu.elementAnalysis,
    daYun: calculateDaYun("1997-05-15", "14:00", "남성"),
    yearLuck,
    monthLuck,
    partnerName: "이서아",
    partnerFourPillars: pa.fourPillars,
    partnerFiveElements: pa.fiveElements,
  });
}

async function main() {
  await pdfTests();
  console.log(`\n${passed}개 통과, ${failures.length}개 실패`);
  if (failures.length > 0) {
    console.error("실패 목록:\n" + failures.map((f) => ` - ${f}`).join("\n"));
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
