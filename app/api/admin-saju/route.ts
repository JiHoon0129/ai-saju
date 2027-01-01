import { NextResponse } from "next/server";
import { guardAdminRequest } from "@/lib/admin-auth";
import {
  calculateDaYun,
  calculateSaju,
  getSajuInputError,
  getUpcomingMonthLuck,
  getUpcomingYearLuck,
  type CalendarType,
} from "@/lib/saju-calc";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * 관리자 분석 도구용 만세력 계산 API.
 * 고객 리포트(app/api/admin/orders/.../report)와 완전히 같은 함수로 계산해
 * 원국·오행·십성·대운·세운·월운을 모두 돌려줍니다.
 */
export async function POST(request: Request) {
  // 관리자 전용 API: 로그인한 관리자만 실행할 수 있습니다.
  const unauthorized = guardAdminRequest(request);
  if (unauthorized) return unauthorized;

  try {
    const body = await request.json();

    const birthDate = typeof body.birthDate === "string" ? body.birthDate.trim() : "";
    const rawBirthTime = typeof body.birthTime === "string" ? body.birthTime.trim() : "";
    const gender = typeof body.gender === "string" ? body.gender.trim() : "";
    const calendarType: CalendarType = body.calendarType === "lunar" ? "lunar" : "solar";
    const isLeapMonth = calendarType === "lunar" && body.isLeapMonth === true;
    const timeUnknown = body.timeUnknown === true || rawBirthTime === "" || rawBirthTime.includes("모름");
    const birthTime = timeUnknown ? "" : rawBirthTime;
    const dstCorrection = body.dstCorrection !== false;

    if (!birthDate || !gender) {
      return NextResponse.json(
        { error: "생년월일과 성별을 모두 입력해주세요." },
        { status: 400 }
      );
    }

    if (!timeUnknown && !birthTime) {
      return NextResponse.json(
        { error: "태어난 시간을 입력하거나 '시간 모름'을 선택해주세요." },
        { status: 400 }
      );
    }

    const options = { calendarType, isLeapMonth, timeUnknown, dstCorrection };
    const inputError = getSajuInputError(birthDate, birthTime, gender, options);
    if (inputError) {
      return NextResponse.json({ error: inputError.message, code: inputError.code }, { status: 400 });
    }

    const saju = calculateSaju(birthDate, birthTime, gender, options);
    if (!saju) {
      return NextResponse.json(
        { error: "생년월일 또는 태어난 시간 형식이 올바르지 않습니다." },
        { status: 400 }
      );
    }

    const daYun = calculateDaYun(birthDate, birthTime, gender, options);
    const yearLuck = getUpcomingYearLuck(4);
    const monthLuck = getUpcomingMonthLuck();

    return NextResponse.json({
      fourPillars: saju.fourPillars,
      fiveElements: saju.fiveElements,
      elementAnalysis: saju.elementAnalysis,
      sipsin: saju.sipsin,
      timeUnknown: saju.timeUnknown,
      solarDate: saju.solarDate,
      inputCalendar: saju.inputCalendar,
      isLeapMonth: saju.isLeapMonth,
      dst: saju.dst,
      daYun,
      yearLuck,
      monthLuck,
    });
  } catch (error) {
    console.error("admin-saju error:", error);

    return NextResponse.json(
      { error: "관리자 만세력 계산 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
