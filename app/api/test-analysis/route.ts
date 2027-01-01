import { NextResponse } from "next/server";
import { getAdminProduct } from "@/lib/admin-products";
import { guardAdminRequest } from "@/lib/admin-auth";
import { buildPrompt } from "@/lib/analysis-prompt";
import { getOpenAIClient, getOpenAIModel, isOpenAIConfigured } from "@/lib/openai";
import { REPORT_MAX_OUTPUT_TOKENS } from "@/lib/report-spec";
import {
  calculateDaYun,
  calculateSaju,
  getSajuInputError,
  getUpcomingMonthLuck,
  getUpcomingYearLuck,
  type CalendarType,
  type SajuInputOptions,
} from "@/lib/saju-calc";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

type PersonData = {
  birthDate: string;
  birthTime: string;
  gender: string;
  calendarType?: string;
  isLeapMonth?: boolean;
  timeUnknown?: boolean;
  dstCorrection?: boolean;
};

function cleanText(value: unknown) {
  if (typeof value !== "string") return "";
  return value.trim();
}

function personOptions(person: PersonData): SajuInputOptions {
  const calendarType: CalendarType = person.calendarType === "lunar" ? "lunar" : "solar";
  return {
    calendarType,
    isLeapMonth: calendarType === "lunar" && person.isLeapMonth === true,
    timeUnknown: person.timeUnknown === true || cleanText(person.birthTime) === "",
    dstCorrection: person.dstCorrection !== false,
  };
}

