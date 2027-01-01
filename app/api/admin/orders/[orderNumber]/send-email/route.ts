import { NextResponse } from "next/server";
import { guardAdminRequest } from "@/lib/admin-auth";
import { getBankInfo } from "@/lib/bank";
import { buildReceiptEmail } from "@/lib/email-templates";
import { isValidEmail } from "@/lib/mailer";
import {
  buildReportEmailContent,
  sendOrderReceiptEmail,
  sendOrderReportEmail,
} from "@/lib/order-email";
import { getOrder, updateOrder } from "@/lib/orders";
import { buildSajuPdf } from "@/lib/pdf";
import { validateSajuReport } from "@/lib/report-validation";
import { calculateSaju, isUnknownTime } from "@/lib/saju-calc";
import { getSiteConfig } from "@/lib/site-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

type RouteContext = { params: Promise<{ orderNumber: string }> };

/**
 * 주문 1건에 대해 고객 이메일로 메일을 보냅니다.
 *
 * body.kind:
 * - "report"(기본): 저장된 분석문으로 PDF를 다시 만들고 오류 검증을 통과한 경우에만 PDF를 첨부해 발송합니다.
 * - "receipt": 주문 접수 안내 메일을 다시 보냅니다.
 *
 * 이메일 발송 설정(SMTP_* 또는 RESEND_API_KEY)이 없으면 예외 없이
 * 200 OK + status: "smtp_not_configured"와 복사용 메일 초안(mail)을 돌려줍니다.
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

  const body = await request
    .json()
    .catch(() => ({} as Record<string, unknown>));
  const kind = body?.kind === "receipt" ? "receipt" : "report";

  if (!order.email || !isValidEmail(order.email)) {
    return NextResponse.json(
      { error: "주문에 유효한 이메일 주소가 없습니다. 주문 정보를 확인해 주세요." },
      { status: 400 }
    );
  }

  try {
    if (kind === "receipt") {
      const config = await getSiteConfig();
      const bank = config.bank.accountNumber ? config.bank : getBankInfo();
      const draft = buildReceiptEmail({
        customerName: order.customerName,
        orderNumber: order.orderNumber,
        productName: order.productName,
        amount: order.amount,
        email: order.email,
        depositorName: order.depositorName,
        bank,
      });

      const mailResult = await sendOrderReceiptEmail(order, bank);
      const mail = {
        to: order.email,
        subject: draft.subject,
        text: draft.text,
      };

      if (mailResult.status === "sent") {
        const updated = await updateOrder(order.orderNumber, {
          receiptEmailSentAt: new Date().toISOString(),
        });
        return NextResponse.json({
          ok: true,
          status: "sent",
          kind,
          messageId: mailResult.messageId,
          provider: mailResult.provider,
          mail,
          order: updated,
        });
      }

      if (mailResult.status === "smtp_not_configured") {
        return NextResponse.json({
          ok: false,
          status: "smtp_not_configured",
          kind,
          mail,
          message:
            "이메일 발송 설정(SMTP_* 또는 RESEND_API_KEY)이 없어 실제 발송은 되지 않았습니다. 아래 메일 초안을 복사해 직접 발송해 주세요.",
        });
      }

      return NextResponse.json(
        {
          ok: false,
          status: "failed",
          kind,
          mail,
          error: mailResult.error || "메일 발송에 실패했습니다.",
        },
        { status: 502 }
      );
    }

    // kind === "report"
    const result = order.analysis?.trim() || "";

    if (!result) {
      return NextResponse.json(
        {
          ok: false,
          status: "not_generated",
          error:
            "아직 생성된 리포트가 없습니다. 먼저 'PDF 생성·오류 검증'을 실행해 주세요.",
        },
        { status: 409 }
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
      result,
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
      partnerFourPillars: partnerSaju?.fourPillars ?? null,
    });

    const charCount = result.replace(/\s/g, "").length;

    if (!validation.ok) {
      const updated = await updateOrder(order.orderNumber, {
        validation,
        reportPageCount: validation.pageCount,
      });

      return NextResponse.json(
        {
          ok: false,
          status: "validation_failed",
          kind,
          validation,
          order: updated,
          error:
            "리포트 오류 검증을 통과하지 못해 이메일 발송을 막았습니다. 문제를 확인하고 리포트를 재생성해 주세요.",
        },
        { status: 422 }
      );
    }

    const content = buildReportEmailContent(order, validation, charCount);
    const mail = {
      to: order.email,
      subject: content.subject,
      text: content.text,
      fileName: `AI사주_${order.orderNumber}.pdf`,
    };

    const mailResult = await sendOrderReportEmail(
      order,
      pdf,
      validation,
      charCount
    );

    if (mailResult.status === "sent") {
      const sentAt = new Date().toISOString();
      const updated = await updateOrder(order.orderNumber, {
        validation,
        reportPageCount: validation.pageCount,
        emailSentAt: sentAt,
        emailMessageId: mailResult.messageId,
      });

      return NextResponse.json({
        ok: true,
        status: "sent",
        kind,
        messageId: mailResult.messageId,
        provider: mailResult.provider,
        sentAt,
        validation,
        mail,
        order: updated,
      });
    }

    const updated = await updateOrder(order.orderNumber, {
      validation,
      reportPageCount: validation.pageCount,
    });

    if (mailResult.status === "smtp_not_configured") {
      return NextResponse.json({
        ok: false,
        status: "smtp_not_configured",
        kind,
        validation,
        mail,
        order: updated,
        message:
          "이메일 발송 설정(SMTP_* 또는 RESEND_API_KEY)이 없어 실제 발송은 되지 않았습니다. 수신자·제목·본문을 복사하고 PDF를 다운로드해 직접 발송해 주세요.",
      });
    }

    return NextResponse.json(
      {
        ok: false,
        status: "failed",
        kind,
        validation,
        mail,
        order: updated,
        error: mailResult.error || "메일 발송에 실패했습니다.",
      },
      { status: 502 }
    );
  } catch (error) {
    console.error("admin send-email error", error);

    return NextResponse.json(
      {
        ok: false,
        status: "failed",
        error:
          error instanceof Error
            ? `이메일 발송 처리 중 오류가 발생했습니다: ${error.message}`
            : "이메일 발송 처리 중 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}
