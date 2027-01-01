import { Solar } from "lunar-javascript";
import KoreanLunarCalendar from "korean-lunar-calendar";

export type CalendarType = "solar" | "lunar";

export type SajuInputOptions = {
  /** 입력한 생년월일의 달력 종류 (기본: 양력) */
  calendarType?: CalendarType;
  /** 음력 입력 시 윤달(윤생월) 여부 */
  isLeapMonth?: boolean;
  /** 태어난 시간을 모르는 경우 true — 시주를 제외한 3기둥으로 계산 */
  timeUnknown?: boolean;
  /**
   * 한국 서머타임(일광절약시간) 자동 보정 (기본 true).
   * 1948~1960, 1987~1988년 서머타임 기간에 입력한 "시계 시각"을
   * 표준시(-1시간)로 환산해 일주·시주·절입 경계를 계산합니다.
   * false면 입력한 시각을 표준시로 간주합니다.
   */
  dstCorrection?: boolean;
};

export type FourPillars = {
  year: string;
  month: string;
  day: string;
  // 태어난 시간을 모르면 빈 문자열("") — 시주 미상
  time: string;
};

export type FiveElements = {
  wood: number;
  fire: number;
  earth: number;
  metal: number;
  water: number;
};

export type ElementKey = keyof FiveElements;

export type FiveElementsAnalysis = {
  counts: FiveElements;
  total: number;
  /** 각 오행의 비율(%, 소수 첫째 자리) */
  ratios: FiveElements;
  /** 가장 많은 오행 키 목록 (동점이면 여러 개) */
  strongest: ElementKey[];
  /** 가장 적은 오행 키 목록 (동점이면 여러 개) */
  weakest: ElementKey[];
  tieStrongest: boolean;
  tieWeakest: boolean;
  /** 일간(일주 천간)과 그 오행 */
  dayMaster: { stem: string; element: string; elementHanja: string };
};

export type SipsinPillar = {
  /** 천간의 십성 (일주는 "일간(나)") */
  stem: string;
  /** 지지 지장간의 십성 목록 (본기부터) */
  branch: string[];
  /** 지지 지장간 천간(한자) 목록 */
  hiddenStems: string[];
};

export type Sipsin = {
  year: SipsinPillar;
  month: SipsinPillar;
  day: SipsinPillar;
  time: SipsinPillar | null;
};

export type DstInfo = {
  applied: boolean;
  /** 입력한 시계 시각이 서머타임 기간에 있었는지 */
  inDstPeriod: boolean;
  /** 서머타임 적용 구간 라벨 (예: 1988-05-08 ~ 1988-10-09) */
  periodLabel?: string;
  /** 표준시로 환산한 시각 (HH:mm, 날짜가 바뀌면 date도 참고) */
  standardTime?: string;
  standardDate?: string;
  /** 서머타임 종료일의 겹치는 시각(되돌림 구간)인지 */
  ambiguous?: boolean;
  note?: string;
};

export type SajuResult = {
  fourPillars: FourPillars;
  fiveElements: FiveElements;
  /** 오행 강약·비율·일간 분석 */
  elementAnalysis: FiveElementsAnalysis;
  /** 십성(천간·지지 지장간) */
  sipsin: Sipsin;
  /** 태어난 시간을 몰라 시주를 제외했는지 */
  timeUnknown: boolean;
  /** 계산에 사용한 양력 생년월일 (YYYY-MM-DD, 표준시 환산 후 날짜) */
  solarDate: string;
  /** 입력한 달력 종류 */
  inputCalendar: CalendarType;
  /** 음력 윤달 입력 여부 */
  isLeapMonth: boolean;
  /** 서머타임 보정 정보 */
  dst: DstInfo;
};

export type ResolvedBirthDate = {
  year: number;
  month: number;
  day: number;
  solarDate: string;
  inputCalendar: CalendarType;
  isLeapMonth: boolean;
};

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function parseYmd(birthDate: string) {
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(birthDate).trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    year < 1900 ||
    year > 2100 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }

  return { year, month, day };
}

