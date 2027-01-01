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
