// 고객 안내 문자(복사용)와 이메일 본문 템플릿.
// 서버(메일 발송)와 관리자 화면(복사 버튼)이 함께 사용하므로 서버 전용 코드가 없습니다.

import { formatBankAccount, type BankInfo } from "./bank";

export const SITE_URL = "https://ai-saju-lovat.vercel.app";

export const ORDER_PROCESS_STEPS = [
  "입금 확인 (입금자명·주문번호 확인)",
  "사주 원국(연주·월주·일주·시주)을 기점으로 상세 PDF 리포트 제작 및 자동 오류 검증",
  "입력하신 이메일로 검증 완료된 PDF 발송",
];

export const ORDER_ETA_TEXT =
  "입금 확인 후 보통 10~30분 이내에 발송됩니다. (영업시간 외 접수는 다음 날 오전 발송)";

export function formatWon(amount: number) {
  return `${Number(amount || 0).toLocaleString("ko-KR")}원`;
}

export function escapeHtml(value: string) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export type OrderMessageInput = {
  customerName: string;
  orderNumber: string;
  productName: string;
  amount: number;
  email: string;
  depositorName: string;
  bank: BankInfo;
};

/** 관리자 화면에서 원클릭으로 복사하는 "사주 나오는 동안 안내 문자" 문구. */
export function buildOrderSmsGuide(input: OrderMessageInput) {
  const { customerName, orderNumber, productName, amount, email, depositorName, bank } =
    input;

  return [
    `[다온사주] ${customerName}님, 주문이 접수되었습니다.`,
    "",
    `■ 주문번호: ${orderNumber}`,
    `■ 상품: ${productName} (${formatWon(amount)})`,
    `■ 입금 계좌: ${bank.bankName} ${formatBankAccount(bank.accountNumber)} (예금주 ${bank.accountHolder})`,
    `■ 입금자명: ${depositorName}`,
    "",
    "사주 리포트가 나오는 동안 아래 순서로 진행됩니다.",
    ...ORDER_PROCESS_STEPS.map((step, index) => `${index + 1}. ${step}`),
    "",
    `발송 이메일: ${email || "이메일 미입력"}`,
    `※ ${ORDER_ETA_TEXT}`,
    "※ 입금 메모에 주문번호를 적어주시면 확인이 빠릅니다.",
    "문의는 이 문자에 회신해 주세요.",
  ].join("\n");
}

export type EmailContent = {
  subject: string;
  text: string;
  html: string;
};

function htmlLayout(title: string, body: string) {
  return `<div style="font-family:'Apple SD Gothic Neo','Malgun Gothic',Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.75;font-size:14px;">
  <div style="border-bottom:2px solid #c79b43;padding-bottom:10px;margin-bottom:18px;">
    <div style="font-size:12px;letter-spacing:0.18em;color:#b08a3c;font-weight:700;">DAON SAJU</div>
    <h1 style="margin:6px 0 0;font-size:21px;color:#111827;">${escapeHtml(title)}</h1>
  </div>
  ${body}
  <p style="margin-top:26px;padding-top:12px;border-top:1px solid #e5e7eb;color:#6b7280;font-size:12px;line-height:1.7;">
    본 메일은 다온사주 주문 안내용 자동 메일입니다. 문의는 본 메일에 회신해 주세요.<br/>
    사주 분석 결과는 전통 사주 해석을 참고한 AI 콘텐츠이며 미래를 확정적으로 예측하지 않습니다.<br/>
    <a href="${SITE_URL}" style="color:#8b6a22;">${SITE_URL}</a>
  </p>
</div>`;
}

