"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";

function safeNext(): string {
  try {
    const next = new URLSearchParams(window.location.search).get("next") || "";
    if (next.startsWith("/") && !next.startsWith("//")) return next;
  } catch {
    // ignore
  }
  return "/mypage";
}

export default function LoginClient() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("이메일과 비밀번호를 입력해주세요.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || "로그인에 실패했습니다.");
      }
      window.location.href = safeNext();
    } catch (err) {
      setError(err instanceof Error ? err.message : "로그인 중 오류가 발생했습니다.");
      setLoading(false);
    }
  }

  return (
    <div>
      <header className="text-center">
        <p className="text-[13px] font-semibold tracking-[0.22em] text-[#d8b46a]">LOGIN</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">로그인</h1>
        <p className="mt-3 text-[15px] leading-6 text-white/75">
          유료 사주 주문·마이페이지는 회원 로그인 후 이용할 수 있습니다. 무료 사주 맛보기는 로그인
          없이도 그대로 이용할 수 있습니다.
        </p>
      </header>

      <form
        onSubmit={handleSubmit}
        className="mt-7 rounded-[26px] border border-[#d8b46a]/25 bg-white/[0.035] p-5 sm:p-6"
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-2 block text-[15px] font-semibold text-[#ead29a]">
              이메일
            </label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="가입한 이메일"
              className="min-h-[50px] w-full rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-base text-white outline-none placeholder:text-white/50 focus:border-[#d8b46a]/80"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="mb-2 block text-[15px] font-semibold text-[#ead29a]">
              비밀번호
            </label>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="비밀번호"
              className="min-h-[50px] w-full rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-base text-white outline-none placeholder:text-white/50 focus:border-[#d8b46a]/80"
            />
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-2xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-[15px] font-semibold text-red-200">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="mt-6 min-h-[52px] w-full rounded-2xl bg-gradient-to-r from-[#c79b43] via-[#f0d18a] to-[#c79b43] px-5 py-4 text-base font-bold text-[#171107] transition hover:brightness-105 disabled:opacity-60"
        >
          {loading ? "로그인 중..." : "로그인"}
        </button>

        <Link
          href="/?start=1"
          className="mt-3 flex min-h-[50px] w-full items-center justify-center rounded-2xl border border-[#d8b46a]/40 bg-[#d8b46a]/[0.07] px-5 py-3.5 text-[15px] font-semibold text-[#e7c982] transition hover:bg-[#d8b46a]/[0.12]"
        >
          로그인 없이 무료 사주 먼저 보기 →
        </Link>
      </form>
    </div>
  );
}
