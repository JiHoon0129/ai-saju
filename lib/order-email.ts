import "server-only";

import type { BankInfo } from "./bank";
import {
  buildReceiptEmail,
  buildReportEmail,
  type EmailContent,
} from "./email-templates";
import { sendMail, type MailResult } from "./mailer";
import type { Order, ReportValidation } from "./order-types";

/** 주문 접수 직후 보내는 안내 메일 helper. 발송 실패·미설정이어도 주문 접수에는 영향을 주지 않습니다. */
export async function sendOrderReceiptEmail(
  order: Order,
  bank: BankInfo
): Promise<MailResult> {
  if (!order.email) {
    return {
      ok: false,
      status: "failed",
      error: "주문에 이메일 주소가 없습니다.",
    };
  }

  const content = buildReceiptEmail({
    customerName: order.customerName,
    orderNumber: order.orderNumber,
    productName: order.productName,
    amount: order.amount,
    email: order.email,
    depositorName: order.depositorName,
    bank,
  });

  return sendMail({
    to: order.email,
    subject: content.subject,
    text: content.text,
    html: content.html,
  });
}

export function buildReportEmailContent(
  order: Order,
  validation: ReportValidation,
  charCount?: number
): EmailContent {
  return buildReportEmail({
    customerName: order.customerName,
    orderNumber: order.orderNumber,
    productName: order.productName,
    email: order.email,
    pageCount: validation.pageCount,
    charCount,
  });
}

/** 검증을 통과한 PDF 리포트를 고객 이메일로 보냅니다. */
export async function sendOrderReportEmail(
  order: Order,
  pdf: Buffer,
  validation: ReportValidation,
  charCount?: number
): Promise<MailResult> {
  if (!order.email) {
    return {
      ok: false,
      status: "failed",
      error: "주문에 이메일 주소가 없습니다.",
    };
  }

  const content = buildReportEmailContent(order, validation, charCount);

  return sendMail({
    to: order.email,
    subject: content.subject,
    text: content.text,
    html: content.html,
    attachments: [
      {
        filename: `AI사주_${order.orderNumber}.pdf`,
        content: pdf,
        contentType: "application/pdf",
      },
    ],
  });
}
