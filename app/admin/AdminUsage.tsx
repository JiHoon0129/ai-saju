"use client";

import { useCallback, useEffect, useState } from "react";
import { formatPrice } from "@/lib/admin-products";

type UsageDailyPoint = {
  date: string;
  freeCount: number;
  orderCount: number;
};

type UsageResponse = {
  today?: {
    date: string;
    freeCount: number;
    orderCount: number;
  };
  total?: {
    freeCount: number;
    orderCount: number;
    revenue: number;
  };
  daily?: UsageDailyPoint[];
  lastUsedAt?: string;
  updatedAt?: string;
  storage?: string;
  error?: string;
};

async function readJson(response: Response) {
  return response.json().catch(() => ({} as Record<string, unknown>));
}

function formatDateTime(iso: string) {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function shortDate(date: string) {
  // "2026-12-19" -> "12.19"
  const [, month, day] = date.split("-");
  return month && day ? `${month}.${day}` : date;
}

export default function AdminUsage() {
  const [usage, setUsage] = useState<UsageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/usage", { cache: "no-store" });
      const data = (await readJson(response)) as UsageResponse;

      if (!response.ok) {
        throw new Error(data.error || "이용 통계를 불러오지 못했습니다.");
      }

      setUsage(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "이용 통계를 불러오지 못했습니다."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const today = usage?.today;
  const total = usage?.total;
  const daily = usage?.daily ?? [];

  const cards = [
    {
      label: "오늘 무료 이용",
      value: today ? `${today.freeCount}건` : "-",
      hint: today ? `${today.date} (KST)` : "",
      tone: "text-[#8b4c9d]",
    },
    {
      label: "누적 무료 이용",
      value: total ? `${total.freeCount}건` : "-",
      hint: usage?.lastUsedAt
        ? `최근 ${formatDateTime(usage.lastUsedAt)}`
        : "아직 이용 없음",
      tone: "text-[#111827]",
    },
    {
      label: "유료 주문",
      value: total ? `${total.orderCount}건` : "-",
      hint: today ? `오늘 ${today.orderCount}건` : "",
      tone: "text-blue-700",
    },
    {
      label: "매출 합계",
      value: total ? formatPrice(total.revenue) : "-",
      hint: "입금 확인 기준",
      tone: "text-emerald-700",
    },
  ];

  return (
    <section className="mb-5 rounded-3xl bg-white p-6 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">이용 현황</h2>
          <p className="mt-1 text-sm text-gray-500">
            오늘(KST) 무료 사주 분석 이용과 유료 주문을 한눈에 봅니다.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-600 transition hover:bg-gray-50 disabled:opacity-50"
        >
          {loading ? "불러오는 중..." : "새로고침"}
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-5 py-3 text-sm font-semibold text-red-600">
          {error}
        </div>
      )}

      {!usage && loading && (
        <p className="rounded-2xl border border-dashed border-gray-300 bg-white px-5 py-6 text-center text-sm text-gray-500">
          이용 현황을 불러오고 있습니다...
        </p>
      )}

      {usage && (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {cards.map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-gray-200 bg-[#fafafa] px-4 py-3"
              >
                <p className="text-xs text-gray-500">{item.label}</p>
                <p className={`mt-1 text-xl font-bold ${item.tone}`}>
                  {item.value}
                </p>
                {item.hint && (
                  <p className="mt-0.5 text-[11px] text-gray-400">{item.hint}</p>
                )}
              </div>
            ))}
          </div>

          {daily.length > 0 && (
            <details className="mt-4 rounded-2xl border border-gray-200 bg-white p-4">
              <summary className="cursor-pointer text-xs font-bold text-gray-600">
                최근 14일 일별 무료 이용 · 유료 주문
              </summary>
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3">
                {[...daily].reverse().map((point) => (
                  <div
                    key={point.date}
                    className="flex items-center justify-between rounded-lg bg-[#fafafa] px-3 py-1.5 text-[11px] text-gray-600"
                  >
                    <span className="font-mono text-gray-500">
                      {shortDate(point.date)}
                    </span>
                    <span>
                      무료 <b className="text-[#8b4c9d]">{point.freeCount}</b>
                      {" · "}유료{" "}
                      <b className="text-blue-700">{point.orderCount}</b>
                    </span>
                  </div>
                ))}
              </div>
            </details>
          )}

          <p className="mt-3 text-[11px] text-gray-400">
            저장소: {usage.storage || "-"}
            {usage.updatedAt
              ? ` · 최근 기록 ${formatDateTime(usage.updatedAt)}`
              : ""}
          </p>
        </>
      )}
    </section>
  );
}
