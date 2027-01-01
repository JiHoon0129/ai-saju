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

export type SajuResult = {
  fourPillars: FourPillars;
  fiveElements: FiveElements;
  /** 태어난 시간을 몰라 시주를 제외했는지 */
  timeUnknown: boolean;
  /** 계산에 사용한 양력 생년월일 (YYYY-MM-DD) */
  solarDate: string;
  /** 입력한 달력 종류 */
  inputCalendar: CalendarType;
  /** 음력 윤달 입력 여부 */
  isLeapMonth: boolean;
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
 *
 * 음력→양력 변환은 중국 음력(lunar-javascript)이 아니라 한국 음력(KASI 기준)
 * 데이터를 쓰는 korean-lunar-calendar 로 합니다.
 * 예) 음력 2027-01-01 → 양력 2027-02-07 (설날), 2012 윤3월 15일 → 2012-05-05,
 *     2017 윤5월 15일 → 2017-07-08.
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
    // 한국 음력(KASI) 기준 변환. 지원 범위(음력 1000~2050년)를 벗어나거나
    // 그 해에 없는 날짜·윤달이면 setLunarDate가 false를 돌려줍니다.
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

/**
 * 생년월일시로 사주 원국과 오행 개수를 계산합니다.
 * - birthDate는 양력(기본) 또는 옵션으로 음력(윤달 포함)을 받아 양력으로 변환합니다.
 * - "14:30~16:00" 처럼 범위로 들어오면 시작 시간만 사용합니다.
 * - 태어난 시간을 모르면 시주 없이 년·월·일주 3기둥(6글자)으로 계산합니다.
 *   (시간을 임의의 값으로 채우지 않고, 일주·월주는 달력 날짜의 정오 기준으로 구합니다.)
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
    const normalizedTime = String(birthTime).split("~")[0].trim();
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

    hour = parsedHour;
    minute = parsedMinute;
  }

  const solar = Solar.fromYmdHms(
    resolved.year,
    resolved.month,
    resolved.day,
    hour,
    minute,
    0
  );
  const lunar = solar.getLunar();
  const eightChar = lunar.getEightChar();

  const fourPillars: FourPillars = {
    year: eightChar.getYear(),
    month: eightChar.getMonth(),
    day: eightChar.getDay(),
    time: timeUnknown ? "" : eightChar.getTime(),
  };

  const fiveElementList = [
    ...eightChar.getYearWuXing().split(""),
    ...eightChar.getMonthWuXing().split(""),
    ...eightChar.getDayWuXing().split(""),
    ...(timeUnknown ? [] : eightChar.getTimeWuXing().split("")),
  ];

  const fiveElements: FiveElements = {
    wood: fiveElementList.filter((item) => item === "木").length,
    fire: fiveElementList.filter((item) => item === "火").length,
    earth: fiveElementList.filter((item) => item === "土").length,
    metal: fiveElementList.filter((item) => item === "金").length,
    water: fiveElementList.filter((item) => item === "水").length,
  };

  return {
    fourPillars,
    fiveElements,
    timeUnknown,
    solarDate: resolved.solarDate,
    inputCalendar: resolved.inputCalendar,
    isLeapMonth: resolved.isLeapMonth,
  };
}

export type DaYunItem = {
  ganZhi: string;
  startYear: number;
  endYear: number;
  startAge: number;
  endAge: number;
};

export type DaYunResult = {
  startText: string;
  forward: boolean;
  items: DaYunItem[];
};

/**
 * 대운(大運) 목록을 계산합니다. 10년 단위의 간지와 시작·끝 나이/연도를 돌려줍니다.
 * 계산에 실패하면 null을 돌려주고, 리포트는 원국만으로 계속 생성됩니다.
 * 태어난 시간을 모르면 정오 기준으로 계산합니다.
 */
export function calculateDaYun(
  birthDate: string,
  birthTime: string,
  gender: string
): DaYunResult | null {
  try {
    if (gender !== "남성" && gender !== "여성") return null;

    const resolved = resolveBirthDate(birthDate);
    if (!resolved) return null;

    let hour = 12;
    let minute = 0;

    if (!isUnknownTime(birthTime)) {
      const normalizedTime = String(birthTime).split("~")[0].trim();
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

      hour = parsedHour;
      minute = parsedMinute;
    }

    const solar = Solar.fromYmdHms(
      resolved.year,
      resolved.month,
      resolved.day,
      hour,
      minute,
      0
    );
    const eightChar = solar.getLunar().getEightChar();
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
      .filter((item) => Boolean(item.ganZhi));

    return {
      startText: `${yun.getStartYear()}년 ${yun.getStartMonth()}개월 ${yun.getStartDay()}일 후 시작`,
      forward: Boolean(yun.isForward()),
      items,
    };
  } catch (error) {
    console.error("da-yun calc error", error);
    return null;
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
