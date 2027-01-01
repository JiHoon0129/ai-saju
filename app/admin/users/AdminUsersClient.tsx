"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type AdminUser = {
  id: string;
  email: string;
  name: string;
  contact: string;
  createdAt: string;
  banned: boolean;
  banReason: string;
  bannedAt: string | null;
  withdrawnAt: string | null;
  orderCount: number;
  inquiryCount: number;
  consents: {
    termsVersion: string;
    termsAgreedAt: string;
    privacyVersion: string;
    privacyAgreedAt: string;
    age14Version: string;
    age14AgreedAt: string;
    marketingVersion: string;
    marketingAgreed: boolean;
    marketingAgreedAt: string | null;
  };
};

type Counts = { all: number; active: number; banned: number };
type StatusFilter = "all" | "active" | "banned";

const FILTERS: Array<{ id: StatusFilter; label: string }> = [
  { id: "all", label: "전체" },
  { id: "active", label: "정상" },
  { id: "banned", label: "정지" },
];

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

export default function AdminUsersClient() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [counts, setCounts] = useState<Counts>({ all: 0, active: 0, banned: 0 });
  const [storage, setStorage] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [authRequired, setAuthRequired] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");

  const load = useCallback(async (status: StatusFilter, q: string) => {
    setLoading(true);
    setError("");
    setAuthRequired(false);
    try {
      const params = new URLSearchParams({ status });
      if (q.trim()) params.set("q", q.trim());
      const response = await fetch(`/api/admin/users?${params.toString()}`, {
        cache: "no-store",
      });
      if (response.status === 401 || response.status === 503) {
        setAuthRequired(true);
        throw new Error("관리자 로그인이 필요합니다.");
      }
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || "회원 목록을 불러오지 못했습니다.");
      setUsers(Array.isArray(data.users) ? data.users : []);
      setCounts(data.counts || { all: 0, active: 0, banned: 0 });
      setStorage(typeof data.storage === "string" ? data.storage : "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "회원 목록을 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(filter, query);
  }, [filter, query, load]);

  async function runAction(user: AdminUser, action: "ban" | "unban" | "withdraw") {
    setNotice("");
    setActionError("");

    let reason = "";
    if (action === "ban") {
      const input = window.prompt(
        `${user.email} 회원을 영구 정지합니다.\n정지 사유를 입력해주세요. (로그·감사 기록에 남습니다)`
      );
      if (input === null) return;
      reason = input.trim();
      if (!reason) {
        setActionError("정지 사유를 입력해야 정지할 수 있습니다.");
        return;
      }
    } else if (action === "withdraw") {
      const ok = window.confirm(
        `${user.email} 회원을 탈퇴·개인정보 파기 처리할까요?\n\n· 이름·연락처·이메일·비밀번호가 익명화/삭제됩니다.\n· 주문 통계(주문번호·금액·상태)는 보존됩니다.\n· 되돌릴 수 없습니다.`
      );
      if (!ok) return;
      reason = "관리자 탈퇴·개인정보 파기 처리";
    } else {
      reason = "관리자 정지 해제";
    }

    setBusyId(user.id);
    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: user.id, action, reason }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || "처리에 실패했습니다.");
      setNotice(
        action === "ban"
          ? "영구 정지되었습니다. 기존 세션은 즉시 무효화됩니다."
          : action === "unban"
            ? "정지가 해제되었습니다. 기존 세션은 무효화되어 다시 로그인해야 합니다."
            : "탈퇴·개인정보 파기 처리가 완료되었습니다."
      );
      await load(filter, query);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "처리 중 오류가 발생했습니다.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleLogout() {
    try {
      await fetch("/api/admin-auth", { method: "DELETE" });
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
            <h1 className="text-3xl font-bold tracking-tight">회원 관리</h1>
            <p className="mt-2 text-sm text-gray-500">
              회원 검색·상태 확인·영구 정지(Ban)·탈퇴(개인정보 파기)를 관리합니다. 비밀번호 해시는
              저장소에만 암호화되어 있고 화면·API에 노출되지 않습니다.
              {storage ? ` (저장소: ${storage})` : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin"
              className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50"
            >
              주문 관리로
            </Link>
            <Link
              href="/admin/inquiries"
              className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50"
            >
              문의 관리
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50"
            >
              로그아웃
            </button>
          </div>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="이메일·이름·회원ID 검색"
            className="min-w-[220px] flex-1 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#111827]"
          />
          <div className="flex gap-1 rounded-xl bg-white p-1 shadow-sm">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                  filter === item.id ? "bg-[#111827] text-white" : "text-gray-500 hover:bg-gray-50"
                }`}
              >
                {item.label} ({counts[item.id]})
              </button>
            ))}
          </div>
        </div>

        {authRequired && (
          <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
            관리자 로그인이 필요합니다.{" "}
            <a href="/admin" className="underline">
              /admin 로그인 페이지로 이동
            </a>
          </div>
        )}
        {error && !authRequired && (
          <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
            {error}
          </div>
        )}
        {notice && (
          <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
            {notice}
          </div>
        )}
        {actionError && (
          <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
            {actionError}
          </div>
        )}

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          {loading && users.length === 0 ? (
            <p className="py-12 text-center text-sm text-gray-400">불러오는 중...</p>
          ) : users.length === 0 ? (
            <p className="py-12 text-center text-sm text-gray-400">조건에 맞는 회원이 없습니다.</p>
          ) : (
            <ul className="space-y-2.5">
              {users.map((user) => (
                <li
                  key={user.id}
                  className={`rounded-xl border p-4 ${
                    user.banned ? "border-red-200 bg-red-50/40" : "border-gray-200"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="font-mono text-gray-400">{user.id}</span>
                        {user.withdrawnAt ? (
                          <span className="rounded-full bg-gray-200 px-2 py-0.5 font-semibold text-gray-600">
                            탈퇴·익명화 {formatKst(user.withdrawnAt)}
                          </span>
                        ) : user.banned ? (
                          <span className="rounded-full bg-red-100 px-2 py-0.5 font-semibold text-red-700">
                            영구 정지
                          </span>
                        ) : (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-700">
                            정상
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-sm font-bold text-gray-900">
                        {user.name}{" "}
                        <span className="font-normal text-gray-500">{user.email}</span>
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        연락처 {user.contact || "-"} · 가입 {formatKst(user.createdAt)} · 주문{" "}
                        {user.orderCount}건 · 문의 {user.inquiryCount}건
                      </p>
                      {user.banned && (
                        <p className="mt-1.5 rounded-lg bg-red-100/70 px-2.5 py-1.5 text-xs text-red-700">
                          정지 사유: {user.banReason || "-"} ({formatKst(user.bannedAt)})
                        </p>
                      )}
                      <p className="mt-1 text-[11px] text-gray-400">
                        동의 v{user.consents.termsVersion}: 약관 {formatKst(user.consents.termsAgreedAt)} ·
                        개인정보 {formatKst(user.consents.privacyAgreedAt)} · 만14세{" "}
                        {formatKst(user.consents.age14AgreedAt)} · 마케팅{" "}
                        {user.consents.marketingAgreed
                          ? `동의(${formatKst(user.consents.marketingAgreedAt)})`
                          : "미동의"}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      {!user.withdrawnAt &&
                        (user.banned ? (
                          <button
                            type="button"
                            onClick={() => void runAction(user, "unban")}
                            disabled={busyId === user.id}
                            className="rounded-lg border border-emerald-300 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                          >
                            정지 해제
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void runAction(user, "ban")}
                            disabled={busyId === user.id}
                            className="rounded-lg border border-red-300 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            영구 정지
                          </button>
                        ))}
                      {!user.withdrawnAt && !user.banned && (
                        <button
                          type="button"
                          onClick={() => void runAction(user, "withdraw")}
                          disabled={busyId === user.id}
                          className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                        >
                          탈퇴·파기
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </main>
  );
}
