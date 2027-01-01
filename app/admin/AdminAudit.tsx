"use client";

import { useCallback, useEffect, useState } from "react";

type AuditEntry = {
  id: string;
  action: string;
  actionLabel?: string;
  target: string;
  targetType?: string;
  reason: string;
  detail?: string;
  at: string;
};

function formatKst(iso: string | null | undefined) {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  const y = kst.getUTCFullYear();
  const m = String(kst.getUTCMonth() + 1).padStart(2, "0");
  const d = String(kst.getUTCDate()).padStart(2, "0");
  const hh = String(kst.getUTCHours()).padStart(2, "0");
  const mm = String(kst.getUTCMinutes()).padStart(2, "0");
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

export default function AdminAudit() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/audit?limit=50", { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || "감사 로그를 불러오지 못했습니다.");
      setEntries(Array.isArray(data.entries) ? data.entries : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "감사 로그를 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-sm font-bold text-gray-700">관리자 감사 로그 (최근 50건)</p>
          <p className="mt-0.5 text-xs text-gray-400">
            회원 정지/해제·탈퇴, 문의 답변/삭제, 주문 상태 변경 기록
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-500 hover:bg-gray-50 disabled:opacity-50"
        >
          {loading ? "불러오는 중..." : "새로고침"}
        </button>
      </div>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">
          {error}
        </p>
      )}

      {entries.length === 0 && !loading ? (
        <p className="py-8 text-center text-sm text-gray-400">기록된 감사 로그가 없습니다.</p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {entries.map((entry) => (
            <li key={entry.id} className="py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-gray-100 px-2 py-0.5 font-semibold text-gray-700">
                  {entry.actionLabel || entry.action}
                </span>
                <span className="font-mono text-gray-500">{entry.target}</span>
                <span className="ml-auto text-gray-400">{formatKst(entry.at)}</span>
              </div>
              {entry.reason && <p className="mt-1 text-gray-500">사유: {entry.reason}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
