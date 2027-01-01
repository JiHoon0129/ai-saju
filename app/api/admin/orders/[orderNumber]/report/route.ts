import { NextResponse } from "next/server";
import { guardAdminRequest } from "@/lib/admin-auth";
import { buildPrompt } from "@/lib/analysis-prompt";
import { getOrder, updateOrder } from "@/lib/orders";
import { getOpenAIClient, getOpenAIModel, isOpenAIConfigured } from "@/lib/openai";
import { buildSajuPdf } from "@/lib/pdf";
import { REPORT_MAX_OUTPUT_TOKENS, getReportSpec } from "@/lib/report-spec";
import { validateSajuReport } from "@/lib/report-validation";
import {
  calculateDaYun,
  calculateSaju,
  getUpcomingMonthLuck,
  getUpcomingYearLuck,
  isUnknownTime,
} from "@/lib/saju-calc";
import { findProduct, getSiteConfig } from "@/lib/site-config";
import type { Order } from "@/lib/order-types";
import { DOWNLOAD_WINDOW_DAYS, DAY_MS } from "@/lib/download-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

type RouteContext = { params: Promise<{ orderNumber: string }> };

/**
 * 접수된 주문 1건에 대해 AI 리포트를 만들고 PDF로 돌려줍니다.
 *
 * body:
 * - format: "pdf"(기본) | "text" | "json"
 *   - "json"은 검증 결과·PDF(base64)·분석문·갱신된 주문을 함께 돌려줍니다.
 * - regenerate: true면 저장된 분석문을 버리고 새로 생성합니다.
 *
 * 생성된 텍스트와 PDF는 고객에게 보내기 전에 validateSajuReport로 자동 검증하고,
 * 결과(validation)를 주문 데이터에 저장합니다.
 */
