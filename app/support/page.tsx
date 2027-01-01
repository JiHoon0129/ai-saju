import type { Metadata } from "next";
import Link from "next/link";
import SupportClient from "./SupportClient";
import { LandingHeader, LandingFooter } from "@/components/SeoLanding";
import RecentOrders from "@/components/RecentOrders";
import { listInquiries, toPublicInquiryListItem } from "@/lib/inquiries";
import {
  KAKAO_CHANNEL_LABEL,
  KAKAO_CHANNEL_URL,
  OG_IMAGE,
} from "@/lib/site-links";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "고객 문의",
  description:
    "다온 사주 결제·입금, PDF 수령, 서비스 이용, 환불·취소 문의를 남기고 답변을 확인하세요. 비공개 문의는 본인 확인 후 열람할 수 있습니다.",
  alternates: { canonical: "/support" },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    url: "/support",
    siteName: "다온 사주",
    title: "고객 문의 | 다온 사주",
    description:
      "결제·입금, PDF 수령, 서비스 이용, 환불·취소 문의를 남기고 답변을 확인하세요.",
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "고객 문의 | 다온 사주",
    description:
      "결제·입금, PDF 수령, 서비스 이용, 환불·취소 문의를 남기고 답변을 확인하세요.",
    images: [OG_IMAGE.url],
  },
};

export default async function SupportPage() {
  let initialInquiries: ReturnType<typeof toPublicInquiryListItem>[] = [];

  try {
    const inquiries = await listInquiries();
    initialInquiries = inquiries.map(toPublicInquiryListItem);
  } catch (error) {
    console.error("support page inquiries load error", error);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#070b13] text-white">
      <LandingHeader />

      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8 sm:px-8 sm:py-12">
        <a
          href={KAKAO_CHANNEL_URL}
          target="_blank"
          rel="noreferrer"
          className="mb-6 flex min-h-[64px] flex-col gap-1 rounded-[22px] border border-[#d8b46a]/45 bg-[#d8b46a]/10 px-5 py-4 transition hover:bg-[#d8b46a]/20 sm:flex-row sm:items-center sm:justify-between"
        >
          <span>
            <span className="block text-base font-bold text-[#ead29a]">
              💬 {KAKAO_CHANNEL_LABEL}로 문의하기
            </span>
            <span className="mt-1 block text-sm leading-6 text-white/80">
              카카오톡에서 채널을 추가하면 새 소식과 답변을 빠르게 받을 수 있습니다.
            </span>
          </span>
          <span className="mt-2 shrink-0 rounded-full bg-gradient-to-r from-[#c79b43] via-[#f0d18a] to-[#c79b43] px-5 py-2.5 text-center text-sm font-bold text-[#171107] sm:mt-0">
            카카오톡 채널 열기 →
          </span>
        </a>

        <SupportClient initialInquiries={initialInquiries} />

        <div className="mt-10">
          <RecentOrders compact />
        </div>

        <div className="mt-8 rounded-[22px] border border-white/[0.06] bg-white/[0.02] p-5 text-[13px] leading-6 text-white/65">
          <p className="text-[15px] font-semibold text-[#d8b46a]">도움이 필요하신가요?</p>
          <p className="mt-2">
            · 주문 진행 상황과 PDF 다시 받기는{" "}
            <Link href="/orders" className="text-[#e7c982] underline underline-offset-2">
              내 주문조회
            </Link>
            에서 주문번호와 연락처로 확인할 수 있습니다.
          </p>
          <p className="mt-1">
            · 환불 기준은{" "}
            <Link href="/refund" className="text-[#e7c982] underline underline-offset-2">
              환불정책
            </Link>
            을 참고해 주세요.
          </p>
        </div>
      </main>

      <LandingFooter />
    </div>
  );
}
