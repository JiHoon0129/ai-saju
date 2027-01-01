import type { Metadata } from "next";
import Link from "next/link";
import { LandingHeader, LandingFooter } from "@/components/SeoLanding";
import SignupClient from "./SignupClient";

export const metadata: Metadata = {
  title: "회원가입",
  description: "다온 사주 회원가입. 이메일과 비밀번호로 가입하고 유료 사주 주문과 마이페이지를 이용하세요.",
  alternates: { canonical: "/signup" },
  robots: { index: false, follow: true },
};

export default function SignupPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#070b13] text-white">
      <LandingHeader />
      <main className="mx-auto w-full max-w-lg flex-1 px-5 py-10 sm:px-8 sm:py-14">
        <SignupClient />
        <p className="mt-6 text-center text-[15px] text-white/65">
          이미 회원이신가요?{" "}
          <Link href="/login" className="text-[#e7c982] underline underline-offset-2">
            로그인
          </Link>
        </p>
      </main>
      <LandingFooter />
    </div>
  );
}
