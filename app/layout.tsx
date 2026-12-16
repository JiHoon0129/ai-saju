import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "AI 사주 | 생년월일로 보는 나의 사주 분석",
    template: "%s | AI 사주",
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
  applicationName: "AI 사주",
  authors: [{ name: "AI 사주" }],
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: "AI 사주",
    title: "AI 사주 | 생년월일로 보는 나의 사주 분석",
    description:
      "생년월일과 태어난 시간으로 사주 원국과 오행을 확인하고, AI가 이해하기 쉽게 풀이해 드립니다.",
  },
  twitter: {
    card: "summary_large_image",
    title: "AI 사주 | 생년월일로 보는 나의 사주 분석",
    description:
      "생년월일과 태어난 시간으로 사주 원국과 오행을 확인하고, AI가 이해하기 쉽게 풀이해 드립니다.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