export async function POST(request: Request, context: RouteContext) {
  const unauthorized = guardAdminRequest(request);
  if (unauthorized) return unauthorized;

  const { orderNumber } = await context.params;
  const order = await getOrder(decodeURIComponent(orderNumber));

  if (!order) {
    return NextResponse.json(
      { error: "주문을 찾을 수 없습니다." },
      { status: 404 }
    );
  }

  const body = await request.json().catch(() => ({} as Record<string, unknown>));
  const format =
    body?.format === "text" ? "text" : body?.format === "json" ? "json" : "pdf";
  const regenerate = body?.regenerate === true;

  try {
    const customerDstCorrection = order.dstCorrection !== false;
    const partnerDstCorrection = order.partner ? order.partner.dstCorrection !== false : true;
    const customerSaju = calculateSaju(
      order.birthDate,
      order.birthTime,
      order.gender,
      { dstCorrection: customerDstCorrection }
    );

    const partnerSaju =
      order.partner && order.partner.birthDate
        ? calculateSaju(
            order.partner.birthDate,
            order.partner.birthTime,
            order.partner.gender,
            { dstCorrection: partnerDstCorrection }
          )
        : null;

    let result = order.analysis?.trim() || "";
    let generatedNow = false;

    if (!result || regenerate) {
      if (!isOpenAIConfigured()) {
        return NextResponse.json(
          { error: "OPENAI_API_KEY가 설정되지 않았습니다." },
          { status: 500 }
        );
      }

      if (!customerSaju) {
        return NextResponse.json(
          { error: "주문의 사주 정보로 원국을 계산하지 못했습니다." },
          { status: 400 }
        );
      }

      const config = await getSiteConfig();
      const product = findProduct(config, order.productId);
      const productName = order.productName || product?.name || "사주 분석";

      const daYun = calculateDaYun(order.birthDate, order.birthTime, order.gender, {
        dstCorrection: customerDstCorrection,
      });
      const partnerDaYun =
        order.partner && order.partner.birthDate
          ? calculateDaYun(
              order.partner.birthDate,
              order.partner.birthTime,
              order.partner.gender,
              { dstCorrection: partnerDstCorrection }
            )
          : null;
      const yearLuck = getUpcomingYearLuck(4);
      const monthLuck = getUpcomingMonthLuck();

      const prompt = buildPrompt({
        productName,
        productId: order.productId,
        customer: {
          name: order.customerName,
          birthDate: order.birthDate,
          birthTime: order.birthTime,
          gender: order.gender,
        },
        partner: order.partner
          ? {
              name: order.partner.name,
              birthDate: order.partner.birthDate,
              birthTime: order.partner.birthTime,
              gender: order.partner.gender,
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

      result = (response.output_text || "").trim();

      if (!result) {
        return NextResponse.json(
          { error: "AI 분석 결과가 생성되지 않았습니다." },
          { status: 500 }
        );
      }

      const responseStatus = (response as { status?: string }).status;
      if (responseStatus && responseStatus !== "completed") {
        console.warn(
          "order report generation incomplete",
          order.orderNumber,
          responseStatus,
          JSON.stringify(
            (response as { incomplete_details?: unknown }).incomplete_details ??
              null
          )
        );
      }

      generatedNow = true;
    }

    const monthLuckForPdf = getUpcomingMonthLuck();
    const yearLuckForPdf = getUpcomingYearLuck(4);
    const pdf = await buildSajuPdf({
      result,
      productId: order.productId,
      productName: order.productName,
      birthDate: order.birthDate,
      birthTime: order.birthTime,
      gender: order.gender,
      dstCorrection: customerDstCorrection,
      customerName: order.customerName,
      orderNumber: order.orderNumber,
      generatedAt: new Date().toISOString(),
      fourPillars: customerSaju?.fourPillars ?? null,
      fiveElements: customerSaju?.fiveElements ?? null,
      sipsin: customerSaju?.sipsin ?? null,
      elementAnalysis: customerSaju?.elementAnalysis ?? null,
      daYun: calculateDaYun(order.birthDate, order.birthTime, order.gender, {
        dstCorrection: customerDstCorrection,
      }),
      yearLuck: yearLuckForPdf,
      monthLuck: monthLuckForPdf,
      dstNote: customerSaju?.dst.applied ? customerSaju.dst.note : undefined,
      partnerName: order.partner?.name ?? "",
      partnerFourPillars: partnerSaju?.fourPillars ?? null,
      partnerFiveElements: partnerSaju?.fiveElements ?? null,
    });

    const validation = validateSajuReport({
      text: result,
      pdf,
      productId: order.productId,
      partnerRequired: order.productId === "compatibility",
      timeUnknown: isUnknownTime(order.birthTime),
      partnerTimeUnknown: order.partner
        ? isUnknownTime(order.partner.birthTime)
        : false,
      fourPillars: customerSaju?.fourPillars ?? null,
      fiveElements: customerSaju?.fiveElements ?? null,
      timeUnknownPillars: customerSaju?.timeUnknown,
      partnerFourPillars: partnerSaju?.fourPillars ?? null,
      partnerTimeUnknownPillars: partnerSaju?.timeUnknown,
    });

    const now = new Date().toISOString();
    const patch: Partial<Order> = {
      validation,
      reportPageCount: validation.pageCount,
      reportReadyAt: order.reportReadyAt || (validation.ok ? now : undefined),
      downloadExpiresAt:
        order.downloadExpiresAt ||
        (validation.ok
          ? new Date(Date.now() + DOWNLOAD_WINDOW_DAYS * DAY_MS).toISOString()
          : undefined),
      ...(generatedNow
        ? { analysis: result, analysisGeneratedAt: now }
        : order.analysis
          ? {}
          : { analysis: result, analysisGeneratedAt: now }),
    };

    const updated = await updateOrder(order.orderNumber, patch);
    const orderForResponse: Order = updated ?? {
      ...order,
      ...patch,
    };

    if (format === "text") {
      return NextResponse.json({
        ok: validation.ok,
        result,
        validation,
      });
    }

    const fileName = `AI사주_${order.orderNumber}.pdf`;

    if (format === "json") {
      return NextResponse.json({
        ok: validation.ok,
        validation,
        result,
        charCount: result.replace(/\s/g, "").length,
        fileName,
        pdfBase64: pdf.toString("base64"),
        order: orderForResponse,
        spec: { label: getReportSpec(order.productId).label },
      });
    }

    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(fileName)}"`,
        "Cache-Control": "no-store",
        "X-Order-Number": order.orderNumber,
        "X-Validation-Ok": String(validation.ok),
        "X-Validation-Page-Count": String(validation.pageCount),
        "X-Validation-Byte-Length": String(validation.byteLength),
        "X-Validation-Checked-At": validation.checkedAt,
        "X-Validation-Issue-Count": String(validation.issues.length),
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