function isRealSolarDate(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * 양력/음력(윤달 포함) 입력을 실제 달력 날짜로 검증하고 양력 날짜로 정리합니다.
 * 음력 날짜가 그 해에 없거나(예: 29일까지인 달의 30일, 윤달이 없는 달의 윤달)
 * 형식이 잘못되면 null을 돌려줍니다.
 * 무효 양력 날짜(2027-02-30, 2027-04-31 등)도 null을 돌려줍니다.
 *
 * 음력→양력 변환은 중국 음력(lunar-javascript)이 아니라 한국 음력(KASI 기준)
 * 데이터를 쓰는 korean-lunar-calendar 로 합니다.
 */
export function resolveBirthDate(
  birthDate: string,
  options: SajuInputOptions = {}
): ResolvedBirthDate | null {
  const inputCalendar: CalendarType = options.calendarType === "lunar" ? "lunar" : "solar";
  const isLeapMonth = inputCalendar === "lunar" && options.isLeapMonth === true;

  const parts = parseYmd(birthDate);
  if (!parts) return null;

  if (inputCalendar === "solar") {
    if (!isRealSolarDate(parts.year, parts.month, parts.day)) return null;
    return {
      year: parts.year,
      month: parts.month,
      day: parts.day,
      solarDate: `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}`,
      inputCalendar: "solar",
      isLeapMonth: false,
    };
  }

  try {
    const koreanCalendar = new KoreanLunarCalendar();
    const valid = koreanCalendar.setLunarDate(
      parts.year,
      parts.month,
      parts.day,
      isLeapMonth
    );
    if (!valid) return null;

    const solar = koreanCalendar.getSolarCalendar();
    const year = solar.year;
    const month = solar.month;
    const day = solar.day;

    if (year < 1900 || year > 2100) return null;

    return {
      year,
      month,
      day,
      solarDate: `${year}-${pad2(month)}-${pad2(day)}`,
      inputCalendar: "lunar",
      isLeapMonth,
    };
  } catch {
    return null;
  }
}

/** 저장된 시간값이 "모름"인지 판별합니다. (빈 값도 모름으로 취급) */
export function isUnknownTime(value: unknown) {
  const textValue = String(value ?? "").trim();
  if (!textValue) return true;
  return textValue.includes("모름") || textValue.includes("미상");
}

/* ─────────────────────────────────────────────────────────────
 * 한국 표준시·서머타임 보정
 *
 * lunar-javascript 는 중국(UTC+8) 기준 절입 시각을 돌려줍니다.
 * 한국의 절입 판정(년주·월주·대운 경계)은 한국 표준시로 해야 하므로
 *  · 1900~1911, 1954-03-21~1961-08-09: UTC+8:30 (조선/한국 표준시)
 *  · 그 외: UTC+9
 * 기준으로 절입 경계를 보정합니다.
 * 일주·시주는 절입과 무관하므로 입력 시각을 그대로 쓰되,
 * 서머타임 기간의 "시계 시각"은 표준시(-1시간)로 환산합니다.
 * ───────────────────────────────────────────────────────────── */

type LocalParts = { year: number; month: number; day: number; hour: number; minute: number };

function toLocalMinutes(p: LocalParts) {
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, 0) / 60000;
}

function fromLocalMinutes(totalMinutes: number): LocalParts {
  const date = new Date(totalMinutes * 60000);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    hour: date.getUTCHours(),
    minute: date.getUTCMinutes(),
  };
}

function makeLocalMinutes(year: number, month: number, day: number, hour: number, minute: number) {
  return toLocalMinutes({ year, month, day, hour, minute });
}

type DstPeriod = { start: number; end: number; label: string };

// 한국 서머타임(일광절약시간) 시행 구간 — 시계를 +1시간 앞당긴 시각 기준.
// 시작 경계(start)부터 1시간은 존재하지 않는 시각이며, 종료 경계(end) 직전 1시간은
// 같은 시각이 두 번 나타납니다.
const KOREAN_DST_PERIODS: DstPeriod[] = [
  { start: [1948, 6, 1, 0, 0], end: [1948, 9, 13, 0, 0] },
  { start: [1949, 4, 3, 0, 0], end: [1949, 9, 11, 0, 0] },
  { start: [1950, 4, 1, 0, 0], end: [1950, 9, 10, 0, 0] },
  { start: [1951, 5, 6, 0, 0], end: [1951, 9, 9, 0, 0] },
  { start: [1955, 5, 5, 0, 0], end: [1955, 9, 9, 0, 0] },
  { start: [1956, 5, 20, 0, 0], end: [1956, 9, 30, 0, 0] },
  { start: [1957, 5, 5, 0, 0], end: [1957, 9, 22, 0, 0] },
  { start: [1958, 5, 4, 0, 0], end: [1958, 9, 21, 0, 0] },
  { start: [1959, 5, 3, 0, 0], end: [1959, 9, 20, 0, 0] },
  { start: [1960, 5, 1, 0, 0], end: [1960, 9, 13, 0, 0] },
  { start: [1987, 5, 10, 2, 0], end: [1987, 10, 11, 3, 0] },
  { start: [1988, 5, 8, 2, 0], end: [1988, 10, 9, 3, 0] },
].map((period) => ({
  start: makeLocalMinutes(
    period.start[0],
    period.start[1],
    period.start[2],
    period.start[3],
    period.start[4]
  ),
  end: makeLocalMinutes(
    period.end[0],
    period.end[1],
    period.end[2],
    period.end[3],
    period.end[4]
  ),
  label: `${period.start[0]}-${pad2(period.start[1])}-${pad2(period.start[2])} ~ ${period.end[0]}-${pad2(period.end[1])}-${pad2(period.end[2])}`,
}));