export async function POST(request: Request) {
  // 관리자 전용 API: 로그인한 관리자만 실행할 수 있습니다.
  const unauthorized = guardAdminRequest(request);
  if (unauthorized) return unauthorized;

  try {
    if (!isOpenAIConfigured()) {
      return NextResponse.json(
        {
          error: "OPENAI_API_KEY가 설정되지 않았습니다.",
        },
        { status: 500 }
      );
    }

    const body = await request.json();

    const { productId, customer, partner } = body;

    if (!productId) {
      return NextResponse.json(
        { error: "상품이 선택되지 않았습니다." },
        { status: 400 }
      );
    }

    const product = getAdminProduct(productId);

    if (!product) {
      return NextResponse.json(
        { error: "존재하지 않는 상품입니다." },
        { status: 400 }
      );
    }

    if (!customer) {
      return NextResponse.json(
        { error: "고객 정보가 없습니다." },
        { status: 400 }
      );
    }

    if (
      !cleanText(customer.birthDate) ||
      !cleanText(customer.gender) ||
      (!cleanText(customer.birthTime) && customer.timeUnknown !== true)
    ) {
      return NextResponse.json(
        { error: "고객의 생년월일, 출생시간, 성별을 확인해주세요." },
        { status: 400 }
      );
    }

    const customerPerson = customer as PersonData;
    const customerOptions = personOptions(customerPerson);
    const customerInputError = getSajuInputError(
      cleanText(customerPerson.birthDate),
      cleanText(customerPerson.birthTime),
      cleanText(customerPerson.gender),
      customerOptions
    );
    if (customerInputError) {
      return NextResponse.json({ error: customerInputError.message }, { status: 400 });
    }

    const customerSaju = calculateSaju(
      cleanText(customerPerson.birthDate),
      cleanText(customerPerson.birthTime),
      cleanText(customerPerson.gender),
      customerOptions
    );
    if (!customerSaju) {
      return NextResponse.json(
        { error: "고객 사주 계산 결과가 없습니다." },
        { status: 400 }
      );
    }

    let partnerSaju: ReturnType<typeof calculateSaju> = null;
    if (productId === "compatibility") {
      if (!partner) {
        return NextResponse.json(
          { error: "궁합 분석에는 상대방 정보가 필요합니다." },
          { status: 400 }
        );
      }

      if (
        !cleanText(partner.birthDate) ||
        !cleanText(partner.gender) ||
        (!cleanText(partner.birthTime) && partner.timeUnknown !== true)
      ) {
        return NextResponse.json(
          { error: "상대방의 생년월일, 출생시간, 성별을 확인해주세요." },
          { status: 400 }
        );
      }

      const partnerPerson = partner as PersonData;
      const partnerOptions = personOptions(partnerPerson);
      const partnerInputError = getSajuInputError(
        cleanText(partnerPerson.birthDate),
        cleanText(partnerPerson.birthTime),
        cleanText(partnerPerson.gender),
        partnerOptions
      );
      if (partnerInputError) {
        return NextResponse.json({ error: `상대방: ${partnerInputError.message}` }, { status: 400 });
      }

      partnerSaju = calculateSaju(
        cleanText(partnerPerson.birthDate),
        cleanText(partnerPerson.birthTime),
        cleanText(partnerPerson.gender),
        partnerOptions
      );
      if (!partnerSaju) {
        return NextResponse.json(
          { error: "상대방 사주 계산 결과가 없습니다." },
          { status: 400 }
        );
      }
    }

    // 고객 리포트 생성 경로(app/api/admin/orders/.../report)와 완전히 같은 데이터를 만듭니다.
    const daYun = calculateDaYun(
      cleanText(customerPerson.birthDate),
      cleanText(customerPerson.birthTime),
      cleanText(customerPerson.gender),
      customerOptions
    );
    const partnerDaYun =
      partnerSaju && partner
        ? calculateDaYun(
            cleanText((partner as PersonData).birthDate),
            cleanText((partner as PersonData).birthTime),
            cleanText((partner as PersonData).gender),
            personOptions(partner as PersonData)
          )
        : null;
    const yearLuck = getUpcomingYearLuck(4);
    const monthLuck = getUpcomingMonthLuck();

    const prompt = buildPrompt({
      productName: product.name,
      productId,
      customer: {
        birthDate: customerSaju.solarDate,
        birthTime: customerOptions.timeUnknown ? "모름" : cleanText(customerPerson.birthTime),
        gender: cleanText(customerPerson.gender),
      },
      partner:
        partner && partnerSaju
          ? {
              birthDate: partnerSaju.solarDate,
              birthTime: personOptions(partner as PersonData).timeUnknown
                ? "모름"
                : cleanText((partner as PersonData).birthTime),
              gender: cleanText((partner as PersonData).gender),
            }
          : undefined,
      fourPillars: customerSaju.fourPillars,
      fiveElements: customerSaju.fiveElements,
      partnerFourPillars: partnerSaju?.fourPillars,
      partnerFiveElements: partnerSaju?.fiveElements,
      sipsin: customerSaju.sipsin,
      partnerSipsin: partnerSaju?.sipsin,
      elementAnalysis: customerSaju.elementAnalysis,
      partnerElementAnalysis: partnerSaju?.elementAnalysis,
      dst: customerSaju.dst,
      partnerDst: partnerSaju?.dst,
      solarDate: customerSaju.solarDate,
      inputCalendar: customerSaju.inputCalendar,
      isLeapMonth: customerSaju.isLeapMonth,
      daYun,
      partnerDaYun,
      yearLuck,
      monthLuck,
    });

    const response = await getOpenAIClient().responses.create({
      model: getOpenAIModel(),
      input: prompt,
      max_output_tokens: REPORT_MAX_OUTPUT_TOKENS,
    });

    const result = response.output_text?.trim();

    if (!result) {
      return NextResponse.json(
        { error: "AI 분석 결과가 생성되지 않았습니다." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      result,
      product: {
        id: product.id,
        name: product.name,
        price: product.price,
      },
      // 이어지는 /api/admin-pdf 호출이 그대로 쓸 수 있도록 계산 결과를 함께 돌려줍니다.
      calc: {
        fourPillars: customerSaju.fourPillars,
        fiveElements: customerSaju.fiveElements,
        sipsin: customerSaju.sipsin,
        elementAnalysis: customerSaju.elementAnalysis,
        timeUnknown: customerSaju.timeUnknown,
        dst: customerSaju.dst,
        daYun,
        yearLuck,
        monthLuck,
        partnerFourPillars: partnerSaju?.fourPillars ?? null,
        partnerFiveElements: partnerSaju?.fiveElements ?? null,
      },
    });
  } catch (error) {
    console.error("TEST ANALYSIS ERROR:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "AI 분석 중 알 수 없는 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}
