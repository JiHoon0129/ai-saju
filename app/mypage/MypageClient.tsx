"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { formatKstDate } from "@/lib/download-policy";

type Member = {
  id: string;
  email: string;
  name: string;
  contact: string;
  createdAt: string;
};

type MyOrder = {
  orderNumber: string;
  productName: string;
  amount: number;
  status: string;
  statusLabel: string;
  createdAt: string;
  depositConfirmedAt: string | null;
  deliveredAt: string | null;
  reportReady: boolean;
  canDownloadPdf: boolean;
  downloadExpiresAt?: string;
  downloadExpired?: boolean;
  downloadDaysRemaining?: number;
};

type MyInquiry = {
  id: string;
  typeLabel: string;
  title: string;
  content: string;
  orderNumber: string;
  isPublic: boolean;
  status: string;
  statusLabel: string;
  answer: string;
  answeredAt: string | null;
  createdAt: string;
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

const BIG_BTN =
  "inline-flex min-h-[52px] items-center justify-center rounded-2xl px-5 text-base font-bold transition disabled:opacity-60";

export default function MypageClient() {
  const [state, setState] = useState<"loading" | "guest" | "banned" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [member, setMember] = useState<Member | null>(null);
  const [orders, setOrders] = useState<MyOrder[]>([]);
  const [inquiries, setInquiries] = useState<MyInquiry[]>([]);
  const [pdfLoading, setPdfLoading] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState("");

  // 비밀번호 변경
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPasswordConfirm, setNewPasswordConfirm] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState("");
  const [passwordError, setPasswordError] = useState("");

  // 회원 탈퇴
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawPassword, setWithdrawPassword] = useState("");
  const [withdrawConfirm, setWithdrawConfirm] = useState("");
  const [withdrawBusy, setWithdrawBusy] = useState(false);
  const [withdrawError, setWithdrawError] = useState("");

  const load = useCallback(async () => {
    setState("loading");
    setError("");
    try {
      const meRes = await fetch("/api/auth/me", { cache: "no-store" });
      if (meRes.status === 403) {
        setState("banned");
        return;
      }
      const meData = await meRes.json().catch(() => ({}));
      if (!meData?.authenticated) {
        setState("guest");
        return;
      }

      const res = await fetch("/api/mypage", { cache: "no-store" });
      if (res.status === 403) {
        setState("banned");
        return;
      }
      if (res.status === 401) {
        setState("guest");
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "내 정보를 불러오지 못했습니다.");

      setMember(data.member);
      setOrders(Array.isArray(data.orders) ? data.orders : []);
      setInquiries(Array.isArray(data.inquiries) ? data.inquiries : []);
      setState("ready");
    } catch (err) {
      setError(err instanceof Error ? err.message : "정보를 불러오지 못했습니다.");
      setState("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.href = "/";
    }
  }

  async function handlePdf(order: MyOrder) {
    setPdfError("");
    setPdfLoading(order.orderNumber);
    try {
      const response = await fetch(
        `/api/mypage/orders/${encodeURIComponent(order.orderNumber)}/pdf`,
        { method: "POST" }
      );
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data?.error || "PDF 다운로드에 실패했습니다.");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `AI사주_${order.orderNumber}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : "PDF 다운로드 중 오류가 발생했습니다.");
    } finally {
      setPdfLoading(null);
    }
  }

  async function handlePasswordChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordNotice("");
    setPasswordError("");
    if (!currentPassword) return setPasswordError("현재 비밀번호를 입력해 주세요.");
    if (newPassword.length < 8) return setPasswordError("새 비밀번호는 8자 이상으로 정해 주세요.");
    if (newPassword !== newPasswordConfirm) {
      return setPasswordError("새 비밀번호가 서로 같지 않습니다.");
    }
    setPasswordBusy(true);
    try {
      const response = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || "비밀번호를 바꾸지 못했습니다.");
      setPasswordNotice("비밀번호가 바뀌었습니다. 다음 로그인부터 새 비밀번호를 사용해 주세요.");
      setCurrentPassword("");
      setNewPassword("");
      setNewPasswordConfirm("");
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "비밀번호 변경 중 오류가 났습니다.");
    } finally {
      setPasswordBusy(false);
    }
  }

  async function handleWithdraw(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setWithdrawError("");
    if (withdrawConfirm.trim() !== "탈퇴") {
      return setWithdrawError("확인 칸에 '탈퇴'라고 정확히 입력해 주세요.");
    }
    if (!withdrawPassword) return setWithdrawError("비밀번호를 입력해 주세요.");
    if (
      !window.confirm(
        "정말 탈퇴하시겠어요?\n이름·연락처·이메일·주문의 개인정보가 삭제되거나 익명 처리되며 되돌릴 수 없습니다."
      )
    ) {
      return;
    }
    setWithdrawBusy(true);
    try {
      const response = await fetch("/api/auth/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: withdrawPassword, confirm: withdrawConfirm.trim() }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || "탈퇴 처리에 실패했습니다.");
      window.alert("회원 탈퇴가 완료되었습니다. 그동안 이용해 주셔서 감사합니다.");
      window.location.href = "/";
    } catch (err) {
      setWithdrawError(err instanceof Error ? err.message : "탈퇴 처리 중 오류가 났습니다.");
    } finally {
      setWithdrawBusy(false);
    }
  }

  if (state === "loading") {
    return (
      <div className="rounded-[26px] border border-white/[0.07] bg-white/[0.03] px-5 py-16 text-center text-lg text-white/65">
        불러오는 중입니다...
      </div>
    );
  }

  if (state === "guest") {
    return (
      <div className="rounded-[26px] border border-[#d8b46a]/30 bg-white/[0.04] px-5 py-10 text-center sm:px-8 sm:py-14">
        <p className="text-[15px] font-semibold tracking-[0.22em] text-[#d8b46a]">마이페이지</p>
        <h1 className="mt-4 text-3xl font-bold text-white">로그인이 필요합니다</h1>
        <p className="mx-auto mt-4 max-w-lg break-keep text-lg leading-8 text-white/75">
          주문 내역·PDF 다시 받기·문의 답변은 로그인 후 확인할 수 있습니다.
          <br />
          무료 사주 보기는 로그인 없이도 바로 이용할 수 있습니다.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/login?next=%2Fmypage"
            className={`${BIG_BTN} bg-gradient-to-r from-[#c79b43] via-[#f0d18a] to-[#c79b43] text-[#171107]`}
          >
            로그인
          </Link>
          <Link href="/signup" className={`${BIG_BTN} border border-white/25 bg-white/[0.06] text-white`}>
            회원가입
          </Link>
          <Link href="/?start=1" className={`${BIG_BTN} border border-[#d8b46a]/50 bg-[#d8b46a]/10 text-[#e7c982]`}>
            무료 사주 먼저 보기
          </Link>
        </div>
      </div>
    );
  }

  if (state === "banned") {
    return (
      <div className="rounded-[26px] border border-red-400/40 bg-red-400/10 px-5 py-12 text-center">
        <h1 className="text-3xl font-bold text-white">계정 이용이 정지되었습니다</h1>
        <p className="mx-auto mt-4 max-w-lg break-keep text-lg leading-8 text-white/80">
          이용이 정지된 계정입니다. 자세한 사유나 문의가 필요하시면 고객 문의를 이용해 주세요.
        </p>
        <Link href="/support" className={`${BIG_BTN} mt-7 bg-[#d8b46a] text-[#171107]`}>
          고객 문의
        </Link>
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="rounded-[26px] border border-red-400/40 bg-red-400/10 px-5 py-12 text-center">
        <p className="text-lg text-red-100">{error}</p>
        <button type="button" onClick={() => void load()} className={`${BIG_BTN} mt-5 border border-white/30 text-white`}>
          다시 시도
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <header className="rounded-[26px] border border-[#d8b46a]/30 bg-white/[0.04] p-5 sm:p-7">
        <p className="text-[15px] font-semibold tracking-[0.2em] text-[#d8b46a]">마이페이지</p>
        <h1 className="mt-2 text-3xl font-bold leading-tight text-white sm:text-4xl">
          {member?.name}님, 안녕하세요
        </h1>
        <p className="mt-3 break-all text-lg text-white/80">
          이메일: {member?.email}
          {member?.contact ? (
            <>
              <br className="sm:hidden" />
              <span className="hidden sm:inline"> · </span>
              연락처: {member.contact}
            </>
          ) : null}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/?start=1" className={`${BIG_BTN} border border-[#d8b46a]/50 bg-[#d8b46a]/10 text-[#e7c982]`}>
            무료 사주 보기
          </Link>
          <Link href="/support" className={`${BIG_BTN} border border-white/25 bg-white/[0.06] text-white`}>
            고객 문의
          </Link>
        </div>
      </header>

      {/* ① 내 주문 · 리포트 다운로드 */}
      <section aria-labelledby="mypage-orders-title">
        <h2 id="mypage-orders-title" className="text-2xl font-bold text-white">
          ① 내 주문 · 리포트 다운로드
        </h2>
        <p className="mt-2 text-base text-white/65">
          주문 내역을 확인하고, 완성된 리포트 PDF를 내려받을 수 있습니다.
        </p>

        {pdfError && (
          <p className="mt-4 rounded-2xl border border-red-400/40 bg-red-400/10 px-4 py-3 text-base font-semibold text-red-100">
            {pdfError}
          </p>
        )}

        {orders.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-10 text-center">
            <p className="text-lg text-white/75">아직 주문하신 내역이 없습니다.</p>
            <Link
              href="/?start=1"
              className={`${BIG_BTN} mt-5 bg-gradient-to-r from-[#c79b43] via-[#f0d18a] to-[#c79b43] text-[#171107]`}
            >
              사주 보러 가기
            </Link>
          </div>
        ) : (
          <ul className="mt-4 space-y-5">
            {orders.map((order) => {
              const expiresAt = order.downloadExpiresAt;
              const expired = order.downloadExpired === true;
              return (
                <li
                  key={order.orderNumber}
                  className="rounded-[24px] border border-white/12 bg-white/[0.045] p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-3 py-1 text-[15px] font-bold ${
                        order.status === "delivered"
                          ? "bg-emerald-400/20 text-emerald-100"
                          : order.status === "deposit_confirmed"
                            ? "bg-[#d8b46a]/20 text-[#f0d18a]"
                            : "bg-white/10 text-white/80"
                      }`}
                    >
                      {order.statusLabel}
                    </span>
                    <span className="font-mono text-[15px] text-white/60">{order.orderNumber}</span>
                  </div>

                  <h3 className="mt-3 text-xl font-bold text-white">{order.productName}</h3>
                  <p className="mt-1.5 text-base text-white/75">
                    {Number(order.amount).toLocaleString("ko-KR")}원 · 주문일 {formatKst(order.createdAt)}
                  </p>

                  {order.reportReady ? (
                    expired ? (
                      <div className="mt-4 rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4">
                        <p className="text-lg font-bold text-amber-100">다운로드 기한이 지났습니다</p>
                        <p className="mt-1 text-base leading-7 text-white/75">
                          다운로드 가능 기한(~{formatKstDate(expiresAt)})이 지났습니다. 재발급이 필요하시면
                          고객 문의로 요청해 주세요.
                        </p>
                        <Link
                          href="/support"
                          className={`${BIG_BTN} mt-3 bg-[#d8b46a] text-[#171107]`}
                        >
                          고객 문의로 재발급 요청
                        </Link>
                      </div>
                    ) : (
                      <div className="mt-4 rounded-2xl border border-[#d8b46a]/35 bg-[#d8b46a]/[0.08] p-4">
                        <p className="text-lg font-bold text-[#f0d18a]">
                          다운로드 가능: ~{formatKstDate(expiresAt)}
                          {typeof order.downloadDaysRemaining === "number"
                            ? ` (D-${order.downloadDaysRemaining})`
                            : ""}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-3">
                          <button
                            type="button"
                            onClick={() => void handlePdf(order)}
                            disabled={pdfLoading === order.orderNumber}
                            className={`${BIG_BTN} bg-gradient-to-r from-[#c79b43] via-[#f0d18a] to-[#c79b43] text-[#171107]`}
                          >
                            {pdfLoading === order.orderNumber ? "PDF 준비 중..." : "PDF 다운로드"}
                          </button>
                          <Link
                            href={`/orders?orderNumber=${encodeURIComponent(order.orderNumber)}`}
                            className={`${BIG_BTN} border border-white/25 bg-white/[0.06] text-white`}
                          >
                            리포트 내용 보기
                          </Link>
                        </div>
                      </div>
                    )
                  ) : (
                    <p className="mt-4 rounded-2xl bg-white/[0.04] px-4 py-3 text-base leading-7 text-white/70">
                      {order.status === "awaiting_deposit"
                        ? "아직 입금이 확인되지 않았습니다. 입금이 확인되면 리포트 제작이 시작됩니다."
                        : "리포트를 만들고 있습니다. 제작·검사가 끝나면 이곳에서 PDF를 내려받을 수 있습니다."}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* ② 내 문의 내역 */}
      <section aria-labelledby="mypage-inquiries-title">
        <h2 id="mypage-inquiries-title" className="text-2xl font-bold text-white">
          ② 내 문의 내역
        </h2>
        <p className="mt-2 text-base text-white/65">
          남기신 문의와 관리자 답변을 확인할 수 있습니다.
        </p>

        {inquiries.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-10 text-center">
            <p className="text-lg text-white/75">아직 남기신 문의가 없습니다.</p>
            <Link href="/support" className={`${BIG_BTN} mt-5 border border-[#d8b46a]/50 bg-[#d8b46a]/10 text-[#e7c982]`}>
              고객 문의 하기
            </Link>
          </div>
        ) : (
          <ul className="mt-4 space-y-5">
            {inquiries.map((inquiry) => (
              <li
                key={inquiry.id}
                className="rounded-[24px] border border-white/12 bg-white/[0.045] p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-[#d8b46a]/50 px-3 py-1 text-[15px] font-semibold text-[#f0d18a]">
                    {inquiry.typeLabel}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-[15px] font-bold ${
                      inquiry.status === "answered"
                        ? "bg-emerald-400/20 text-emerald-100"
                        : "bg-white/10 text-white/80"
                    }`}
                  >
                    {inquiry.statusLabel}
                  </span>
                </div>
                <h3 className="mt-3 text-xl font-bold text-white">{inquiry.title}</h3>
                <p className="mt-1 text-[15px] text-white/55">
                  문의번호 {inquiry.id} · {formatKst(inquiry.createdAt)}
                </p>
                <p className="mt-3 whitespace-pre-wrap break-words text-base leading-8 text-white/80">
                  {inquiry.content}
                </p>

                <div className="mt-4 rounded-2xl border border-[#d8b46a]/30 bg-[#d8b46a]/[0.08] p-4">
                  <p className="text-base font-bold text-[#f0d18a]">
                    관리자 답변 {inquiry.answeredAt ? `· ${formatKst(inquiry.answeredAt)}` : ""}
                  </p>
                  {inquiry.answer ? (
                    <p className="mt-2 whitespace-pre-wrap break-words text-base leading-8 text-white/90">
                      {inquiry.answer}
                    </p>
                  ) : (
                    <p className="mt-2 text-base text-white/60">아직 답변이 등록되지 않았습니다.</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ③ 내 정보 관리 */}
      <section aria-labelledby="mypage-account-title">
        <h2 id="mypage-account-title" className="text-2xl font-bold text-white">
          ③ 내 정보 관리
        </h2>
        <p className="mt-2 text-base text-white/65">
          비밀번호를 바꾸거나 로그아웃, 회원 탈퇴를 할 수 있습니다.
        </p>

        <div className="mt-4 rounded-[24px] border border-white/12 bg-white/[0.045] p-5 sm:p-6">
          <h3 className="text-xl font-bold text-white">비밀번호 변경</h3>
          <form onSubmit={handlePasswordChange} className="mt-4 space-y-4">
            <div>
              <label htmlFor="mp-current-pw" className="mb-2 block text-base font-semibold text-[#ead29a]">
                현재 비밀번호
              </label>
              <input
                id="mp-current-pw"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
                className="min-h-[54px] w-full rounded-2xl border border-white/15 bg-white/[0.07] px-4 py-3 text-lg text-white outline-none placeholder:text-white/60 focus:border-[#d8b46a]"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="mp-new-pw" className="mb-2 block text-base font-semibold text-[#ead29a]">
                  새 비밀번호 (8자 이상)
                </label>
                <input
                  id="mp-new-pw"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  className="min-h-[54px] w-full rounded-2xl border border-white/15 bg-white/[0.07] px-4 py-3 text-lg text-white outline-none placeholder:text-white/60 focus:border-[#d8b46a]"
                />
              </div>
              <div>
                <label htmlFor="mp-new-pw2" className="mb-2 block text-base font-semibold text-[#ead29a]">
                  새 비밀번호 한 번 더
                </label>
                <input
                  id="mp-new-pw2"
                  type="password"
                  value={newPasswordConfirm}
                  onChange={(e) => setNewPasswordConfirm(e.target.value)}
                  autoComplete="new-password"
                  className="min-h-[54px] w-full rounded-2xl border border-white/15 bg-white/[0.07] px-4 py-3 text-lg text-white outline-none placeholder:text-white/60 focus:border-[#d8b46a]"
                />
              </div>
            </div>

            {passwordError && (
              <p className="rounded-2xl border border-red-400/40 bg-red-400/10 px-4 py-3 text-base font-semibold text-red-100">
                {passwordError}
              </p>
            )}
            {passwordNotice && (
              <p className="rounded-2xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-3 text-base font-semibold text-emerald-100">
                {passwordNotice}
              </p>
            )}

            <button
              type="submit"
              disabled={passwordBusy}
              className={`${BIG_BTN} bg-[#d8b46a] text-[#171107]`}
            >
              {passwordBusy ? "바꾸는 중..." : "비밀번호 바꾸기"}
            </button>
          </form>
        </div>

        <div className="mt-4 rounded-[24px] border border-white/12 bg-white/[0.045] p-5 sm:p-6">
          <h3 className="text-xl font-bold text-white">로그아웃</h3>
          <p className="mt-2 text-base text-white/70">
            공용 기기에서 사용하셨다면 꼭 로그아웃해 주세요.
          </p>
          <button type="button" onClick={() => void handleLogout()} className={`${BIG_BTN} mt-4 border border-white/25 bg-white/[0.06] text-white`}>
            로그아웃
          </button>
        </div>

        <div className="mt-4 rounded-[24px] border border-red-400/25 bg-red-400/[0.06] p-5 sm:p-6">
          <h3 className="text-xl font-bold text-white">회원 탈퇴</h3>
          <p className="mt-2 break-keep text-base leading-8 text-white/75">
            탈퇴하시면 이름·연락처·이메일·사주 입력 정보가 삭제되거나 익명 처리되고, 다시 로그인할 수
            없습니다. 결제 기록 등 법령상 보존이 필요한 주문 통계만 남습니다.
          </p>

          {!withdrawOpen ? (
            <button
              type="button"
              onClick={() => setWithdrawOpen(true)}
              className={`${BIG_BTN} mt-4 border border-red-300/50 bg-red-400/10 text-red-100`}
            >
              회원 탈퇴 진행하기
            </button>
          ) : (
            <form onSubmit={handleWithdraw} className="mt-4 space-y-4 rounded-2xl border border-red-400/30 bg-black/20 p-4">
              <div>
                <label htmlFor="mp-withdraw-pw" className="mb-2 block text-base font-semibold text-[#ead29a]">
                  비밀번호 확인
                </label>
                <input
                  id="mp-withdraw-pw"
                  type="password"
                  value={withdrawPassword}
                  onChange={(e) => setWithdrawPassword(e.target.value)}
                  autoComplete="current-password"
                  className="min-h-[54px] w-full rounded-2xl border border-white/15 bg-white/[0.07] px-4 py-3 text-lg text-white outline-none focus:border-[#d8b46a]"
                />
              </div>
              <div>
                <label htmlFor="mp-withdraw-confirm" className="mb-2 block text-base font-semibold text-[#ead29a]">
                  확인을 위해 아래 칸에 <span className="text-red-200">탈퇴</span>라고 입력해 주세요
                </label>
                <input
                  id="mp-withdraw-confirm"
                  type="text"
                  value={withdrawConfirm}
                  onChange={(e) => setWithdrawConfirm(e.target.value)}
                  placeholder="탈퇴"
                  className="min-h-[54px] w-full rounded-2xl border border-white/15 bg-white/[0.07] px-4 py-3 text-lg text-white outline-none placeholder:text-white/60 focus:border-[#d8b46a]"
                />
              </div>

              {withdrawError && (
                <p className="rounded-2xl border border-red-400/40 bg-red-400/10 px-4 py-3 text-base font-semibold text-red-100">
                  {withdrawError}
                </p>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={withdrawBusy}
                  className={`${BIG_BTN} bg-red-500 text-white`}
                >
                  {withdrawBusy ? "처리 중..." : "탈퇴하고 개인정보 삭제하기"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWithdrawOpen(false);
                    setWithdrawError("");
                    setWithdrawPassword("");
                    setWithdrawConfirm("");
                  }}
                  className={`${BIG_BTN} border border-white/25 bg-white/[0.06] text-white`}
                >
                  취소
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
