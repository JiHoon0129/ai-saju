import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 레거시 토스 결제 설정 경로입니다. 현재는 계좌이체 주문만 사용하므로 410 Gone으로 비활성화했습니다.
export async function GET() {
  return NextResponse.json(
    {
      error: "이 경로는 사용이 종료되었습니다.",
      code: "GONE",
    },
    { status: 410 }
  );
}
