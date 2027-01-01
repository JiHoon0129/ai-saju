"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { AdminInquiryView } from "@/lib/inquiry-types";

type StatusFilter = "all" | "received" | "answered";

const FILTERS: Array<{ id: StatusFilter; label: string }> = [
  { id: "all", label: "전체" },
  { id: "received", label: "접수" },
  { id: "answered", label: "답변완료" },
];

type Counts = { all: number; received: number; answered: number };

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

export default function AdminInquiriesClient() {
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [inquiries, setInquiries] = useState<AdminInquiryView[]>([]);
  const [counts, setCounts] = useState<Counts>({ all: 0, received: 0, answered: 0 });
  const [storage, setStorage] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [authRequired, setAuthRequired] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [answerDraft, setAnswerDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");

  const load = useCallback(async (status: StatusFilter) => {
    setLoading(true);
    setError("");
    setAuthRequired(false);
    try {
      const response = await fetch(`/api/admin/inquiries?status=${status}`, {
        cache: "no-store",
      });
      if (response.status === 401 || response.status === 503) {
        setAuthRequired(true);
        throw new Error("관리자 로그인이 필요합니다.");
      }
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || "문의 목록을 불러오지 못했습니다.");
      }
      setInquiries(Array.isArray(data.inquiries) ? data.inquiries : []);
      setCounts(data.counts || { all: 0, received: 0, answered: 0 });
      setStorage(typeof data.storage === "string" ? data.storage : "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "문의 목록을 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(filter);
  }, [filter, load]);

  const selected = inquiries.find((item) => item.id === selectedId) || null;

  useEffect(() => {
    if (selected) {
      setAnswerDraft(selected.answer || "");
      setNotice("");
      setActionError("");
    }
  }, [selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function patchInquiry(id: string, payload: Record<string, unknown>) {
    setSaving(true);
    setNotice("");
    setActionError("");
    try {
      const response = await fetch("/api/admin/inquiries", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...payload }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || "저장에 실패했습니다.");
      }
      const updated = data.inquiry as AdminInquiryView;
      setInquiries((prev) =>
        filter === "all" || updated.status === filter
          ? prev.map((item) => (item.id === updated.id ? updated : item))
          : prev.filter((item) => item.id !== updated.id)
      );
      setCounts((prev) => {
        const next = { ...prev };
        const wasAnswered = selected?.status === "answered";
        const isAnswered = updated.status === "answered";
        if (wasAnswered !== isAnswered) {
          next.received += isAnswered ? -1 : 1;
          next.answered += isAnswered ? 1 : -1;
        }
        return next;
      });
      setAnswerDraft(updated.answer || "");
      setNotice("저장되었습니다.");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "저장 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm("이 문의를 삭제할까요? 삭제 후에는 되돌릴 수 없습니다.")) return;
    setSaving(true);
    setNotice("");
    setActionError("");
    try {
      const response = await fetch(
        `/api/admin/inquiries?id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || "삭제에 실패했습니다.");
      }
      const removed = inquiries.find((item) => item.id === id);
      setInquiries((prev) => prev.filter((item) => item.id !== id));
      setCounts((prev) => ({
        all: Math.max(0, prev.all - 1),
        received: Math.max(0, prev.received - (removed?.status === "answered" ? 0 : 1)),
        answered: Math.max(0, prev.answered - (removed?.status === "answered" ? 1 : 0)),
      }));
      setSelectedId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "삭제 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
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
            <h1 className="text-3xl font-bold tracking-tight">문의 관리</h1>
            <p className="mt-2 text-sm text-gray-500">
              고객 문의를 확인하고 답변을 작성하거나 상태를 변경·삭제할 수 있습니다.
              {storage ? ` (저장소: ${storage})` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin"
              className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-600 transition hover:bg-gray-50"
            >
              주문 관리로
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-600 transition hover:bg-gray-50"
            >
              로그아웃
            </button>
          </div>
        </div>

        <div className="mb-5 grid grid-cols-3 gap-2 rounded-2xl bg-white p-2 shadow-sm">
          {FILTERS.map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setFilter(item.id);
                  setSelectedId(null);
                }}
                className={`rounded-xl px-3 py-3 text-center transition ${
                  active ? "bg-[#111827] text-white shadow" : "text-gray-500 hover:bg-gray-50"
                }`}
              >
                <span className="block text-sm font-bold">
                  {item.label} ({counts[item.id]})
                </span>
              </button>
            );
          })}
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

        <div className="grid gap-4 lg:grid-cols-[1fr_1.15fr]">
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-bold text-gray-700">문의 목록</p>
              <button
                type="button"
                onClick={() => void load(filter)}
                disabled={loading}
                className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-500 hover:bg-gray-50 disabled:opacity-50"
              >
                {loading ? "불러오는 중..." : "새로고침"}
              </button>
            </div>

            {loading && inquiries.length === 0 ? (
              <p className="py-10 text-center text-sm text-gray-400">불러오는 중...</p>
            ) : inquiries.length === 0 ? (
              <p className="py-10 text-center text-sm text-gray-400">
                해당 상태의 문의가 없습니다.
              </p>
            ) : (
              <ul className="space-y-2">
                {inquiries.map((item) => {
                  const active = item.id === selectedId;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(item.id)}
                        className={`w-full rounded-xl border px-3.5 py-3 text-left transition ${
                          active
                            ? "border-[#111827] bg-[#111827]/[0.04]"
                            : "border-gray-200 hover:bg-gray-50"
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="rounded-full bg-gray-100 px-2 py-0.5 font-semibold text-gray-600">
                            {item.typeLabel}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 font-semibold ${
                              item.status === "answered"
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {item.statusLabel}
                          </span>
                          {!item.isPublic && (
                            <span className="text-gray-400">비공개</span>
                          )}
                        </div>
                        <p className="mt-1.5 truncate text-sm font-semibold text-gray-800">
                          {item.title}
                        </p>
                        <p className="mt-1 text-[11px] text-gray-400">
                          {item.maskedName} · {formatKst(item.createdAt)} · {item.id}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="rounded-2xl bg-white p-4 shadow-sm">
            {!selected ? (
              <p className="py-16 text-center text-sm text-gray-400">
                왼쪽에서 문의를 선택하면 상세 내용과 답변을 작성할 수 있습니다.
              </p>
            ) : (
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-gray-400">{selected.id}</p>
                    <h2 className="mt-1 text-lg font-bold text-gray-900">{selected.title}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDelete(selected.id)}
                    disabled={saving}
                    className="shrink-0 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                  >
                    삭제
                  </button>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 rounded-xl bg-gray-50 p-3 text-xs">
                  <div>
                    <dt className="text-gray-400">작성자</dt>
                    <dd className="mt-0.5 font-semibold text-gray-800">
                      {selected.authorName} ({selected.maskedName})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-gray-400">유형 · 공개</dt>
                    <dd className="mt-0.5 font-semibold text-gray-800">
                      {selected.typeLabel} · {selected.isPublic ? "공개" : "비공개"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-gray-400">연락처 (관리자 전용)</dt>
                    <dd className="mt-0.5 break-all font-semibold text-gray-800">
                      {selected.contact || "-"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-gray-400">이메일 (관리자 전용)</dt>
                    <dd className="mt-0.5 break-all font-semibold text-gray-800">
                      {selected.email || "-"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-gray-400">주문번호</dt>
                    <dd className="mt-0.5 break-all font-mono font-semibold text-gray-800">
                      {selected.orderNumber || "-"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-gray-400">접수일</dt>
                    <dd className="mt-0.5 font-semibold text-gray-800">
                      {formatKst(selected.createdAt)}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4">
                  <p className="text-xs font-semibold text-gray-400">문의 내용</p>
                  <p className="mt-1.5 whitespace-pre-wrap break-words rounded-xl border border-gray-200 p-3 text-sm leading-6 text-gray-700">
                    {selected.content}
                  </p>
                </div>

                <div className="mt-4">
                  <label htmlFor="admin-answer" className="text-xs font-semibold text-gray-500">
                    답변 작성 · 수정
                  </label>
                  <textarea
                    id="admin-answer"
                    value={answerDraft}
                    onChange={(e) => setAnswerDraft(e.target.value)}
                    rows={7}
                    maxLength={5000}
                    placeholder="고객에게 보여질 답변을 입력해주세요."
                    className="mt-1.5 w-full resize-y rounded-xl border border-gray-200 px-3 py-2.5 text-sm leading-6 text-gray-800 outline-none focus:border-[#111827]"
                  />
                  <p className="mt-1 text-right text-[11px] text-gray-400">
                    {answerDraft.length} / 5000
                  </p>
                </div>

                {selected.answeredAt && (
                  <p className="mt-1 text-[11px] text-gray-400">
                    답변 등록: {formatKst(selected.answeredAt)}
                  </p>
                )}

                {notice && (
                  <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                    {notice}
                  </p>
                )}
                {actionError && (
                  <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">
                    {actionError}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void patchInquiry(selected.id, { answer: answerDraft })}
                    disabled={saving}
                    className="rounded-xl bg-[#111827] px-4 py-2.5 text-sm font-bold text-white hover:bg-black disabled:opacity-50"
                  >
                    {saving ? "저장 중..." : "답변 저장 (답변완료)"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void patchInquiry(selected.id, { status: "received" })}
                    disabled={saving || selected.status === "received"}
                    className="rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                  >
                    접수로 되돌리기
                  </button>
                  <button
                    type="button"
                    onClick={() => void patchInquiry(selected.id, { status: "answered" })}
                    disabled={saving || selected.status === "answered"}
                    className="rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                  >
                    답변완료로 변경
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
