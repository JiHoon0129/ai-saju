"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

/**
 * 상단 내비게이션용 로그인 상태 버튼.
 * 로그인 전: [로그인] / 로그인 후: [마이페이지] [로그아웃]
 */
export default function AuthNav({ className = "" }: { className?: string }) {
  const [member, setMember] = useState<{ name: string } | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch("/api/auth/me", { cache: "no-store" });
        const data = await response.json().catch(() => ({}));
        if (!cancelled) {
          if (response.ok && data?.authenticated && data.member) {
            setMember(data.member);
          } else {
            setMember(null);
          }
        }
      } catch {
        if (!cancelled) setMember(null);
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore
    } finally {
      window.location.href = "/";
    }
  }

  const pill =
    "rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition sm:text-[15px]";

  if (!loaded) {
    return (
      <Link
        href="/login"
        className={`${pill} border-white/15 bg-white/[0.04] text-white/60 hover:border-[#d8b46a]/50 hover:text-[#e7c982] ${className}`}
      >
        로그인
      </Link>
    );
  }

  if (member) {
    return (
      <span className={`flex items-center gap-1.5 ${className}`}>
        <Link
          href="/mypage"
          className={`${pill} border-[#d8b46a]/50 bg-[#d8b46a]/10 text-[#ead29a] hover:border-[#e8cc8d]`}
        >
          마이페이지
        </Link>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className={`${pill} border-white/15 bg-white/[0.04] text-white/65 hover:border-[#d8b46a]/50 hover:text-[#e7c982]`}
        >
          로그아웃
        </button>
      </span>
    );
  }

  return (
    <Link
      href="/login"
      className={`${pill} border-[#d8b46a]/50 bg-[#d8b46a]/10 text-[#ead29a] hover:border-[#e8cc8d] ${className}`}
    >
      로그인
    </Link>
  );
}