/** 입력한 생년월일(연도)이 한국 서머타임 시행 연도인지 — UI 안내용 */
export const KOREAN_DST_YEARS = [1948, 1949, 1950, 1951, 1955, 1956, 1957, 1958, 1959, 1960, 1987, 1988];

/** 한국 표준시 오프셋(시간). 역사적 UTC+8:30 기간 포함. */
export function getKstStandardOffsetHours(year: number, month: number, day: number) {
  const ymd = year * 10000 + month * 100 + day;
  // 1908~1911 대한제국 표준시(UTC+8:30)와 그 이전 평균태양시대, 1954-03-21~1961-08-09 환도 후 표준시
  if (ymd <= 19111231) return 8.5;
  if (ymd >= 19540321 && ymd <= 19610809) return 8.5;
  return 9;
}

type EffectiveTimeResult =
  | { ok: false; code: "dst_nonexistent"; message: string }
  | {
      ok: true;
      standard: LocalParts;
      dst: DstInfo;
      /** 절입 경계 비교용: lunar-js(UTC+8) 기준으로 환산한 입력 시각 */
      libraryBoundary: LocalParts;
    };

function resolveEffectiveTime(
  resolved: ResolvedBirthDate,
  hour: number,
  minute: number,
  dstCorrection: boolean
): EffectiveTimeResult {
  const local = { year: resolved.year, month: resolved.month, day: resolved.day, hour, minute };
  const localMinutes = toLocalMinutes(local);

  let standardMinutes = localMinutes;
  let dst: DstInfo = { applied: false, inDstPeriod: false };

  if (dstCorrection) {
    const period = KOREAN_DST_PERIODS.find(
      (item) => localMinutes >= item.start && localMinutes < item.end
    );

    if (period) {
      // 시작 직후 1시간은 시계가 건너뛰어 존재하지 않는 시각입니다.
      if (localMinutes < period.start + 60) {
        const gapStart = fromLocalMinutes(period.start);
        const gapEnd = fromLocalMinutes(period.start + 60);
        return {
          ok: false,
          code: "dst_nonexistent",
          message: `${resolved.solarDate} ${pad2(gapStart.hour)}:${pad2(gapStart.minute)}~${pad2(gapEnd.hour)}:${pad2(gapEnd.minute)}는 서머타임이 시작되며 시계가 ${pad2(gapEnd.hour)}:00으로 건너뛰어 존재하지 않는 시각입니다. ${pad2(gapEnd.hour)}:00 이후 시각으로 다시 입력해 주세요. (이미 표준시로 알고 있다면 '서머타임 자동 보정'을 꺼 주세요.)`,
        };
      }

      standardMinutes = localMinutes - 60;
      const ambiguous = localMinutes >= period.end - 60 && localMinutes < period.end;
      const standardParts = fromLocalMinutes(standardMinutes);
      dst = {
        applied: true,
        inDstPeriod: true,
        periodLabel: period.label,
        standardTime: `${pad2(standardParts.hour)}:${pad2(standardParts.minute)}`,
        standardDate: `${standardParts.year}-${pad2(standardParts.month)}-${pad2(standardParts.day)}`,
        ambiguous,
        note: ambiguous
          ? `서머타임 종료일(되돌림)과 겹치는 시각입니다. 서머타임 시계 시각(${pad2(hour)}:${pad2(minute)})으로 보고 표준시 ${pad2(standardParts.hour)}:${pad2(standardParts.minute)} 기준으로 계산했습니다.`
          : `서머타임 시계 시각(${pad2(hour)}:${pad2(minute)})을 표준시 ${pad2(standardParts.hour)}:${pad2(standardParts.minute)}로 환산해 계산했습니다.`,
      };
    }
  }

  const standard = fromLocalMinutes(standardMinutes);
  const offsetHours = getKstStandardOffsetHours(standard.year, standard.month, standard.day);
  // lunar-javascript 는 UTC+8 기준 → (한국 표준시 - 8시간) 만큼 시각을 당겨 넣으면
  // 절입 경계 비교가 한국 표준시 기준이 됩니다.
  const libraryAdjustMinutes = Math.round((offsetHours - 8) * 60);
  const libraryBoundary = fromLocalMinutes(standardMinutes - libraryAdjustMinutes);

  return { ok: true, standard, dst, libraryBoundary };
}

function parseTimeValue(birthTime: string) {
  const normalizedTime = String(birthTime).split("~")[0].trim();
  if (!/^\d{1,2}:\d{2}$/.test(normalizedTime)) return null;
  const [parsedHour, parsedMinute] = normalizedTime.split(":").map(Number);
  if (
    !Number.isInteger(parsedHour) ||
    !Number.isInteger(parsedMinute) ||
    parsedHour < 0 ||
    parsedHour > 23 ||
    parsedMinute < 0 ||
    parsedMinute > 59
  ) {
    return null;
  }
  return { hour: parsedHour, minute: parsedMinute };
}

