import "server-only";

import { listJson, readJson, writeJson } from "@/lib/store";
import type { Order, OrderStatus } from "@/lib/order-types";
import { DOWNLOAD_WINDOW_DAYS, DAY_MS } from "@/lib/download-policy";

export type {
  Order,
  OrderPartner,
  OrderStatus,
  OrderSummary,
} from "@/lib/order-types";
export {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  countByStatus,
  formatOrderDate,
  isOrderStatus,
} from "@/lib/order-types";

const ORDER_PREFIX = "orders";

function orderKey(orderNumber: string) {
  return `${ORDER_PREFIX}/${orderNumber}`;
}

/**
 * DSA-20261216-ABC123 형태의 주문번호를 만듭니다. (한국 시간 기준 날짜)
 */
export function createOrderNumber(now = new Date()) {
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const stamp = [
    kst.getUTCFullYear(),
    String(kst.getUTCMonth() + 1).padStart(2, "0"),
    String(kst.getUTCDate()).padStart(2, "0"),
  ].join("");

  const random = Math.random().toString(36).slice(2, 8).toUpperCase();

  return `DSA-${stamp}-${random}`;
}

export type NewOrderInput = Omit<
  Order,
  "status" | "createdAt" | "updatedAt" | "analysis" | "analysisGeneratedAt"
>;

export async function createOrder(input: NewOrderInput): Promise<Order | null> {
  const now = new Date().toISOString();

  const order: Order = {
    ...input,
    status: "awaiting_deposit",
    createdAt: now,
    updatedAt: now,
  };

  const ok = await writeJson(orderKey(order.orderNumber), order);

  return ok ? order : null;
}

export async function getOrder(orderNumber: string): Promise<Order | null> {
  if (!orderNumber) return null;
  return readJson<Order>(orderKey(orderNumber));
}

export async function listOrders(): Promise<Order[]> {
  const items = await listJson<Order>(ORDER_PREFIX);

  return items
    .map((item) => item.value)
    .filter((order): order is Order => Boolean(order?.orderNumber))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function updateOrderStatus(
  orderNumber: string,
  status: OrderStatus
): Promise<Order | null> {
  const order = await getOrder(orderNumber);
  if (!order) return null;

  const now = new Date().toISOString();

  const next: Order = {
    ...order,
    status,
    updatedAt: now,
    depositConfirmedAt:
      status === "deposit_confirmed" && !order.depositConfirmedAt
        ? now
        : order.depositConfirmedAt,
    deliveredAt:
      status === "delivered" && !order.deliveredAt ? now : order.deliveredAt,
    reportReadyAt:
      status === "delivered" && !order.reportReadyAt ? now : order.reportReadyAt,
    downloadExpiresAt:
      order.downloadExpiresAt ??
      (status === "delivered"
        ? new Date(Date.now() + DOWNLOAD_WINDOW_DAYS * DAY_MS).toISOString()
        : undefined),
  };

  const ok = await writeJson(orderKey(orderNumber), next);

  return ok ? next : null;
}

export async function updateOrder(
  orderNumber: string,
  patch: Partial<Order>
): Promise<Order | null> {
  const order = await getOrder(orderNumber);
  if (!order) return null;

  const next: Order = {
    ...order,
    ...patch,
    orderNumber: order.orderNumber,
    updatedAt: new Date().toISOString(),
  };

  const ok = await writeJson(orderKey(orderNumber), next);

  return ok ? next : null;
}
