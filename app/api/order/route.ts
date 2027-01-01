import { NextResponse } from "next/server";
import { getBankInfo } from "@/lib/bank";
import { getClientIp, rateLimit, tooManyRequestsResponse } from "@/lib/rate-limit";
import { createOrder, createOrderNumber, updateOrder } from "@/lib/orders";
import { sendOrderReceiptEmail } from "@/lib/order-email";
import { findProduct, getSiteConfig } from "@/lib/site-config";
import { bannedResponse, resolveMemberFromRequest } from "@/lib/member-guard";
import {
  calculateSaju,
  getSajuInputError,
  isUnknownTime,
  resolveBirthDate,
} from "@/lib/saju-calc";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PersonPayload = {
  name?: unknown;
  birthDate?: unknown;
  birthTime?: unknown;
  gender?: unknown;
  contact?: unknown;
  email?: unknown;
  calendarType?: unknown;
  isLeapMonth?: unknown;
  timeUnknown?: unknown;
  dstCorrection?: unknown;
};

type NormalizedPerson = {
  name: string;
  birthDate: string;
  birthTime: string;
  gender: string;
  dstCorrection: boolean;
};

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function isValidTime(value: string) {
  // "14:30" 또는 "14:30~16:00" 형태를 허용합니다.
  const start = value.split("~")[0]?.trim() || "";
  if (!/^\d{2}:\d{2}$/.test(start)) return false;

  const [hour, minute] = start.split(":").map(Number);

  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;
}

