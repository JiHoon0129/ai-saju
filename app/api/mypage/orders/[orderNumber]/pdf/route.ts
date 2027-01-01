import { NextResponse } from "next/server";
import { getOrder } from "@/lib/orders";
import { isReportPublic } from "@/lib/order-lookup";
import { buildSajuPdf } from "@/lib/pdf";
import { calculateSaju } from "@/lib/saju-calc";
import { getDownloadStatus } from "@/lib/download-policy";
import { bannedResponse, loginRequiredResponse, resolveMemberFromRequest } from "@/lib/member-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ orderNumber: string }> };

function jsonResponse(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * 로그인 회원 본인 주문의 리포트 PDF 다운로드.
 * - 세션 회원의 userId 와 주문의 userId 가 일치해야 합니다.
 * - 다운로드 기한(기본 90일)이 지나면 HTTP 410 (DOWNLOAD_EXPIRED)을 반환합니다.
 */
export async function POST(request: Request, context: RouteContext) {
  try {
    const resolution = await resolveMemberFromRequest(request);
    if (resolution.status === "banned") return bannedResponse();
    if (resolution.status !== "ok") return loginRequiredResponse();

    const { orderNumber } = await context.params;
    const key = decodeURIComponent(orderNumber || "").trim().toUpperCase();
    const order = await getOrder(key);

    if (!order || order.userId !== resolution.member.id) {
      return jsonResponse({ error: "주문을 찾을 수 없습니다." }, 404);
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

    const customerSaju = calculateSaju(order.birthDate, order.birthTime, order.gender, {
      dstCorrection: order.dstCorrection !== false,
    });
    const partnerSaju =
      order.partner && order.partner.birthDate
        ? calculateSaju(order.partner.birthDate, order.partner.birthTime, order.partner.gender, {
            dstCorrection: order.partner.dstCorrection !== false,
          })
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
        "X-Download-Expires-At": download.expiresAt,
      },
    });
  } catch (error) {
    console.error("mypage pdf error", error);
    return jsonResponse({ error: "PDF 생성 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요." }, 500);
  }
}
