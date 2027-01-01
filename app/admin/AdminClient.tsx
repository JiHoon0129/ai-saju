"use client";

import { useState } from "react";
import Link from "next/link";
import AdminOrders from "./AdminOrders";
import AdminSettings from "./AdminSettings";
import AdminUsage from "./AdminUsage";
import AnalysisTool from "./AnalysisTool";
import AdminAudit from "./AdminAudit";

type Tab = "orders" | "settings" | "analysis" | "audit";

const TABS: Array<{ id: Tab; label: string; hint: string }> = [
  { id: "orders", label: "주문 관리", hint: "접수 내역·입금 확인·리포트" },
  { id: "settings", label: "홈페이지 설정", hint: "문구·배너·계좌·가격" },
  { id: "analysis", label: "분석 도구", hint: "상품별 AI 분석·PDF" },
  { id: "audit", label: "감사 로그", hint: "밴·답변·삭제·상태 변경 기록" },
];

export default function AdminPage() {
  const [tab, setTab] = useState<Tab>("orders");
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);

    try {
      await fetch("/api/admin-auth", { method: "DELETE" });
    } catch (err) {
      console.error("logout error", err);
    } finally {
      window.location.href = "/admin";
    }
  }

  return (
    <main className="min-h-screen bg-[#f5f6fa] px-4 py-8 text-[#171b25]">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex rounded-full bg-[#111827] px-4 py-2 text-sm font-semibold text-white">
              AI SAJU ADMIN
            </div>

            <h1 className="text-3xl font-bold tracking-tight">사주 분석 관리자</h1>

            <p className="mt-2 text-sm text-gray-500">
              접수된 주문을 확인하고, 홈페이지 문구·가격·고객 문의·회원을 직접 관리할 수 있습니다.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/inquiries"
              className="rounded-xl border border-[#111827] bg-[#111827] px-4 py-2 text-sm font-semibold text-white transition hover:bg-black"
            >
              문의 관리
            </Link>
            <Link
              href="/admin/users"
              className="rounded-xl border border-[#111827] bg-[#111827] px-4 py-2 text-sm font-semibold text-white transition hover:bg-black"
            >
              회원 관리
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-600 transition hover:bg-gray-50 disabled:opacity-50"
            >
              {loggingOut ? "로그아웃 중..." : "로그아웃"}
            </button>
          </div>
        </div>

        <AdminUsage />

        <div className="mb-5 grid grid-cols-2 gap-2 rounded-2xl bg-white p-2 shadow-sm sm:grid-cols-4">
          {TABS.map((item) => {
            const active = tab === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`rounded-xl px-3 py-3 text-center transition ${
                  active
                    ? "bg-[#111827] text-white shadow"
                    : "text-gray-500 hover:bg-gray-50"
                }`}
              >
                <span className="block text-sm font-bold">{item.label}</span>
                <span
                  className={`mt-0.5 block text-[10px] ${
                    active ? "text-gray-300" : "text-gray-400"
                  }`}
                >
                  {item.hint}
                </span>
              </button>
            );
          })}
        </div>

        {tab === "orders" && <AdminOrders />}
        {tab === "settings" && <AdminSettings />}
        {tab === "analysis" && <AnalysisTool />}
        {tab === "audit" && <AdminAudit />}
      </div>
    </main>
  );
}
