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