/* ─────────────────────────────────────────────────────────────
 * 십성·오행 분석
 * ───────────────────────────────────────────────────────────── */

const STEMS = "甲乙丙丁戊己庚辛壬癸";
const BRANCHES = "子丑寅卯辰巳午未申酉戌亥";

const STEM_INFO: Record<string, { element: ElementKey; yang: boolean }> = {
  甲: { element: "wood", yang: true },
  乙: { element: "wood", yang: false },
  丙: { element: "fire", yang: true },
  丁: { element: "fire", yang: false },
  戊: { element: "earth", yang: true },
  己: { element: "earth", yang: false },
  庚: { element: "metal", yang: true },
  辛: { element: "metal", yang: false },
  壬: { element: "water", yang: true },
  癸: { element: "water", yang: false },
};

const BRANCH_HIDDEN_STEMS: Record<string, string[]> = {
  子: ["癸"],
  丑: ["己", "癸", "辛"],
  寅: ["甲", "丙", "戊"],
  卯: ["乙"],
  辰: ["戊", "乙", "癸"],
  巳: ["丙", "戊", "庚"],
  午: ["丁", "己"],
  未: ["己", "丁", "乙"],
  申: ["庚", "壬", "戊"],
  酉: ["辛"],
  戌: ["戊", "辛", "丁"],
  亥: ["壬", "甲"],
};

const ELEMENT_KO: Record<ElementKey, { ko: string; hanja: string }> = {
  wood: { ko: "목", hanja: "木" },
  fire: { ko: "화", hanja: "火" },
  earth: { ko: "토", hanja: "土" },
  metal: { ko: "금", hanja: "金" },
  water: { ko: "수", hanja: "水" },
};

// 오행 상생: 목→화→토→금→수→목
const GENERATES: Record<ElementKey, ElementKey> = {
  wood: "fire",
  fire: "earth",
  earth: "metal",
  metal: "water",
  water: "wood",
};
// 오행 상극: 목→토→수→화→금→목
const CONTROLS: Record<ElementKey, ElementKey> = {
  wood: "earth",
  earth: "water",
  water: "fire",
  fire: "metal",
  metal: "wood",
};

/** 일간(dayStem) 기준으로 다른 천간(otherStem)의 십성을 구합니다. */
export function getTenGod(dayStem: string, otherStem: string) {
  const day = STEM_INFO[dayStem];
  const other = STEM_INFO[otherStem];
  if (!day || !other) return "";

  const samePolarity = day.yang === other.yang;
  if (day.element === other.element) return samePolarity ? "비견" : "겁재";
  if (GENERATES[day.element] === other.element) return samePolarity ? "식신" : "상관";
  if (CONTROLS[day.element] === other.element) return samePolarity ? "편재" : "정재";
  if (CONTROLS[other.element] === day.element) return samePolarity ? "편관" : "정관";
  if (GENERATES[other.element] === day.element) return samePolarity ? "편인" : "정인";
  return "";
}

function buildSipsinPillar(dayStem: string, pillar: string, isDay = false): SipsinPillar {
  const chars = [...String(pillar ?? "")];
  const stem = chars[0] ?? "";
  const branch = chars[1] ?? "";
  const hiddenStems = branch ? BRANCH_HIDDEN_STEMS[branch] ?? [] : [];
  return {
    stem: isDay ? "일간(나)" : getTenGod(dayStem, stem),
    branch: hiddenStems.map((item) => getTenGod(dayStem, item)),
    hiddenStems,
  };
}

export function buildSipsin(fourPillars: FourPillars): Sipsin {
  const dayStem = [...String(fourPillars.day ?? "")][0] ?? "";
  return {
    year: buildSipsinPillar(dayStem, fourPillars.year),
    month: buildSipsinPillar(dayStem, fourPillars.month),
    day: buildSipsinPillar(dayStem, fourPillars.day, true),
    time: fourPillars.time ? buildSipsinPillar(dayStem, fourPillars.time) : null,
  };
}

function buildElementAnalysis(fourPillars: FourPillars, fiveElements: FiveElements): FiveElementsAnalysis {
  const keys: ElementKey[] = ["wood", "fire", "earth", "metal", "water"];
  const counts = { ...fiveElements };
  const total = keys.reduce((sum, key) => sum + counts[key], 0);
  const ratios = keys.reduce((acc, key) => {
    acc[key] = total > 0 ? Math.round((counts[key] / total) * 1000) / 10 : 0;
    return acc;
  }, {} as FiveElements);

  const max = Math.max(...keys.map((key) => counts[key]));
  const min = Math.min(...keys.map((key) => counts[key]));
  const strongest = keys.filter((key) => counts[key] === max);
  const weakest = keys.filter((key) => counts[key] === min);

  const dayStem = [...String(fourPillars.day ?? "")][0] ?? "";
  const dayInfo = STEM_INFO[dayStem];
  const elementKey = dayInfo?.element ?? "earth";

  return {
    counts,
    total,
    ratios,
    strongest,
    weakest,
    tieStrongest: strongest.length > 1,
    tieWeakest: weakest.length > 1,
    dayMaster: {
      stem: dayStem,
      element: ELEMENT_KO[elementKey].ko,
      elementHanja: ELEMENT_KO[elementKey].hanja,
    },
  };
}

