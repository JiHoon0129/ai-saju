import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 레거시 토스 결제 승인 경로입니다. 현재는 계좌이체 주문만 사용하므로 410 Gone으로 비활성화했습니다.
function gone() {
  return NextResponse.json(
    {
      error:
        "이 결제 경로는 사용이 종료되었습니다. 다온 사주 홈페이지에서 새 주문을 이용해 주세요.",
      code: "GONE",
    },
    { status: 410 }
  );
}

export async function POST() {
  return gone();
}

export async function GET() {
  return gone();
}
