import { NextResponse } from "next/server";
import { guardAdminRequest } from "@/lib/admin-auth";
import { getOrder, isOrderStatus, updateOrder, updateOrderStatus } from "@/lib/orders";
import { deleteJson } from "@/lib/store";
import { appendAudit } from "@/lib/audit";
import {
  DAY_MS,
  DOWNLOAD_WINDOW_DAYS,
  formatKstDate,
  resolveDownloadExpiresAt,
} from "@/lib/download-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ orderNumber: string }> };

export async function GET(request: Request, context: RouteContext) {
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

  return NextResponse.json({ order });
}

export async function PATCH(request: Request, context: RouteContext) {
  const unauthorized = guardAdminRequest(request);
  if (unauthorized) return unauthorized;

  try {
    const body = await request.json();
    const { orderNumber } = await context.params;
    const decodedOrderNumber = decodeURIComponent(orderNumber);

    // PDF 다운로드 기한 연장 (+90일 등)
    if (body?.action === "extend-download" || Number(body?.extendDownloadDays) > 0) {
      const requested = Number(body?.extendDownloadDays) || DOWNLOAD_WINDOW_DAYS;
      const days = Math.min(365, Math.max(1, Math.floor(requested)));
      const existing = await getOrder(decodedOrderNumber);
      if (!existing) {
        return NextResponse.json({ error: "주문을 찾을 수 없습니다." }, { status: 404 });
      }

      const currentExpiry = new Date(resolveDownloadExpiresAt(existing)).getTime();
      const base = Math.max(Date.now(), Number.isFinite(currentExpiry) ? currentExpiry : Date.now());
      const nextExpiry = new Date(base + days * DAY_MS).toISOString();

      const updated = await updateOrder(decodedOrderNumber, {
        downloadExpiresAt: nextExpiry,
        reportReadyAt: existing.reportReadyAt || existing.analysisGeneratedAt || existing.reportReadyAt,
      });

      if (!updated) {
        return NextResponse.json({ error: "다운로드 기한 연장에 실패했습니다." }, { status: 500 });
      }

      await appendAudit({
        action: "order.extend_download",
        target: updated.orderNumber,
        targetType: "order",
        reason: `다운로드 기한 +${days}일 연장 → ${formatKstDate(nextExpiry)}`,
      });

      return NextResponse.json({ ok: true, order: updated });
    }

    const status = body?.status;

    if (!isOrderStatus(status)) {
      return NextResponse.json(
        { error: "변경할 상태 값이 올바르지 않습니다." },
        { status: 400 }
      );
    }

    const previous = await getOrder(decodedOrderNumber);
    const order = await updateOrderStatus(decodedOrderNumber, status);

    if (!order) {
      return NextResponse.json(
        { error: "주문 상태를 변경하지 못했습니다." },
        { status: 404 }
      );
    }

    await appendAudit({
      action: "order.status",
      target: order.orderNumber,
      targetType: "order",
      reason: `${previous?.status || "-"} → ${status}`,
    });

    return NextResponse.json({ ok: true, order });
  } catch (error) {
    console.error("admin order status error", error);

    return NextResponse.json(
      { error: "주문 상태 변경 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const unauthorized = guardAdminRequest(request);
  if (unauthorized) return unauthorized;

  const { orderNumber } = await context.params;
  const key = decodeURIComponent(orderNumber);

  const order = await getOrder(key);

  if (!order) {
    return NextResponse.json(
      { error: "주문을 찾을 수 없습니다." },
      { status: 404 }
    );
  }

  const ok = await deleteJson(`orders/${key}`);

  if (!ok) {
    return NextResponse.json(
      { error: "주문을 삭제하지 못했습니다." },
      { status: 500 }
    );
  }

  await appendAudit({
    action: "order.delete",
    target: key,
    targetType: "order",
    reason: "관리자 주문 삭제",
  });

  return NextResponse.json({ ok: true });
}
