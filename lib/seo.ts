import type { Metadata } from "next";
import { OG_IMAGE } from "./site-links";

export const SITE_URL = "https://ai-saju-lovat.vercel.app";

export const GUIDE_PAGES = [
  {
    href: "/2027-saju",
    label: "2027 신년운세",
    short: "정미년 한 해의 흐름과 연·월·오행 체크 포인트",
    icon: "✦",
  },
  {
    href: "/zodiac",
    label: "띠별 운세",
    short: "12지신 띠별 2027 정미년 운세 요약",
    icon: "◈",
  },
  {
    href: "/compatibility",
    label: "사주 궁합",
    short: "오행 상생·상극과 일간 조합으로 보는 궁합",
    icon: "♡",
  },
  {
    href: "/wealth-career",
    label: "재물·직업운",
    short: "재성·관성으로 보는 2027 돈과 일의 흐름",
    icon: "◉",
  },
] as const;

export type GuideHref = (typeof GUIDE_PAGES)[number]["href"];

export type FaqItem = {
  question: string;
  answer: string;
};

/** 랜딩 페이지 가격 문구를 관리자 설정(getSiteConfig)과 동기화하기 위한 도우미 */
export type PriceProduct = { id: string; name: string; price: number };

const PRICE_SHORT_LABEL: Record<string, string> = {
  love: "연애운",
  "money-job": "재물·직업운",
  detail: "상세",
  compatibility: "궁합",
  comprehensive: "종합",
};

export const PRICE_PRODUCT_ORDER = ["love", "money-job", "detail", "compatibility", "comprehensive"];

export function priceText(price: number) {
  return `${Number(price).toLocaleString("ko-KR")}원`;
}

export function priceOf(products: PriceProduct[], id: string, fallback: number) {
  const found = products.find((product) => product.id === id);
  return found && Number.isFinite(found.price) ? found.price : fallback;
}

export function buildPriceNote(products: PriceProduct[]) {
  return `유료 분석: ${PRICE_PRODUCT_ORDER.map(
    (id) => `${PRICE_SHORT_LABEL[id]} ${priceText(priceOf(products, id, 0))}`
  ).join(" · ")}`;
}

export function buildAllPriceAnswer(products: PriceProduct[]) {
  return `다온 사주의 무료 맛보기는 0원이며, 유료 분석은 연애운 ${priceText(
    priceOf(products, "love", 9900)
  )}, 재물·직업운 ${priceText(priceOf(products, "money-job", 9900))}, 상세 사주 분석 ${priceText(
    priceOf(products, "detail", 14900)
  )}, 궁합 분석 ${priceText(priceOf(products, "compatibility", 19900))}, 종합 사주 분석 ${priceText(
    priceOf(products, "comprehensive", 24900)
  )}입니다. 시기별 흐름과 전체 총평까지 담고 싶다면 종합 사주 분석을, 한 해의 돈과 일부터 살펴보고 싶다면 재물·직업운 분석을 참고할 수 있습니다. 실제 판매 가격은 홈페이지 주문 화면에 표시된 가격이 기준입니다.`;
}

export function landingMetadata({
  path,
  title,
  description,
  keywords,
}: {
  path: GuideHref;
  title: string;
  description: string;
  keywords: string[];
}): Metadata {
  const fullTitle = `${title} | 다온 사주`;
  return {
    title,
    description,
    keywords,
    alternates: {
      canonical: path,
    },
    openGraph: {
      type: "article",
      locale: "ko_KR",
      url: path,
      siteName: "다온 사주",
      title: fullTitle,
      description,
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [OG_IMAGE.url],
    },
  };
}

/**
 * 랜딩 페이지용 JSON-LD.
 * WebPage + BreadcrumbList + FAQPage 구조화 데이터를 하나의 그래프로 묶습니다.
 */
export function landingJsonLd({
  path,
  name,
  description,
  faqs,
}: {
  path: GuideHref;
  name: string;
  description: string;
  faqs: FaqItem[];
}) {
  const url = `${SITE_URL}${path}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name,
        description,
        inLanguage: "ko-KR",
        isPartOf: {
          "@type": "WebSite",
          "@id": `${SITE_URL}/#website`,
          name: "다온 사주",
          url: SITE_URL,
        },
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "다온 사주",
            item: SITE_URL,
          },
          {
            "@type": "ListItem",
            position: 2,
            name,
            item: url,
          },
        ],
      },
      {
        "@type": "FAQPage",
        "@id": `${url}#faq`,
        mainEntity: faqs.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.answer,
          },
        })),
      },
    ],
  };
}
