import { after, NextResponse } from "next/server";
import { getOpenAIClient, getOpenAIModel, isOpenAIConfigured } from "@/lib/openai";
import { getClientIp, rateLimit, tooManyRequestsResponse } from "@/lib/rate-limit";
import {
  calculateSaju,
  getSajuInputError,
  resolveBirthDate,
  type CalendarType,
} from "@/lib/saju-calc";
import { recordFreeUsage } from "@/lib/usage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// 무료 맛보기 분석: 화면에 보여주는 3개 항목만 짧게 생성해 대기 시간을 줄입니다.
function buildPrompt(params: {
  birthDate: string;
  solarDate: string;
  inputCalendar: CalendarType;
  isLeapMonth: boolean;
  timeUnknown: boolean;
  birthTime: string;
  gender: string;
  fourPillars: { year: string; month: string; day: string; time: string };
  fiveElements: {
    wood: number;
    fire: number;
    earth: number;
    metal: number;
    water: number;
  };
  dstNote?: string;
}) {
  const {
    birthDate,
    solarDate,
    inputCalendar,
    isLeapMonth,
    timeUnknown,
    birthTime,
    gender,
    fourPillars,
    fiveElements,
    dstNote,
  } = params;

  const calendarNote =
    inputCalendar === "lunar"
      ? `양력 ${solarDate} (입력: 음력 ${birthDate}${isLeapMonth ? " 윤달" : ""})`
      : solarDate;

  const pillarLine = timeUnknown
    ? `년주 ${fourPillars.year} / 월주 ${fourPillars.month} / 일주 ${fourPillars.day} / 시주: 태어난 시간을 몰라 제외`
    : `년주 ${fourPillars.year} / 월주 ${fourPillars.month} / 일주 ${fourPillars.day} / 시주 ${fourPillars.time}`;

  const elementNote = timeUnknown ? " (시주를 제외한 3기둥 6글자 기준)" : "";

  return `당신은 한국 전통 사주를 쉽게 풀어주는 상담가입니다.
아래 프로그램이 계산한 사주 원국을 그대로 근거로, 무료 맛보기 분석을 작성하세요.

[입력]
생년월일: ${calendarNote}
태어난 시간: ${timeUnknown ? "모름 (시주 제외)" : birthTime}${dstNote ? `\n서머타임 보정: ${dstNote}` : ""}
성별: ${gender}

[사주 원국]
${pillarLine}

[오행]
목 ${fiveElements.wood} · 화 ${fiveElements.fire} · 토 ${fiveElements.earth} · 금 ${fiveElements.metal} · 수 ${fiveElements.water}${elementNote}

[작성 규칙]
- 위 간지를 절대 바꾸거나 추측하지 마세요.
- 미래를 단정하지 말고 전통 해석 관점에서 부드럽게 설명하세요.
- 질병·의료·법률·투자·도박·수명·이별을 확정적으로 단정하지 말고, "무조건·반드시·100%·절대" 같은 표현은 쓰지 마세요.
- 이모지(😊, 🔥 등)와 장식용 특수기호(□, ✓, ★)는 쓰지 마세요.
- 각 항목은 3~4문장으로 짧고 밀도 있게 쓰세요. (전체 600자 내외)
- 인사말이나 마무리 멘트 없이 아래 형식만 출력하세요.${
    timeUnknown
      ? `
- 태어난 시간을 몰라 시주는 제외했습니다. 시주를 추측하거나 다른 시각을 지어내지 말고, 년주·월주·일주 3기둥과 오행만 근거로 해석하세요. "태어난 시간을 몰라 시주를 제외한 년·월·일주 3기둥 기준"이라는 점을 핵심 성향 첫 문장에 자연스럽게 한 번 밝혀 주세요.`
      : ""
  }${
    inputCalendar === "lunar"
      ? `
- 고객이 입력한 음력 생일${isLeapMonth ? " (윤달)" : ""}은 위 양력 날짜(${solarDate})로 변환해 원국을 계산한 것입니다. 변환된 양력 날짜와 원국을 기준으로 해석하세요.`
      : ""
  }

1. 핵심 성향
2. 강점과 매력
3. 지금 활용하면 좋은 조언`;
}

