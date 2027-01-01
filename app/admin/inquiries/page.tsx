import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import AdminLogin from "../AdminLogin";
import AdminInquiriesClient from "./AdminInquiriesClient";
import {
  ADMIN_COOKIE_NAME,
  isAdminConfigured,
  verifyAdminSessionToken,
} from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "문의 관리 | 사주 분석 관리자",
  robots: { index: false, follow: false },
};

export default async function AdminInquiriesPage() {
  const configured = isAdminConfigured();

  if (!configured) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f5f6fa] px-4 py-10 text-[#171b25]">
        <div className="w-full max-w-lg rounded-3xl border border-amber-200 bg-white p-8 shadow-sm">
          <div className="inline-flex rounded-full bg-[#111827] px-4 py-2 text-sm font-semibold text-white">
            AI SAJU ADMIN
          </div>
          <h1 className="mt-5 text-2xl font-bold">관리자 페이지가 잠겨 있습니다</h1>
          <p className="mt-3 text-sm leading-7 text-gray-600">
            관리자 비밀번호가 아직 설정되지 않아 관리자 페이지와 관리자 API가 모두 차단되어
            있습니다. 서버 환경변수에 <b>ADMIN_PASSWORD</b>를 설정하면 바로 사용할 수 있습니다.
          </p>
          <Link
            href="/"
            className="mt-6 inline-block rounded-xl border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50"
          >
            사이트로 돌아가기
          </Link>
        </div>
      </main>
    );
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;

  if (!verifyAdminSessionToken(token)) {
    return <AdminLogin />;
  }

  return <AdminInquiriesClient />;
}
