import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { OG_IMAGE } from "@/lib/site-links";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_URL = "https://ai-saju-lovat.vercel.app";

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "다온 사주",
      alternateName: "AI 사주",
      url: SITE_URL,
    },
    {
      "@type": "WebApplication",
      "@id": `${SITE_URL}/#webapp`,
      name: "다온 사주 · AI 사주 분석",
      alternateName: "AI 사주",
      url: SITE_URL,
      description:
        "다온 사주 · 2027 신년운세 무료 AI 사주 분석 및 맞춤 PDF 리포트. 생년월일과 태어난 시간을 입력하면 사주 원국과 오행을 계산하고 AI가 알기 쉽게 풀이합니다.",
      applicationCategory: "LifestyleApplication",
      applicationSubCategory: "사주·운세",
      operatingSystem: "Web",
      browserRequirements: "Requires JavaScript",
      inLanguage: "ko-KR",
      isAccessibleForFree: true,
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "KRW",
        description: "무료 AI 사주 분석",
      },
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "Service",
      "@id": `${SITE_URL}/#service`,
      name: "다온 사주 · 2027 신년운세 무료 AI 사주 분석 및 맞춤 PDF 리포트",
      serviceType: "무료 AI 사주 분석 및 맞춤 PDF 사주 리포트",
      description:
        "생년월일과 태어난 시간을 입력하면 사주 원국과 오행을 계산해 무료 AI 사주 분석을 제공하고, 연애운·재물·직업운·궁합·종합 분석과 2027 신년운세 맞춤 PDF 리포트를 제공합니다.",
      url: SITE_URL,
      provider: { "@id": `${SITE_URL}/#organization` },
      areaServed: { "@type": "Country", name: "대한민국" },
      availableChannel: {
        "@type": "ServiceChannel",
        serviceUrl: SITE_URL,
      },
    },
  ],
};

const structuredDataJson = JSON.stringify(structuredData).replace(/</g, "\\u003c");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: {
    canonical: "/",
  },
  title: {
    default: "다온 사주 | 생년월일로 보는 나의 사주 분석",
    template: "%s | 다온 사주",
  },
  description:
    "생년월일과 태어난 시간을 입력하면 사주 원국과 오행을 계산하고 AI가 알기 쉽게 풀이해 드립니다. 무료 사주 맛보기부터 연애운·재물운·직업운·궁합·종합 분석까지.",
  keywords: [
    "AI 사주",
    "사주",
    "사주풀이",
    "무료 사주",
    "연애운",
    "재물운",
    "직업운",
    "궁합",
    "사주 원국",
    "오행",
  ],
  applicationName: "다온 사주",
  authors: [{ name: "다온 사주" }],
  openGraph: {
    type: "website",
    locale: "ko_KR",
    url: SITE_URL,
    siteName: "다온 사주",
    title: "다온 사주 | 생년월일로 보는 나의 사주 분석",
    description:
      "생년월일과 태어난 시간으로 사주 원국과 오행을 확인하고, AI가 이해하기 쉽게 풀이해 드립니다.",
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "다온 사주 | 생년월일로 보는 나의 사주 분석",
    description:
      "생년월일과 태어난 시간으로 사주 원국과 오행을 확인하고, AI가 이해하기 쉽게 풀이해 드립니다.",
    images: [OG_IMAGE.url],
  },
  robots: {
    index: true,
    follow: true,
  },
  verification: {
    google: "3LcNLyzMOtda5iUJBGbvaW0wwnqaaTT-becIXIlq-xI",
    other: {
      "naver-site-verification": "5e9e4b7d7ed153314a73708c99627ab0bf1eab8d",
    },
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: structuredDataJson }}
        />
        {children}
      </body>
    </html>
  );
}
