import type { Metadata } from "next";
import Link from "next/link";
import { LandingHeader, LandingFooter } from "@/components/SeoLanding";
import LoginClient from "./LoginClient";

export const metadata: Metadata = {
  title: "로그인",
  description: "다온 사주 회원 로그인. 유료 사주 리포트 주문과 마이페이지 이용을 위해 로그인해 주세요.",
  alternates: { canonical: "/login" },
  robots: { index: false, follow: true },
};

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#070b13] text-white">
      <LandingHeader />
      <main className="mx-auto w-full max-w-md flex-1 px-5 py-10 sm:px-8 sm:py-14">
        <LoginClient />
        <p className="mt-6 text-center text-[15px] text-white/65">
          아직 회원이 아니신가요?{" "}
          <Link href="/signup" className="text-[#e7c982] underline underline-offset-2">
            회원가입
          </Link>
        </p>
      </main>
      <LandingFooter />
    </div>
  );
}
