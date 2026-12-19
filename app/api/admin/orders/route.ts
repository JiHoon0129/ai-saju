import { NextResponse } from "next/server";
import { guardAdminRequest } from "@/lib/admin-auth";
import { countByStatus, listOrders } from "@/lib/orders";
import { getStoreBackend } from "@/lib/store";
import { getUsageStats, summarizeUsage } from "@/lib/usage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const unauthorized = guardAdminRequest(request);
  if (unauthorized) return unauthorized;

  try {
    const [orders, usageStats] = await Promise.all([
      listOrders(),
      getUsageStats(),
    ]);

    return NextResponse.json({
      orders,
      summary: countByStatus(orders),
      usage: summarizeUsage(usageStats, orders),
      storage: getStoreBackend(),
    });
  } catch (error) {
    console.error("admin orders list error", error);

    return NextResponse.json(
      { error: "주문 목록을 불러오지 못했습니다." },
      { status: 500 }
    );
  }
}