/* ─────────────────────────────────────────────────────────────
 * 원국 계산
 * ───────────────────────────────────────────────────────────── */

/**
 * 생년월일시로 사주 원국과 오행 개수·십성·오행 비율을 계산합니다.
 * - 절입(입춘·소한·경칩 등) 경계는 한국 표준시(KST) 기준으로 보정합니다.
 * - 서머타임 기간의 시계 시각은 표준시로 환산합니다(옵션으로 해제 가능).
 * - 무효 날짜는 null을 돌려줍니다.
 */
export function calculateSaju(
  birthDate: string,
  birthTime: string,
  gender: string,
  options: SajuInputOptions = {}
): SajuResult | null {
  if (gender !== "남성" && gender !== "여성") return null;

  const resolved = resolveBirthDate(birthDate, options);
  if (!resolved) return null;

  const timeUnknown = options.timeUnknown === true || isUnknownTime(birthTime);

  let hour = 12;
  let minute = 0;

  if (!timeUnknown) {
    const parsedTime = parseTimeValue(birthTime);
    if (!parsedTime) return null;
    hour = parsedTime.hour;
    minute = parsedTime.minute;
  }

  const dstCorrection = options.dstCorrection !== false;
  const effective = resolveEffectiveTime(resolved, hour, minute, timeUnknown ? false : dstCorrection);
  if (!effective.ok) return null;

  const standard = effective.standard;
  const boundary = effective.libraryBoundary;

  // 일주·시주: 표준시 기준 (절입 보정 없음)
  const standardSolar = Solar.fromYmdHms(
    standard.year,
    standard.month,
    standard.day,
    standard.hour,
    standard.minute,
    0
  );
  const standardEightChar = standardSolar.getLunar().getEightChar();

  // 년주·월주: 한국 표준시 절입 경계로 보정한 시각(UTC+8 라이브러리 기준으로 환산) 사용
  const boundarySolar = Solar.fromYmdHms(
    boundary.year,
    boundary.month,
    boundary.day,
    boundary.hour,
    boundary.minute,
    0
  );
  const boundaryEightChar = boundarySolar.getLunar().getEightChar();

  const fourPillars: FourPillars = {
    year: boundaryEightChar.getYear(),
    month: boundaryEightChar.getMonth(),
    day: standardEightChar.getDay(),
    time: timeUnknown ? "" : standardEightChar.getTime(),
  };

  // 오행 개수는 보정된 원국 간지의 천간·지지 기본 오행으로 셉니다.
  const elementOfChar: Record<string, ElementKey> = {
    甲: "wood", 乙: "wood", 丙: "fire", 丁: "fire", 戊: "earth", 己: "earth", 庚: "metal", 辛: "metal", 壬: "water", 癸: "water",
    子: "water", 丑: "earth", 寅: "wood", 卯: "wood", 辰: "earth", 巳: "fire", 午: "fire", 未: "earth", 申: "metal", 酉: "metal", 戌: "earth", 亥: "water",
  };
  const fiveElements: FiveElements = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 };
  for (const pillar of [fourPillars.year, fourPillars.month, fourPillars.day, fourPillars.time]) {
    for (const char of pillar) {
      const key = elementOfChar[char];
      if (key) fiveElements[key] += 1;
    }
  }

  const elementAnalysis = buildElementAnalysis(fourPillars, fiveElements);
  const sipsin = buildSipsin(fourPillars);

  return {
    fourPillars,
    fiveElements,
    elementAnalysis,
    sipsin,
    timeUnknown,
    solarDate: `${standard.year}-${pad2(standard.month)}-${pad2(standard.day)}`,
    inputCalendar: resolved.inputCalendar,
    isLeapMonth: resolved.isLeapMonth,
    dst: effective.dst,
  };
}

/**
 * 입력 오류를 자세히 알려줍니다. calculateSaju가 null을 돌려준 이유를 사용자 문구로 반환합니다.
 * 정상이면 null.
 */