export async function POST(request: Request) {
  // 공개 API이므로 IP 기준으로 호출 횟수를 제한합니다. (10분에 8회)
  const ip = getClientIp(request);
  const limit = rateLimit(`saju:${ip}`, 8, 10 * 60 * 1000);

  if (!limit.allowed) {
    return tooManyRequestsResponse(
      limit.retryAfterSeconds,
      "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요."
    );
  }

  try {
    const body = await request.json();

    const birthDate =
      typeof body.birthDate === "string" ? body.birthDate.trim() : "";
    const rawBirthTime =
      typeof body.birthTime === "string" ? body.birthTime.trim() : "";
    const gender = typeof body.gender === "string" ? body.gender.trim() : "";
    const calendarType: CalendarType =
      body.calendarType === "lunar" ? "lunar" : "solar";
    const isLeapMonth =
      calendarType === "lunar" && body.isLeapMonth === true;
    const timeUnknown = body.timeUnknown === true;
    const birthTime = timeUnknown ? "" : rawBirthTime;
    const dstCorrection = body.dstCorrection !== false;

    if (!birthDate || !gender || (!timeUnknown && !birthTime)) {
      return NextResponse.json(
        {
          error: "생년월일, 태어난 시간(모르면 '시간 모름' 선택), 성별을 입력해주세요.",
        },
        { status: 400 }
      );
    }

    const options = { calendarType, isLeapMonth, timeUnknown, dstCorrection };
    const inputError = getSajuInputError(birthDate, birthTime, gender, options);

    if (inputError) {
      return NextResponse.json(
        { error: inputError.message, code: inputError.code },
        { status: 400 }
      );
    }

    const resolved = resolveBirthDate(birthDate, options);

    if (!resolved) {
      return NextResponse.json(
        {
          error:
            calendarType === "lunar"
              ? "음력 생년월일 또는 윤달 선택이 올바르지 않습니다. 해당 연도에 있는 음력 날짜인지 확인해 주세요."
              : "생년월일 형식이 올바르지 않습니다. (예: 1990-05-12)",
        },
        { status: 400 }
      );
    }

    const saju = calculateSaju(birthDate, birthTime, gender, options);

    if (!saju) {
      return NextResponse.json(
        { error: "생년월일 또는 태어난 시간 형식이 올바르지 않습니다." },
        { status: 400 }
      );
    }

    if (!isOpenAIConfigured()) {
      return NextResponse.json(
        { error: "AI 분석 기능이 준비되지 않았습니다. 관리자에게 문의해 주세요." },
        { status: 503 }
      );
    }

    const prompt = buildPrompt({
      birthDate,
      solarDate: resolved.solarDate,
      inputCalendar: resolved.inputCalendar,
      isLeapMonth: resolved.isLeapMonth,
      timeUnknown: saju.timeUnknown,
      birthTime,
      gender,
      fourPillars: saju.fourPillars,
      fiveElements: saju.fiveElements,
      dstNote: saju.dst.applied ? saju.dst.note : undefined,
    });

    const stream = await getOpenAIClient().responses.create({
      model: getOpenAIModel(),
      input: prompt,
      max_output_tokens: 900,
      stream: true,
    });

    const encoder = new TextEncoder();

    // 첫 줄은 사주 원국/오행 정보(JSON), 그 뒤는 AI 텍스트가 이어집니다.
    const readable = new ReadableStream<Uint8Array>({
      async start(controller) {
        controller.enqueue(
          encoder.encode(
            `${JSON.stringify({
              fourPillars: saju.fourPillars,
              fiveElements: saju.fiveElements,
              sipsin: saju.sipsin,
              elementAnalysis: saju.elementAnalysis,
              timeUnknown: saju.timeUnknown,
              solarDate: saju.solarDate,
              inputCalendar: saju.inputCalendar,
              isLeapMonth: saju.isLeapMonth,
              dst: saju.dst,
            })}\n`
          )
        );

        try {
          for await (const event of stream) {
            if (event.type === "response.output_text.delta" && event.delta) {
              controller.enqueue(encoder.encode(event.delta));
            }
          }
        } catch (error) {
          console.error("saju stream error:", error);
          controller.enqueue(
            encoder.encode("\n\n[분석이 중간에 끊겼습니다. 다시 시도해 주세요.]")
          );
        } finally {
          controller.close();
        }
      },
    });

    // 무료 분석이 정상적으로 시작된 경우에만, 응답(스트리밍)이 끝난 뒤
    // 이용 통계를 백그라운드로 기록합니다. 기록 실패는 분석 결과에 영향을 주지 않습니다.
    try {
      after(async () => {
        await recordFreeUsage();
      });
    } catch (error) {
      console.error("saju usage schedule error:", error);
    }

    return new Response(readable, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    console.error("saju api error:", error);

    return NextResponse.json(
      { error: "AI 사주 분석 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
