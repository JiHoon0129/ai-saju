import { NextResponse } from "next/server";
import { guardAdminRequest } from "@/lib/admin-auth";
import { getOrder, isOrderStatus, updateOrderStatus } from "@/lib/orders";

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
    const status = body?.status;

    if (!isOrderStatus(status)) {
      return NextResponse.json(
        { error: "변경할 상태 값이 올바르지 않습니다." },
        { status: 400 }
      );
    }

    const { orderNumber } = await context.params;
    const order = await updateOrderStatus(
      decodeURIComponent(orderNumber),
      status
    );

    if (!order) {
      return NextResponse.json(
        { error: "주문 상태를 변경하지 못했습니다." },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, order });
  } catch (error) {
    console.error("admin order status error", error);

    return NextResponse.json(
      { error: "주문 상태 변경 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