export function getSajuInputError(
  birthDate: string,
  birthTime: string,
  gender: string,
  options: SajuInputOptions = {}
): { code: string; message: string } | null {
  if (gender !== "남성" && gender !== "여성") {
    return { code: "invalid_gender", message: "성별을 선택해주세요." };
  }

  const resolved = resolveBirthDate(birthDate, options);
  if (!resolved) {
    const calendarType = options.calendarType === "lunar" ? "lunar" : "solar";
    if (calendarType === "lunar") {
      return {
        code: "invalid_date",
        message:
          "음력 생년월일 또는 윤달 선택이 올바르지 않습니다. 해당 연도에 있는 음력 날짜인지 확인해 주세요.",
      };
    }
    const parts = parseYmd(birthDate);
    if (parts) {
      return {
        code: "invalid_date",
        message: `${birthDate}은(는) 달력에 없는 날짜입니다. 생년월일을 정확히 확인해 주세요.`,
      };
    }
    return {
      code: "invalid_date",
      message: "생년월일 형식이 올바르지 않습니다. (예: 1990-05-12)",
    };
  }

  const timeUnknown = options.timeUnknown === true || isUnknownTime(birthTime);
  if (timeUnknown) return null;

  const parsed = parseTimeValue(birthTime);
  if (!parsed) {
    return { code: "invalid_time", message: "태어난 시간 형식이 올바르지 않습니다. (예: 14:30)" };
  }

  if (options.dstCorrection !== false) {
    const effective = resolveEffectiveTime(resolved, parsed.hour, parsed.minute, true);
    if (!effective.ok) {
      return { code: "dst_nonexistent", message: effective.message };
    }
  }

  return null;
}

export type DaYunItem = {
  ganZhi: string;
  startYear: number;
  endYear: number;
  /** 세는나이(한국식) 기준 시작·끝 나이 — lunar-javascript 원래 값 */
  startAge: number;
  endAge: number;
  /** 만 나이 기준(세는나이 - 1) 근사값 */
  startAgeInternational: number;
  endAgeInternational: number;
};

export type DaYunResult = {
  startText: string;
  /** 대운이 시작되는 대략 날짜 (YYYY-MM-DD, 한국 표준시 기준) */
  startDate: string;
  forward: boolean;
  /** 나이 기준 안내 */
  ageBasis: "세는나이";
  items: DaYunItem[];
};

/**
 * 대운(大運) 목록을 계산합니다. 10년 단위의 간지와 시작·끝 나이/연도를 돌려줍니다.
 * 절입 경계는 한국 표준시 기준으로 보정하고, 서머타임 기간은 표준시로 환산합니다.
 * startAge/endAge는 한국식 세는나이입니다. (만 나이는 startAgeInternational 참고)
 */
export function calculateDaYun(
  birthDate: string,
  birthTime: string,
  gender: string,
  options: SajuInputOptions = {}
): DaYunResult | null {
  try {
    if (gender !== "남성" && gender !== "여성") return null;

    const resolved = resolveBirthDate(birthDate, options);
    if (!resolved) return null;

    let hour = 12;
    let minute = 0;
    if (!isUnknownTime(birthTime)) {
      const parsed = parseTimeValue(birthTime);
      if (!parsed) return null;
      hour = parsed.hour;
      minute = parsed.minute;
    }

    const dstCorrection = options.dstCorrection !== false;
    const effective = resolveEffectiveTime(
      resolved,
      hour,
      minute,
      isUnknownTime(birthTime) ? false : dstCorrection
    );
    if (!effective.ok) return null;

    // 대운 시작 시점 계산도 절입 경계와 같은 기준(UTC+8 라이브러리 시각)을 씁니다.
    const boundary = effective.libraryBoundary;
    const boundarySolar = Solar.fromYmdHms(
      boundary.year,
      boundary.month,
      boundary.day,
      boundary.hour,
      boundary.minute,
      0
    );
    const eightChar = boundarySolar.getLunar().getEightChar();
    const yun = eightChar.getYun(gender === "남성" ? 1 : 0);

    type YunItem = {
      getGanZhi: () => string;
      getStartYear: () => number;
      getEndYear: () => number;
      getStartAge: () => number;
      getEndAge: () => number;
    };

    const items = (yun.getDaYun() as YunItem[])
      .map((item) => ({
        ganZhi: item.getGanZhi(),
        startYear: item.getStartYear(),
        endYear: item.getEndYear(),
        startAge: item.getStartAge(),
        endAge: item.getEndAge(),
      }))
      .filter((item) => Boolean(item.ganZhi))
      .map((item) => ({
        ...item,
        startAgeInternational: Math.max(0, item.startAge - 1),
        endAgeInternational: Math.max(0, item.endAge - 1),
      }));

    let startDate = "";
    try {
      const startSolar = yun.getStartSolar();
      const startSolarDate = startSolar.toYmd();
      const offsetHours = getKstStandardOffsetHours(
        effective.standard.year,
        effective.standard.month,
        effective.standard.day
      );
      // 라이브러리 시각(UTC+8) → 한국 표준시로 환산 (대략 날짜)
      const shiftMinutes = Math.round((offsetHours - 8) * 60);
      const approx = fromLocalMinutes(
        toLocalMinutes({
          year: startSolar.getYear(),
          month: startSolar.getMonth(),
          day: startSolar.getDay(),
          hour: startSolar.getHour(),
          minute: startSolar.getMinute(),
        }) + shiftMinutes
      );
      startDate = `${approx.year}-${pad2(approx.month)}-${pad2(approx.day)}`;
    } catch {
      startDate = startSolarDateFallback(yun);
    }

    return {
      startText: `${yun.getStartYear()}년 ${yun.getStartMonth()}개월 ${yun.getStartDay()}일 후 시작`,
      startDate,
      forward: Boolean(yun.isForward()),
      ageBasis: "세는나이",
      items,
    };
  } catch (error) {
    console.error("da-yun calc error", error);
    return null;
  }
}

