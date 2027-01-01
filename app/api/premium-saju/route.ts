import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 레거시 토스 결제 경로(만세력 데이터 없이 AI가 사주를 생성하던 구버전 API)입니다.
// 잘못된 유료 결과물을 막기 위해 410 Gone으로 비활성화했습니다.
// 현행 주문은 홈페이지의 계좌이체 주문(/api/order)을 이용합니다.
function gone() {
  return NextResponse.json(
    {
      error:
        "이 경로는 사용이 종료되었습니다. 다온 사주 홈페이지에서 새 주문을 이용해 주세요.",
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
