import { NextResponse } from "next/server";
import { getAdminProduct } from "@/lib/admin-products";
import { guardAdminRequest } from "@/lib/admin-auth";
import { buildPrompt } from "@/lib/analysis-prompt";
import { getOpenAIClient, getOpenAIModel, isOpenAIConfigured } from "@/lib/openai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

type PersonData = {
  birthDate: string;
  birthTime: string;
  gender: string;
};

function cleanText(value: unknown) {
  if (typeof value !== "string") return "";
  return value.trim();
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

    const {
      productId,
      customer,
      partner,
      fourPillars,
      fiveElements,
      partnerFourPillars,
      partnerFiveElements,
    } = body;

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
      !cleanText(customer.birthTime) ||
      !cleanText(customer.gender)
    ) {
      return NextResponse.json(
        { error: "고객의 생년월일, 출생시간, 성별을 확인해주세요." },
        { status: 400 }
      );
    }

    if (!fourPillars || !fiveElements) {
      return NextResponse.json(
        { error: "고객 사주 계산 결과가 없습니다." },
        { status: 400 }
      );
    }

    if (productId === "compatibility") {
      if (!partner) {
        return NextResponse.json(
          { error: "궁합 분석에는 상대방 정보가 필요합니다." },
          { status: 400 }
        );
      }

      if (
        !cleanText(partner.birthDate) ||
        !cleanText(partner.birthTime) ||
        !cleanText(partner.gender)
      ) {
        return NextResponse.json(
          { error: "상대방의 생년월일, 출생시간, 성별을 확인해주세요." },
          { status: 400 }
        );
      }

      if (!partnerFourPillars || !partnerFiveElements) {
        return NextResponse.json(
          { error: "상대방 사주 계산 결과가 없습니다." },
          { status: 400 }
        );
      }
    }

    const prompt = buildPrompt({
      productName: product.name,
      productId,
      customer: customer as PersonData,
      partner: partner as PersonData | undefined,
      fourPillars,
      fiveElements,
      partnerFourPillars,
      partnerFiveElements,
    });

    const response = await getOpenAIClient().responses.create({
      model: getOpenAIModel(),
      input: prompt,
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
