import { NextResponse } from "next/server";
import { getOrder } from "@/lib/orders";
import {
  contactMatchesOrder,
  isReportPublic,
  isValidLookupContact,
  isValidOrderNumber,
  normalizeOrderNumber,
  text,
} from "@/lib/order-lookup";
import { buildSajuPdf } from "@/lib/pdf";
import { getClientIp, rateLimit, tooManyRequestsResponse } from "@/lib/rate-limit";
import { calculateSaju } from "@/lib/saju-calc";
import { getDownloadStatus } from "@/lib/download-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PDF_WINDOW_MS = 10 * 60 * 1000;
const PDF_IP_LIMIT = 20;
const PDF_ORDER_LIMIT = 12;

const NOT_FOUND_MESSAGE =
  "주문을 찾을 수 없습니다. 주문번호와 주문 시 입력한 연락처(휴대폰 또는 이메일)를 확인해 주세요.";

function jsonResponse(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

/**
 * 고객용 리포트 PDF 다시 다운로드.
 *
 * body: { orderNumber, contact }
 * - 주문번호 + 연락처가 일치하고, 제작이 끝나 오류 검증을 통과한 분석문이 있을 때만
 *   주문의 원국 정보를 기점으로 PDF를 만들어 attachment로 돌려줍니다.
 */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const ipLimit = rateLimit(`order-lookup-pdf:ip:${ip}`, PDF_IP_LIMIT, PDF_WINDOW_MS);

  if (!ipLimit.allowed) {
    return tooManyRequestsResponse(
      ipLimit.retryAfterSeconds,
      "PDF 다운로드 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요."
    );
  }

  try {
    const body = await request.json().catch(() => null);

    const orderNumber = normalizeOrderNumber(body?.orderNumber);
    const contact = text(body?.contact);

    if (!orderNumber) {
      return jsonResponse({ error: "주문번호를 입력해주세요." }, 400);
    }

    if (!isValidOrderNumber(orderNumber)) {
      return jsonResponse(
        { error: "주문번호 형식을 확인해주세요. (예: DSA-20261219-ABC123)" },
        400
      );
    }

    if (!contact) {
      return jsonResponse(
        { error: "주문 시 입력한 연락처(휴대폰 번호 또는 이메일)를 입력해주세요." },
        400
      );
    }

    if (!isValidLookupContact(contact)) {
      return jsonResponse(
        { error: "연락처를 확인해주세요. 휴대폰 번호(9~11자리) 또는 이메일을 입력해 주세요." },
        400
      );
    }

    const orderLimit = rateLimit(
      `order-lookup-pdf:order:${orderNumber}`,
      PDF_ORDER_LIMIT,
      PDF_WINDOW_MS
    );

    if (!orderLimit.allowed) {
      return tooManyRequestsResponse(
        orderLimit.retryAfterSeconds,
        "해당 주문번호로의 다운로드 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요."
      );
    }

    const order = await getOrder(orderNumber);

    if (!order || !contactMatchesOrder(order, contact)) {
      return jsonResponse({ error: NOT_FOUND_MESSAGE }, 404);
    }

    const analysis = order.analysis?.trim() || "";

    if (!analysis) {
      return jsonResponse(
        {
          error:
            "아직 리포트가 완성되지 않았습니다. 입금 확인 후 제작·오류 검증이 끝나면 다운로드할 수 있습니다.",
        },
        409
      );
    }

    if (!isReportPublic(order)) {
      return jsonResponse(
        {
          error:
            "리포트가 오류 검증을 통과하지 못해 아직 다운로드할 수 없습니다. 재제작이 끝난 뒤 다시 시도해 주세요.",
        },
        409
      );
    }

    const download = getDownloadStatus(order);

    if (download.expired) {
      return jsonResponse(
        {
          error: "다운로드 기한이 만료되었습니다. 고객 문의로 재발급을 요청해 주세요.",
          code: "DOWNLOAD_EXPIRED",
          downloadExpiresAt: download.expiresAt,
        },
        410
      );
    }

    const customerSaju = calculateSaju(
      order.birthDate,
      order.birthTime,
      order.gender,
      { dstCorrection: order.dstCorrection !== false }
    );
    const partnerSaju =
      order.partner && order.partner.birthDate
        ? calculateSaju(
            order.partner.birthDate,
            order.partner.birthTime,
            order.partner.gender,
            { dstCorrection: order.partner.dstCorrection !== false }
          )
        : null;

    const pdf = await buildSajuPdf({
      result: analysis,
      productId: order.productId,
      productName: order.productName,
      birthDate: order.birthDate,
      birthTime: order.birthTime,
      gender: order.gender,
      dstCorrection: order.dstCorrection !== false,
      customerName: order.customerName,
      orderNumber: order.orderNumber,
      generatedAt: new Date().toISOString(),
      fourPillars: customerSaju?.fourPillars ?? null,
      fiveElements: customerSaju?.fiveElements ?? null,
      sipsin: customerSaju?.sipsin ?? null,
      elementAnalysis: customerSaju?.elementAnalysis ?? null,
      dstNote: customerSaju?.dst.applied ? customerSaju.dst.note : undefined,
      partnerName: order.partner?.name ?? "",
      partnerFourPillars: partnerSaju?.fourPillars ?? null,
      partnerFiveElements: partnerSaju?.fiveElements ?? null,
    });

    const asciiFileName = `AI_saju_${order.orderNumber}.pdf`;
    const utf8FileName = `AI사주_${order.orderNumber}.pdf`;

    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${asciiFileName}"; filename*=UTF-8''${encodeURIComponent(utf8FileName)}`,
        "Cache-Control": "no-store",
        "X-Order-Number": order.orderNumber,
        "X-Validation-Ok": String(order.validation?.ok === true),
      },
    });
  } catch (error) {
    console.error("order lookup pdf error", error);

    return jsonResponse(
      { error: "PDF 생성 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요." },
      500
    );
  }
}