/** 주문 접수 직후 고객에게 보내는 안내 메일. */
export function buildReceiptEmail(
  input: OrderMessageInput & { siteUrl?: string }
): EmailContent {
  const { customerName, orderNumber, productName, amount, email, depositorName, bank } =
    input;

  const subject = `[다온사주] 주문 접수 안내 (${orderNumber})`;

  const text = [
    `${customerName}님, 다온사주 주문이 접수되었습니다.`,
    "",
    "■ 주문 정보",
    `- 주문번호: ${orderNumber}`,
    `- 상품: ${productName}`,
    `- 금액: ${formatWon(amount)}`,
    `- 입금자명: ${depositorName}`,
    `- 발송 이메일: ${email}`,
    "",
    "■ 입금 계좌",
    `- 은행: ${bank.bankName}`,
    `- 계좌번호: ${formatBankAccount(bank.accountNumber)}`,
    `- 예금주: ${bank.accountHolder}`,
    "",
    "■ 진행 순서",
    ...ORDER_PROCESS_STEPS.map((step, index) => `${index + 1}. ${step}`),
    "",
    `※ ${ORDER_ETA_TEXT}`,
    "※ 입금 메모에 주문번호를 적어주시면 입금 확인이 빠릅니다.",
    "※ 상품 내용과 계좌이체 안내를 확인하셨으며, 입금 확인 후 리포트 제작이 시작됩니다.",
    "※ 사주 분석 결과는 참고용 콘텐츠이며 미래를 확정하지 않습니다.",
    "",
    "문의: 본 메일에 회신해 주세요.",
  ].join("\n");

  const html = htmlLayout(
    "주문이 접수되었습니다",
    `<p style="margin:0 0 14px;">${escapeHtml(customerName)}님, 다온사주 주문이 접수되었습니다.</p>
<table style="width:100%;border-collapse:collapse;margin:0 0 16px;font-size:14px;">
  <tr><td style="padding:7px 10px;background:#faf8f2;color:#6b7280;width:120px;">주문번호</td><td style="padding:7px 10px;background:#faf8f2;font-weight:700;">${escapeHtml(orderNumber)}</td></tr>
  <tr><td style="padding:7px 10px;color:#6b7280;">상품</td><td style="padding:7px 10px;font-weight:600;">${escapeHtml(productName)}</td></tr>
  <tr><td style="padding:7px 10px;background:#faf8f2;color:#6b7280;">금액</td><td style="padding:7px 10px;background:#faf8f2;font-weight:700;color:#8b6a22;">${escapeHtml(formatWon(amount))}</td></tr>
  <tr><td style="padding:7px 10px;color:#6b7280;">입금자명</td><td style="padding:7px 10px;">${escapeHtml(depositorName)}</td></tr>
  <tr><td style="padding:7px 10px;background:#faf8f2;color:#6b7280;">발송 이메일</td><td style="padding:7px 10px;background:#faf8f2;">${escapeHtml(email)}</td></tr>
</table>
<div style="border:1px solid #e7d4a3;background:#fdf9ef;border-radius:12px;padding:14px 16px;margin:0 0 16px;">
  <div style="font-weight:700;color:#8b6a22;margin-bottom:6px;">입금 계좌</div>
  <div>${escapeHtml(bank.bankName)} <b>${escapeHtml(formatBankAccount(bank.accountNumber))}</b> (예금주 ${escapeHtml(bank.accountHolder)})</div>
  <div style="margin-top:6px;">입금 금액 <b>${escapeHtml(formatWon(amount))}</b></div>
</div>
<div style="font-weight:700;margin-bottom:6px;">진행 순서</div>
<ol style="margin:0 0 14px;padding-left:20px;">
  ${ORDER_PROCESS_STEPS.map((step) => `<li style="margin-bottom:4px;">${escapeHtml(step)}</li>`).join("")}
</ol>
<p style="margin:0 0 14px;color:#4b5563;">${escapeHtml(ORDER_ETA_TEXT)}<br/>입금 메모에 주문번호를 적어주시면 입금 확인이 빠릅니다.</p>`
  );

  return { subject, text, html };
}

/** 오류 검증을 통과한 PDF 리포트를 고객에게 보내는 메일. */
export function buildReportEmail(input: {
  customerName: string;
  orderNumber: string;
  productName: string;
  email: string;
  pageCount: number;
  charCount?: number;
}): EmailContent {
  const { customerName, orderNumber, productName, email, pageCount, charCount } =
    input;

  const subject = `[다온사주] ${productName} 리포트가 도착했습니다 (${orderNumber})`;

  const text = [
    `${customerName}님, 주문하신 ${productName} 리포트가 완성되어 PDF로 보내드립니다.`,
    "",
    "■ 주문 정보",
    `- 주문번호: ${orderNumber}`,
    `- 상품: ${productName}`,
    `- 발송 이메일: ${email}`,
    `- PDF 분량: ${pageCount}페이지${charCount ? ` · 본문 ${charCount.toLocaleString("ko-KR")}자` : ""}`,
    "- 자동 검증: 통과 (원국 섹션·필수 섹션·깨진 문자·PDF 무결성 확인)",
    "",
    "첨부된 PDF 파일을 확인해 주세요.",
    "PDF가 열리지 않으면 이 메일에 회신해 주세요.",
    "",
    "※ 본 리포트는 전통 사주 해석을 참고한 AI 콘텐츠이며 미래를 확정적으로 예측하지 않습니다.",
  ].join("\n");

  const html = htmlLayout(
    "사주 리포트가 도착했습니다",
    `<p style="margin:0 0 14px;">${escapeHtml(customerName)}님, 주문하신 <b>${escapeHtml(productName)}</b> 리포트가 완성되어 PDF로 보내드립니다.</p>
<table style="width:100%;border-collapse:collapse;margin:0 0 16px;font-size:14px;">
  <tr><td style="padding:7px 10px;background:#faf8f2;color:#6b7280;width:120px;">주문번호</td><td style="padding:7px 10px;background:#faf8f2;font-weight:700;">${escapeHtml(orderNumber)}</td></tr>
  <tr><td style="padding:7px 10px;color:#6b7280;">상품</td><td style="padding:7px 10px;font-weight:600;">${escapeHtml(productName)}</td></tr>
  <tr><td style="padding:7px 10px;background:#faf8f2;color:#6b7280;">PDF 분량</td><td style="padding:7px 10px;background:#faf8f2;">${pageCount}페이지${charCount ? ` · 본문 ${charCount.toLocaleString("ko-KR")}자` : ""}</td></tr>
  <tr><td style="padding:7px 10px;color:#6b7280;">자동 검증</td><td style="padding:7px 10px;color:#047857;font-weight:700;">통과</td></tr>
</table>
<p style="margin:0 0 14px;">첨부된 PDF 파일을 확인해 주세요. PDF가 열리지 않으면 이 메일에 회신해 주세요.</p>`
  );

  return { subject, text, html };
}
