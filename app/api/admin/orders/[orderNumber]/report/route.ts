import { NextResponse } from "next/server";
import { guardAdminRequest } from "@/lib/admin-auth";
import { buildPrompt } from "@/lib/analysis-prompt";
import { getOrder, updateOrder } from "@/lib/orders";
import { getOpenAIClient, getOpenAIModel, isOpenAIConfigured } from "@/lib/openai";
import { buildSajuPdf } from "@/lib/pdf";
import { calculateSaju } from "@/lib/saju-calc";
import { findProduct, getSiteConfig } from "@/lib/site-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

type RouteContext = { params: Promise<{ orderNumber: string }> };

/**
 * 접수된 주문 1건에 대해 원클릭으로 AI 리포트를 만들고 PDF로 돌려줍니다.
 * 만들어진 분석문은 주문에 저장되어, 다시 만들지 않고도 볼 수 있습니다.
 */
export async function POST(request: Request, context: RouteContext) {
  const unauthorized = guardAdminRequest(request);
  if (unauthorized) return unauthorized;

  if (!isOpenAIConfigured()) {
    return NextResponse.json(
      { error: "OPENAI_API_KEY가 설정되지 않았습니다." },
      { status: 500 }
    );
  }

  const { orderNumber } = await context.params;
  const order = await getOrder(decodeURIComponent(orderNumber));

  if (!order) {
    return NextResponse.json(
      { error: "주문을 찾을 수 없습니다." },
      { status: 404 }
    );
  }

  const body = await request.json().catch(() => ({} as Record<string, unknown>));
  const format = body?.format === "text" ? "text" : "pdf";
  const regenerate = body?.regenerate === true;

  try {
    let result = order.analysis?.trim() || "";

    if (!result || regenerate) {
      const customerSaju = calculateSaju(
        order.birthDate,
        order.birthTime,
        order.gender
      );

      if (!customerSaju) {
        return NextResponse.json(
          { error: "주문의 사주 정보로 원국을 계산하지 못했습니다." },
          { status: 400 }
        );
      }

      const partnerSaju =
        order.partner && order.partner.birthDate
          ? calculateSaju(
              order.partner.birthDate,
              order.partner.birthTime,
              order.partner.gender
            )
          : null;

      const config = await getSiteConfig();
      const product = findProduct(config, order.productId);
      const productName = order.productName || product?.name || "사주 분석";

      const prompt = buildPrompt({
        productName,
        productId: order.productId,
        customer: {
          birthDate: order.birthDate,
          birthTime: order.birthTime,
          gender: order.gender,
        },
        partner: order.partner ?? undefined,
        fourPillars: customerSaju.fourPillars,
        fiveElements: customerSaju.fiveElements,
        partnerFourPillars: partnerSaju?.fourPillars,
        partnerFiveElements: partnerSaju?.fiveElements,
      });

      const response = await getOpenAIClient().responses.create({
        model: getOpenAIModel(),
        input: prompt,
      });

      result = (response.output_text || "").trim();

      if (!result) {
        return NextResponse.json(
          { error: "AI 분석 결과가 생성되지 않았습니다." },
          { status: 500 }
        );
      }

      await updateOrder(order.orderNumber, {
        analysis: result,
        analysisGeneratedAt: new Date().toISOString(),
      });
    }

    if (format === "text") {
      return NextResponse.json({ ok: true, result });
    }

    const pdf = buildSajuPdf({
      result,
      productName: order.productName,
      birthDate: order.birthDate,
      birthTime: order.birthTime,
      gender: order.gender,
    });

    const fileName = `AI사주_${order.orderNumber}.pdf`;

    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(fileName)}"`,
        "Cache-Control": "no-store",
        "X-Order-Number": order.orderNumber,
      },
    });
  } catch (error) {
    console.error("order report error", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? `리포트 생성 중 오류가 발생했습니다: ${error.message}`
            : "리포트 생성 중 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}
