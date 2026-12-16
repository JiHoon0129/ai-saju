"use client";

import { useState } from "react";

export default function AdminLogin() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!password.trim()) {
      setError("비밀번호를 입력해주세요.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data?.error || "로그인에 실패했습니다.");
      }

      window.location.reload();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "로그인 중 오류가 발생했습니다."
      );
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f6fa] px-4 py-10 text-[#171b25]">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-3xl border border-gray-200 bg-white p-8 shadow-sm"
      >
        <div className="inline-flex rounded-full bg-[#111827] px-4 py-2 text-sm font-semibold text-white">
          AI SAJU ADMIN
        </div>

        <h1 className="mt-5 text-2xl font-bold">관리자 로그인</h1>

        <p className="mt-2 text-sm leading-6 text-gray-500">
          관리자 비밀번호를 입력하면 사주 분석 관리 화면이 열립니다.
        </p>

        <label className="mt-6 mb-2 block text-sm font-semibold">
          관리자 비밀번호
        </label>

        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
          placeholder="비밀번호"
          className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 outline-none focus:border-[#111827]"
        />

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="mt-6 w-full rounded-xl bg-[#111827] px-5 py-3.5 font-bold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "확인 중..." : "로그인"}
        </button>

        <a
          href="/"
          className="mt-4 block text-center text-xs text-gray-400 hover:text-gray-600"
        >
          사이트로 돌아가기
        </a>
      </form>
    </main>
  );
}