function isValidContact(value: string) {
  const digits = value.replace(/[^0-9]/g, "");
  return digits.length >= 9 && digits.length <= 11;
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

/**
 * 주문자/상대방 정보를 검증하고 저장용 형태로 정리합니다.
 * - 음력(윤달 포함) 생년월일은 양력 날짜로 변환해 저장합니다. (리포트 계산은 양력 기준)
 * - "태어난 시간 모름"은 birthTime을 "모름"으로 저장하고, 시주 없이 리포트를 만듭니다.
 */
function normalizePerson(
  person: PersonPayload | null | undefined,
  label: string
): { error: string; value?: NormalizedPerson } {
  if (!person) return { error: `${label} 정보를 입력해주세요.` };

  const name = text(person.name);
  if (!name) return { error: `${label} 이름을 입력해주세요.` };
  if (name.length > 30) return { error: `${label} 이름이 너무 깁니다.` };

  const gender = text(person.gender);
  if (gender !== "남성" && gender !== "여성") {
    return { error: `${label} 성별을 선택해주세요.` };
  }

  const calendarType = text(person.calendarType) === "lunar" ? "lunar" : "solar";
  const isLeapMonth = calendarType === "lunar" && person.isLeapMonth === true;
  const rawBirthTime = text(person.birthTime);
  // 빈 시간은 timeUnknown을 명시한 경우에만 허용합니다. (기존처럼 시간 누락은 오류)
  const timeUnknown =
    person.timeUnknown === true ||
    (rawBirthTime !== "" && isUnknownTime(rawBirthTime));

  const resolved = resolveBirthDate(text(person.birthDate), {
    calendarType,
    isLeapMonth,
  });

  if (!resolved) {
    return {
      error:
        calendarType === "lunar"
          ? `${label} 음력 생년월일 또는 윤달 선택을 확인해주세요.`
          : `${label} 생년월일을 정확히 입력해주세요.`,
    };
  }

  if (!timeUnknown && !isValidTime(rawBirthTime)) {
    return { error: `${label} 태어난 시간을 선택해주세요.` };
  }

  const dstCorrection = person.dstCorrection !== false;
  if (!timeUnknown) {
    const inputError = getSajuInputError(
      resolved.solarDate,
      rawBirthTime,
      gender,
      { timeUnknown: false, dstCorrection }
    );
    if (inputError) {
      return { error: `${label}: ${inputError.message}` };
    }
    const check = calculateSaju(resolved.solarDate, rawBirthTime, gender, {
      timeUnknown: false,
      dstCorrection,
    });
    if (!check) {
      return { error: `${label} 생년월일 또는 태어난 시간을 확인해주세요.` };
    }
  }

  return {
    error: "",
    value: {
      name,
      birthDate: resolved.solarDate,
      birthTime: timeUnknown ? "모름" : rawBirthTime,
      gender,
      dstCorrection,
    },
  };
}

async function notifyOrder(order: Record<string, unknown>) {
  const webhookUrl = process.env.ORDER_WEBHOOK_URL?.trim();

  if (!webhookUrl) return;

  const summary = [
    "[계좌이체 주문 접수]",
    `주문번호: ${order.orderNumber}`,
    `상품: ${order.productName} / ${Number(order.amount).toLocaleString("ko-KR")}원`,
    `주문자: ${order.customerName} (입금자명: ${order.depositorName})`,
    `연락처: ${order.contact}${order.email ? ` / ${order.email}` : ""}`,
    `사주: ${order.birthDate} ${order.birthTime} ${order.gender}`,
  ].join("\n");

  try {
    await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: summary,
        content: summary,
        ...order,
      }),
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
  } catch (error) {
    // 알림 전송이 실패해도 주문 접수 자체는 유지합니다.
    console.error("order webhook error", error);
  }
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = rateLimit(`order:${ip}`, 6, 10 * 60 * 1000);

  if (!limit.allowed) {
    return tooManyRequestsResponse(
      limit.retryAfterSeconds,
      "주문 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요."
    );
  }

  try {
    // 유료 주문·결제는 회원 로그인 필수 (무료 사주 맛보기는 비회원 그대로 이용)
    const resolution = await resolveMemberFromRequest(request);

    if (resolution.status === "banned") {
      return bannedResponse();
    }

    if (resolution.status !== "ok") {
      return NextResponse.json(
        {
          error: "유료 사주 주문은 회원 로그인 후 이용할 수 있습니다.",
          code: "LOGIN_REQUIRED",
        },
        { status: 401 }
      );
    }

    const member = resolution.member;

    const body = await request.json().catch(() => null);

    const productId = text(body?.productId);

    // 상품 정보와 가격은 관리자 홈페이지 설정을 기준으로 서버에서 확정합니다.
    const config = await getSiteConfig();
    const product = findProduct(config, productId);

    if (!product || product.id === "free" || !product.visible) {
      return NextResponse.json(
        { error: "주문할 상품을 선택해주세요." },
        { status: 400 }
      );
    }

    const customer = (body?.customer ?? null) as PersonPayload | null;
    const customerResult = normalizePerson(customer, "주문자");

    if (!customerResult.value) {
      return NextResponse.json(
        { error: customerResult.error },
        { status: 400 }
      );
    }
    const normalizedCustomer = customerResult.value;

    const contact = text(customer?.contact);
    if (!isValidContact(contact)) {
      return NextResponse.json(
        { error: "연락처(휴대폰 번호)를 정확히 입력해주세요." },
        { status: 400 }
      );
    }

    // 유료 주문은 결과 PDF를 이메일로 보내드리므로 이메일을 필수로 받습니다.
    const email = text(customer?.email);
    if (!email) {
      return NextResponse.json(
        { error: "이메일을 입력해주세요. (리포트 PDF를 받으실 주소)" },
        { status: 400 }
      );
    }
    if (!isValidEmail(email)) {
      return NextResponse.json(
        { error: "이메일 형식을 확인해주세요." },
        { status: 400 }
      );
    }

    const depositorName = text(body?.depositorName);
    if (!depositorName) {
      return NextResponse.json(
        { error: "입금자명을 입력해주세요." },
        { status: 400 }
      );
    }

    let partner: NormalizedPerson | null = null;
    if (product.needsPartner) {
      const partnerPayload = (body?.partner ?? null) as PersonPayload | null;
      const partnerResult = normalizePerson(partnerPayload, "상대방");

      if (!partnerResult.value) {
        return NextResponse.json(
          { error: partnerResult.error },
          { status: 400 }
        );
      }
      partner = partnerResult.value;
    }

    const orderNumber = createOrderNumber();

    const saved = await createOrder({
      orderNumber,
      productId: product.id,
      productName: product.name,
      amount: product.price,
      customerName: normalizedCustomer.name,
      birthDate: normalizedCustomer.birthDate,
      birthTime: normalizedCustomer.birthTime,
      gender: normalizedCustomer.gender,
      dstCorrection: normalizedCustomer.dstCorrection,
      contact,
      email,
      depositorName,
      partner: partner
        ? {
            name: partner.name,
            birthDate: partner.birthDate,
            birthTime: partner.birthTime,
            gender: partner.gender,
            dstCorrection: partner.dstCorrection,
          }
        : null,
      note: text(body?.note).slice(0, 500),
      userId: member.id,
      userEmail: member.email,
    });

    if (!saved) {
      return NextResponse.json(
        {
          error:
            "주문 저장에 실패했습니다. 잠시 후 다시 시도해 주세요. (계속 실패하면 고객센터로 연락해 주세요.)",
        },
        { status: 500 }
      );
    }

    const bank = config.bank.accountNumber ? config.bank : getBankInfo();

    console.log(
      "[order] 접수",
      JSON.stringify({
        orderNumber,
        productId: product.id,
        amount: saved.amount,
      })
    );

    await notifyOrder({ ...saved } as unknown as Record<string, unknown>);

    // 주문 접수 안내 메일 helper: 발송 설정이 없거나 실패해도 주문 접수는 그대로 유지합니다.
    let receiptEmailStatus = "smtp_not_configured";
    try {
      const mailResult = await sendOrderReceiptEmail(saved, bank);
      receiptEmailStatus = mailResult.status;

      if (mailResult.status === "sent") {
        await updateOrder(saved.orderNumber, {
          receiptEmailSentAt: new Date().toISOString(),
        });
      } else if (mailResult.status === "failed") {
        console.error(
          "order receipt email failed",
          saved.orderNumber,
          mailResult.error
        );
      }
    } catch (error) {
      receiptEmailStatus = "failed";
      console.error("order receipt email error", error);
    }

    return NextResponse.json({
      success: true,
      orderNumber,
      amount: saved.amount,
      productName: saved.productName,
      createdAt: saved.createdAt,
      bank,
      depositorName,
      email,
      receiptEmailStatus,
      instructions: [
        `아래 계좌로 ${saved.amount.toLocaleString("ko-KR")}원을 입금해주세요.`,
        `입금자명은 "${depositorName}"으로 보내주세요.`,
        `통장 메모(또는 송금 메모)에 주문번호 ${orderNumber}를 적어주세요.`,
        "입금이 확인되면 사주 원국을 기점으로 상세 PDF 리포트를 제작·검증한 뒤 입력하신 이메일로 보내드립니다.",
      ],
    });
  } catch (error) {
    console.error("order error", error);

    return NextResponse.json(
      { error: "주문 접수 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요." },
      { status: 500 }
    );
  }
}