function startSolarDateFallback(yun: { getStartSolar?: () => { toYmd?: () => string } }) {
  try {
    return yun.getStartSolar?.()?.toYmd?.() ?? "";
  } catch {
    return "";
  }
}

const YEAR_STEMS = "甲乙丙丁戊己庚辛壬癸";
const YEAR_BRANCHES = "子丑寅卯辰巳午未申酉戌亥";

export function getYearGanZhi(year: number) {
  const stem = YEAR_STEMS[((year - 4) % 10 + 10) % 10];
  const branch = YEAR_BRANCHES[((year - 4) % 12 + 12) % 12];
  return `${stem}${branch}`;
}

export type YearLuck = { year: number; ganZhi: string };

/** 한국 시간 기준 올해부터 count개 연도의 세운(歲運) 간지를 돌려줍니다. */
export function getUpcomingYearLuck(count = 4, now = new Date()): YearLuck[] {
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const startYear = kst.getUTCFullYear();

  return Array.from({ length: count }, (_, index) => {
    const year = startYear + index;
    return { year, ganZhi: getYearGanZhi(year) };
  });
}

/* ─────────────────────────────────────────────────────────────
 * 월운(月運) — 한국 표준시 절입 기준 월건
 * ───────────────────────────────────────────────────────────── */

export type MonthLuck = {
  year: number;
  /** 달력상 월 (1~12) */
  month: number;
  /** 월건 간지 */
  ganZhi: string;
  /** 해당 절기의 이름 (소한·입춘·경칩…) */
  term: string;
  /** 월건이 시작되는 절입 시각 (한국 표준시) */
  startDateTime: string;
  startDate: string;
  startTime: string;
  /** 다음 월건(다음 절입) 시각 */
  endDateTime: string;
  endDate: string;
  endTime: string;
  /** 1월은 전년도 연간(年干)의 마지막 월이라는 안내 */
  note?: string;
};

const MONTH_TERMS_BY_CALENDAR_MONTH: Array<{ names: string[]; ko: string; branch: string }> = [
  { names: ["小寒", "XIAO_HAN", "소한"], ko: "소한", branch: "丑" }, // 1월
  { names: ["立春", "LI_CHUN", "입춘"], ko: "입춘", branch: "寅" }, // 2월
  { names: ["惊蛰", "JING_ZHE", "경칩"], ko: "경칩", branch: "卯" }, // 3월
  { names: ["清明", "QING_MING", "청명"], ko: "청명", branch: "辰" }, // 4월
  { names: ["立夏", "LI_XIA", "입하"], ko: "입하", branch: "巳" }, // 5월
  { names: ["芒种", "MANG_ZHONG", "망종"], ko: "망종", branch: "午" }, // 6월
  { names: ["小暑", "XIAO_SHU", "소서"], ko: "소서", branch: "未" }, // 7월
  { names: ["立秋", "LI_QIU", "입추"], ko: "입추", branch: "申" }, // 8월
  { names: ["白露", "BAI_LU", "백로"], ko: "백로", branch: "酉" }, // 9월
  { names: ["寒露", "HAN_LU", "한로"], ko: "한로", branch: "戌" }, // 10월
  { names: ["立冬", "LI_DONG", "입동"], ko: "입동", branch: "亥" }, // 11월
  { names: ["大雪", "DA_XUE", "대설"], ko: "대설", branch: "子" }, // 12월
];

/** 지지(월지)와 연간(年干)으로 월간(月干)을 구합니다. (五虎遁) */
export function getMonthGanZhi(yearGanZhi: string, branch: string) {
  const yearStem = yearGanZhi[0] ?? "";
  const yearStemIndex = YEAR_STEMS.indexOf(yearStem);
  if (yearStemIndex < 0) return "";
  const branchIndex = YEAR_BRANCHES.indexOf(branch);
  if (branchIndex < 0) return "";
  const firstMonthStem = ((yearStemIndex % 5) * 2 + 2) % 10; // 寅월 천간
  const offset = ((branchIndex - 2) % 12 + 12) % 12;
  const monthStem = (firstMonthStem + offset) % 10;
  return `${YEAR_STEMS[monthStem]}${branch}`;
}

