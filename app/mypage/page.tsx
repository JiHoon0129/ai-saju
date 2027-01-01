import type { Metadata } from "next";
import { LandingHeader, LandingFooter } from "@/components/SeoLanding";
import MypageClient from "./MypageClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "마이페이지",
  description: "다온 사주 마이페이지. 로그인한 회원의 주문 내역·PDF 다시 받기·문의 내역을 한눈에 확인하세요.",
  alternates: { canonical: "/mypage" },
  robots: { index: false, follow: true },
};

export default function MypagePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#070b13] text-white">
      <LandingHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8 sm:px-8 sm:py-12">
        <MypageClient />
      </main>
      <LandingFooter />
    </div>
  );
}
