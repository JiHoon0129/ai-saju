import type { Metadata } from "next";
import SajuClient from "./SajuClient";
import RecentOrders from "@/components/RecentOrders";
import { getSiteConfig, toPublicSiteConfig } from "@/lib/site-config";
import { OG_IMAGE } from "@/lib/site-links";

// 관리자에서 홈페이지 설정을 저장하면 다음 방문에 바로 반영되도록 매 요청마다 읽습니다.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const config = await getSiteConfig();
  const title = `${config.siteTitle} | 생년월일로 보는 나의 사주 분석`;
  const description = config.heroDescription;

  return {
    title: { absolute: title },
    description,
    openGraph: {
      type: "website",
      locale: "ko_KR",
      url: "/",
      siteName: config.siteTitle,
      title,
      description,
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [OG_IMAGE.url],
    },
  };
}

export default async function Home() {
  const config = await getSiteConfig();

  return (
    <SajuClient
      settings={toPublicSiteConfig(config)}
      recentOrdersSlot={<RecentOrders />}
    />
  );
}
