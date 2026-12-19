import { NextResponse } from "next/server";
import { guardAdminRequest } from "@/lib/admin-auth";
import { listOrders } from "@/lib/orders";
import { getUsageStats, summarizeUsage } from "@/lib/usage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const unauthorized = guardAdminRequest(request);
  if (unauthorized) return unauthorized;

  try {
    const [stats, orders] = await Promise.all([getUsageStats(), listOrders()]);

    return NextResponse.json(summarizeUsage(stats, orders));
  } catch (error) {
    console.error("admin usage error", error);

    return NextResponse.json(
      { error: "이용 통계를 불러오지 못했습니다." },
      { status: 500 }
    );
  }
}
