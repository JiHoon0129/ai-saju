import { NextResponse } from "next/server";
import { getOrder } from "@/lib/orders";
import {
  buildOrderLookupResult,
  contactMatchesOrder,
  isValidLookupContact,
  isValidOrderNumber,
  normalizeOrderNumber,
  text,
} from "@/lib/order-lookup";
import { getClientIp, rateLimit, tooManyRequestsResponse } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LOOKUP_WINDOW_MS = 10 * 60 * 1000;
const LOOKUP_IP_LIMIT = 12;
const LOOKUP_ORDER_LIMIT = 10;

const NOT_FOUND_MESSAGE =
  "주문을 찾을 수 없습니다. 주문번호와 주문 시 입력한 연락처(휴대폰 또는 이메일)를 확인해 주세요.";

function jsonResponse(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

/**
 * 고객용 주문 조회.
 *
 * body: { orderNumber, contact }
 * - contact는 주문 시 입력한 휴대폰 번호(숫자만 비교) 또는 이메일(대소문자 무시)입니다.
 * - 주문번호와 연락처가 모두 일치해야만 조회할 수 있으며,
 *   주문이 없을 때와 연락처가 다를 때 모두 같은 404 응답을 돌려줍니다.
 * - 분석 본문·PDF 다운로드는 제작 완료 + 오류 검증 통과(또는 발송 완료)일 때만 공개합니다.
 */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const ipLimit = rateLimit(
    `order-lookup:ip:${ip}`,
    LOOKUP_IP_LIMIT,
    LOOKUP_WINDOW_MS
  );

  if (!ipLimit.allowed) {
    return tooManyRequestsResponse(
      ipLimit.retryAfterSeconds,
      "주문 조회 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요."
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
      `order-lookup:order:${orderNumber}`,
      LOOKUP_ORDER_LIMIT,
      LOOKUP_WINDOW_MS
    );

    if (!orderLimit.allowed) {
      return tooManyRequestsResponse(
        orderLimit.retryAfterSeconds,
        "해당 주문번호로의 조회 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요."
      );
    }

    const order = await getOrder(orderNumber);

    // 주문이 없을 때와 연락처가 맞지 않을 때를 같은 응답으로 처리해
    // 주문번호 존재 여부를 추측할 수 없게 합니다.
    if (!order || !contactMatchesOrder(order, contact)) {
      return jsonResponse({ error: NOT_FOUND_MESSAGE }, 404);
    }

    return jsonResponse({
      ok: true,
      ...buildOrderLookupResult(order),
    });
  } catch (error) {
    console.error("order lookup error", error);

    return jsonResponse(
      { error: "주문 조회 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요." },
      500
    );
  }
}
