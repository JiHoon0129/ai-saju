import "server-only";

import { maskNameFirst } from "@/lib/masking";
import { listOrders } from "@/lib/orders";
import type { Order } from "@/lib/order-types";
import { getUsageStats } from "@/lib/usage";

/**
 * 공개용 "최근 실제 신청 현황" 데이터.
 *
 * - 실제 저장된 주문 중 입금 확인(또는 발송 완료)된 주문만 사용합니다.
 * - 테스트·검수용 주문(이름/메모 등에 테스트 표시가 있거나 금액이 0원인 주문)은 제외합니다.
 * - 공개 응답에는 maskedName, productName, orderedAt 외의 개인정보를 절대 넣지 않습니다.
 */

export const PUBLIC_RECENT_ORDERS_LIMIT = 10;

export type PublicRecentOrder = {
  maskedName: string;
  productName: string;
  orderedAt: string;
};

export type PublicRecentOrdersPayload = {
  ok: true;
  orders: PublicRecentOrder[];
  totalPaid: number;
  freeUsage: number;
  generatedAt: string;
};

const TEST_PATTERN = /테스트|test|dummy|샘플|sample|example|검수|홍길동|김철수/i;

function isPaidStatus(order: Order) {
  return order.status === "deposit_confirmed" || order.status === "delivered";
}

export function isTestOrder(order: Order): boolean {
  if ((order as Order & { isTest?: unknown }).isTest === true) return true;

  const amount = Number(order.amount);
  if (!Number.isFinite(amount) || amount <= 0) return true;

  const haystack = [
    order.customerName,
    order.depositorName,
    order.note,
    order.orderNumber,
    order.productName,
  ]
    .filter((value): value is string => typeof value === "string")
    .join(" ");

  return TEST_PATTERN.test(haystack);
}

/** 한국 시간(Asia/Seoul) 기준 YYYY-MM-DD HH:mm */
export function formatKstDateTime(iso: string | undefined | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  const year = kst.getUTCFullYear();
  const month = String(kst.getUTCMonth() + 1).padStart(2, "0");
  const day = String(kst.getUTCDate()).padStart(2, "0");
  const hour = String(kst.getUTCHours()).padStart(2, "0");
  const minute = String(kst.getUTCMinutes()).padStart(2, "0");

  return `${year}-${month}-${day} ${hour}:${minute}`;
}

function cleanProductName(value: string) {
  return (value ?? "").trim().slice(0, 60);
}

export async function getPublicRecentOrders(): Promise<PublicRecentOrdersPayload> {
  const [allOrders, usage] = await Promise.all([
    listOrders().catch(() => [] as Order[]),
    getUsageStats().catch(() => null),
  ]);

  const paidOrders = allOrders
    .filter((order) => order && order.orderNumber && isPaidStatus(order))
    .filter((order) => !isTestOrder(order));

  const orders: PublicRecentOrder[] = paidOrders
    .slice()
    .sort((a, b) => {
      const aTime = new Date(a.depositConfirmedAt || a.createdAt).getTime();
      const bTime = new Date(b.depositConfirmedAt || b.createdAt).getTime();
      return bTime - aTime;
    })
    .slice(0, PUBLIC_RECENT_ORDERS_LIMIT)
    .map((order) => ({
      maskedName: maskNameFirst(order.customerName || order.depositorName || ""),
      productName: cleanProductName(order.productName) || "사주 리포트",
      orderedAt: formatKstDateTime(order.depositConfirmedAt || order.createdAt),
    }))
    .filter((order) => order.orderedAt);

  return {
    ok: true,
    orders,
    totalPaid: paidOrders.length,
    freeUsage: usage?.totalFree ?? 0,
    generatedAt: new Date().toISOString(),
  };
}
