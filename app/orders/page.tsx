import type { Metadata } from "next";
import OrdersClient from "./OrdersClient";
import { getSiteConfig } from "@/lib/site-config";

// 로그인 없이 주문번호 + 연락처로 조회하므로 검색엔진에는 노출하지 않습니다.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "내 주문조회 · PDF 다시보기",
  description:
    "주문번호와 주문 시 입력한 연락처로 입금 확인·리포트 제작·오류 검증 진행 상황을 확인하고, 완성된 사주 리포트를 웹에서 읽거나 PDF로 다시 다운로드하세요.",
  robots: {
    index: false,
    follow: true,
  },
};

export default async function OrdersPage() {
  const config = await getSiteConfig();

  return (
    <OrdersClient
      siteTitle={config.siteTitle}
      banner={config.banner}
    />
  );
}
