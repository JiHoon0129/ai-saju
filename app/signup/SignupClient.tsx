"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";

export default function SignupClient() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [termsAgree, setTermsAgree] = useState(false);
  const [privacyAgree, setPrivacyAgree] = useState(false);
  const [age14Agree, setAge14Agree] = useState(false);
  const [marketingAgree, setMarketingAgree] = useState(false);
  const [website, setWebsite] = useState(""); // honeypot

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!email.trim()) return setError("이메일을 입력해주세요.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      return setError("이메일 형식을 확인해주세요.");
    }
    if (password.length < 8) return setError("비밀번호는 8자 이상으로 설정해주세요.");
    if (password !== passwordConfirm) return setError("비밀번호가 서로 일치하지 않습니다.");
    if (!name.trim()) return setError("이름을 입력해주세요.");
    if (!termsAgree) return setError("이용약관에 동의해주세요.");
    if (!privacyAgree) return setError("개인정보 수집·이용에 동의해주세요.");
    if (!age14Agree) return setError("만 14세 이상 확인에 동의해주세요.");

    setLoading(true);
    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          name: name.trim(),
          contact: contact.trim(),
          termsAgree,
          privacyAgree,
          age14Agree,
          marketingAgree,
          website,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || "회원가입에 실패했습니다.");
      }
      window.location.href = "/mypage";
    } catch (err) {
      setError(err instanceof Error ? err.message : "회원가입 중 오류가 발생했습니다.");
      setLoading(false);
    }
  }

  return (
    <div>
      <header className="text-center">
        <p className="text-[13px] font-semibold tracking-[0.22em] text-[#d8b46a]">JOIN</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">회원가입</h1>
        <p className="mt-3 text-[15px] leading-6 text-white/75">
          무료 사주 맛보기는 로그인 없이 이용할 수 있고, 유료 리포트 주문·주문 내역·문의 내역은
          회원 로그인 후 확인할 수 있습니다.
        </p>
      </header>

      <form
        onSubmit={handleSubmit}
        className="mt-7 rounded-[26px] border border-[#d8b46a]/25 bg-white/[0.035] p-5 sm:p-6"
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="signup-email" className="mb-2 block text-[15px] font-semibold text-[#ead29a]">
              이메일 <span className="text-[#d8b46a]">*</span>
            </label>
            <input
              id="signup-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              maxLength={120}
              placeholder="example@email.com"
              className="min-h-[50px] w-full rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-base text-white outline-none placeholder:text-white/50 focus:border-[#d8b46a]/80"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="signup-password" className="mb-2 block text-[15px] font-semibold text-[#ead29a]">
                비밀번호 <span className="text-[#d8b46a]">*</span>
              </label>
              <input
                id="signup-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                maxLength={100}
                placeholder="8자 이상"
                className="min-h-[50px] w-full rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-base text-white outline-none placeholder:text-white/50 focus:border-[#d8b46a]/80"
              />
            </div>
            <div>
              <label htmlFor="signup-password2" className="mb-2 block text-[15px] font-semibold text-[#ead29a]">
                비밀번호 확인 <span className="text-[#d8b46a]">*</span>
              </label>
              <input
                id="signup-password2"
                type="password"
                value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)}
                autoComplete="new-password"
                maxLength={100}
                placeholder="다시 입력"
                className="min-h-[50px] w-full rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-base text-white outline-none placeholder:text-white/50 focus:border-[#d8b46a]/80"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="signup-name" className="mb-2 block text-[15px] font-semibold text-[#ead29a]">
                이름 <span className="text-[#d8b46a]">*</span>
              </label>
              <input
                id="signup-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                maxLength={30}
                placeholder="이름"
                className="min-h-[50px] w-full rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-base text-white outline-none placeholder:text-white/50 focus:border-[#d8b46a]/80"
              />
            </div>
            <div>
              <label htmlFor="signup-contact" className="mb-2 block text-[15px] font-semibold text-[#ead29a]">
                연락처 <span className="text-white/60">(선택)</span>
              </label>
              <input
                id="signup-contact"
                type="tel"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                autoComplete="tel"
                maxLength={30}
                placeholder="휴대폰 번호"
                className="min-h-[50px] w-full rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-base text-white outline-none placeholder:text-white/50 focus:border-[#d8b46a]/80"
              />
            </div>
          </div>

          {/* honeypot */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="signup-website">website</label>
            <input
              id="signup-website"
              type="text"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
            />
          </div>

          <div className="space-y-2.5 rounded-2xl border border-white/[0.08] bg-[#050a12]/50 p-4 text-[15px]">
            <label className="flex items-start gap-2.5 text-white/75">
              <input
                type="checkbox"
                checked={age14Agree}
                onChange={(e) => setAge14Agree(e.target.checked)}
                className="mt-1"
              />
              <span>
                <span className="font-semibold text-[#ead29a]">[필수]</span> 만 14세 이상입니다.
              </span>
            </label>
            <label className="flex items-start gap-2.5 text-white/75">
              <input
                type="checkbox"
                checked={termsAgree}
                onChange={(e) => setTermsAgree(e.target.checked)}
                className="mt-1"
              />
              <span>
                <span className="font-semibold text-[#ead29a]">[필수]</span>{" "}
                <Link href="/terms" target="_blank" className="text-[#e7c982] underline underline-offset-2">
                  이용약관
                </Link>
                에 동의합니다.
              </span>
            </label>
            <label className="flex items-start gap-2.5 text-white/75">
              <input
                type="checkbox"
                checked={privacyAgree}
                onChange={(e) => setPrivacyAgree(e.target.checked)}
                className="mt-1"
              />
              <span>
                <span className="font-semibold text-[#ead29a]">[필수]</span>{" "}
                <Link href="/privacy" target="_blank" className="text-[#e7c982] underline underline-offset-2">
                  개인정보 수집·이용
                </Link>
                에 동의합니다. (이메일·이름·연락처, 회원 관리·주문 처리 목적)
              </span>
            </label>
            <label className="flex items-start gap-2.5 text-white/60">
              <input
                type="checkbox"
                checked={marketingAgree}
                onChange={(e) => setMarketingAgree(e.target.checked)}
                className="mt-1"
              />
              <span>
                <span className="font-semibold text-white/75">[선택]</span> 이벤트·새 서비스 등 마케팅
                정보 수신에 동의합니다. (동의하지 않아도 가입할 수 있습니다.)
              </span>
            </label>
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
          {loading ? "가입 중..." : "회원가입"}
        </button>

        <p className="mt-3 text-center text-[13px] leading-6 text-white/60">
          비밀번호는 scrypt·랜덤 salt로 해시해 저장하며 평문으로 보관하지 않습니다.
        </p>
      </form>
    </div>
  );
}
