import { Solar } from "lunar-javascript";

export type FourPillars = {
  year: string;
  month: string;
  day: string;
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
};

/**
 * 생년월일시(양력)로 사주 원국과 오행 개수를 계산합니다.
 * "14:30~16:00" 처럼 범위로 들어오면 시작 시간만 사용합니다.
 */
export function calculateSaju(
  birthDate: string,
  birthTime: string,
  gender: string
): SajuResult | null {
  const [year, month, day] = String(birthDate).split("-").map(Number);
  const normalizedTime = String(birthTime).split("~")[0].trim();
  const [hour, minute] = normalizedTime.split(":").map(Number);

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    year < 1900 ||
    year > 2100 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59 ||
    (gender !== "남성" && gender !== "여성")
  ) {
    return null;
  }

  const solar = Solar.fromYmdHms(year, month, day, hour, minute, 0);
  const lunar = solar.getLunar();
  const eightChar = lunar.getEightChar();

  const fourPillars: FourPillars = {
    year: eightChar.getYear(),
    month: eightChar.getMonth(),
    day: eightChar.getDay(),
    time: eightChar.getTime(),
  };

  const fiveElementList = [
    ...eightChar.getYearWuXing().split(""),
    ...eightChar.getMonthWuXing().split(""),
    ...eightChar.getDayWuXing().split(""),
    ...eightChar.getTimeWuXing().split(""),
  ];

  const fiveElements: FiveElements = {
    wood: fiveElementList.filter((item) => item === "木").length,
    fire: fiveElementList.filter((item) => item === "火").length,
    earth: fiveElementList.filter((item) => item === "土").length,
    metal: fiveElementList.filter((item) => item === "金").length,
    water: fiveElementList.filter((item) => item === "水").length,
  };

  return { fourPillars, fiveElements };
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
 */
export function calculateDaYun(
  birthDate: string,
  birthTime: string,
  gender: string
): DaYunResult | null {
  try {
    const [year, month, day] = String(birthDate).split("-").map(Number);
    const normalizedTime = String(birthTime).split("~")[0].trim();
    const [hour, minute] = normalizedTime.split(":").map(Number);

    if (
      !Number.isInteger(year) ||
      !Number.isInteger(month) ||
      !Number.isInteger(day) ||
      !Number.isInteger(hour) ||
      !Number.isInteger(minute) ||
      (gender !== "남성" && gender !== "여성")
    ) {
      return null;
    }

    const solar = Solar.fromYmdHms(year, month, day, hour, minute, 0);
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
