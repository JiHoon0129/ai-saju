import { NextResponse } from "next/server";
import { getPublicRecentOrders } from "@/lib/public-orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * 실제 입금 확인된 유료 주문 최근 10건을 마스킹해서 반환합니다.
 * 연락처·이메일·생년월일·주소·주문번호·입금자 전체 이름은 절대 내보내지 않습니다.
 */
export async function GET() {
  try {
    const payload = await getPublicRecentOrders();

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, s-maxage=60",
      },
    });
  } catch (error) {
    console.error("public recent orders error", error);

    return NextResponse.json(
      { error: "최근 신청 현황을 불러오지 못했습니다." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