function parseSolarObject(solar: { getYear: () => number; getMonth: () => number; getDay: () => number; getHour: () => number; getMinute: () => number; getSecond: () => number }) {
  return {
    year: solar.getYear(),
    month: solar.getMonth(),
    day: solar.getDay(),
    hour: solar.getHour(),
    minute: solar.getMinute(),
    second: solar.getSecond(),
  };
}

type MonthTermInstant = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  term: string;
  branch: string;
};

function computeMonthTermInstants(year: number): Array<MonthTermInstant | null> {
  const lunar = Solar.fromYmd(year, 6, 1).getLunar();
  const table = lunar.getJieQiTable() as Record<
    string,
    {
      getYear: () => number;
      getMonth: () => number;
      getDay: () => number;
      getHour: () => number;
      getMinute: () => number;
      getSecond: () => number;
    }
  >;

  return MONTH_TERMS_BY_CALENDAR_MONTH.map((definition, index) => {
    const calendarMonth = index + 1;
    // 같은 절기 이름이 전년도·다음 해에도 들어 있으므로 반드시 해당 연·월의 절기를 고릅니다.
    const matched = Object.keys(table)
      .map((name) => ({ name, raw: parseSolarObject(table[name]) }))
      .filter(
        ({ name, raw }) =>
          raw.year === year &&
          raw.month === calendarMonth &&
          definition.names.some(
            (allowed) => name === allowed || name.toLowerCase() === allowed.toLowerCase()
          )
      )
      .sort((a, b) => {
        const aSeconds =
          makeLocalMinutes(a.raw.year, a.raw.month, a.raw.day, a.raw.hour, a.raw.minute) * 60 +
          a.raw.second;
        const bSeconds =
          makeLocalMinutes(b.raw.year, b.raw.month, b.raw.day, b.raw.hour, b.raw.minute) * 60 +
          b.raw.second;
        return aSeconds - bSeconds;
      })[0];
    if (!matched) return null;

    const raw = matched.raw;
    const offsetHours = getKstStandardOffsetHours(raw.year, raw.month, raw.day);
    const kstMinutes =
      makeLocalMinutes(raw.year, raw.month, raw.day, raw.hour, raw.minute) +
      Math.round((offsetHours - 8) * 60) +
      Math.round(raw.second / 60);
    const kst = fromLocalMinutes(kstMinutes);
    return { ...kst, term: definition.ko, branch: definition.branch };
  });
}

/**
 * 해당 양력 연도의 월운(12개월)을 한국 표준시 절입 기준으로 계산합니다.
 * 절입 시각은 lunar-javascript 절기표(UTC+8)에 한국 표준시 오프셋을 더해 보정합니다.
 */
export function getMonthLuck(year: number): MonthLuck[] {
  try {
    const termInstants = computeMonthTermInstants(year);
    const nextYearTermInstants = computeMonthTermInstants(year + 1);

    const months: MonthLuck[] = [];
    for (let index = 0; index < 12; index += 1) {
      const current = termInstants[index];
      if (!current) continue;
      const next = termInstants[index + 1] ?? nextYearTermInstants[0] ?? null;

      // 1월(소한)은 전년도 연간을 기준으로 월간을 정합니다.
      const ganZhi = getMonthGanZhi(
        getYearGanZhi(index === 0 ? year - 1 : year),
        current.branch
      );

      const startDateTime = `${current.year}-${pad2(current.month)}-${pad2(current.day)} ${pad2(current.hour)}:${pad2(current.minute)}`;
      const startDate = `${current.year}-${pad2(current.month)}-${pad2(current.day)}`;
      const startTime = `${pad2(current.hour)}:${pad2(current.minute)}`;

      const endDateTime = next
        ? `${next.year}-${pad2(next.month)}-${pad2(next.day)} ${pad2(next.hour)}:${pad2(next.minute)}`
        : "";
      const endDate = next ? `${next.year}-${pad2(next.month)}-${pad2(next.day)}` : "";
      const endTime = next ? `${pad2(next.hour)}:${pad2(next.minute)}` : "";

      months.push({
        year,
        month: index + 1,
        ganZhi,
        term: current.term,
        startDateTime,
        startDate,
        startTime,
        endDateTime,
        endDate,
        endTime,
        ...(index === 0
          ? { note: `${year - 1}년(${getYearGanZhi(year - 1)}) 연간의 마지막 달` }
          : {}),
      });
    }

    return months;
  } catch (error) {
    console.error("month luck calc error", error);
    return [];
  }
}

/** 한국 시간 기준 올해와 다음 해의 월운을 돌려줍니다. */
export function getUpcomingMonthLuck(now = new Date()): { year: number; months: MonthLuck[] }[] {
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const startYear = kst.getUTCFullYear();
  return [startYear, startYear + 1].map((year) => ({ year, months: getMonthLuck(year) }));
}
