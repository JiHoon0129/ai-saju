"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import {
  INQUIRY_TYPES,
  INQUIRY_TYPE_LABELS,
  type InquiryType,
  type PublicInquiryDetail,
  type PublicInquiryListItem,
} from "@/lib/inquiry-types";
import { maskNameFirst } from "@/lib/masking";

type Tab = "write" | "list";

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

export default function SupportClient({
  initialInquiries,
}: {
  initialInquiries: PublicInquiryListItem[];
}) {
  const [tab, setTab] = useState<Tab>("write");

  // 문의 작성 폼
  const [authorName, setAuthorName] = useState("");
  const [contact, setContact] = useState("");
  const [email, setEmail] = useState("");
  const [orderNumber, setOrderNumber] = useState("");
  const [type, setType] = useState<InquiryType>("payment");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [password, setPassword] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [website, setWebsite] = useState(""); // honeypot

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [createdId, setCreatedId] = useState("");

  // 문의 목록/조회
  const [inquiries, setInquiries] = useState<PublicInquiryListItem[]>(initialInquiries);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState("");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [verifyMode, setVerifyMode] = useState<"password" | "order">("password");
  const [viewPassword, setViewPassword] = useState("");
  const [viewOrderNumber, setViewOrderNumber] = useState("");
  const [viewEmail, setViewEmail] = useState("");
  const [viewLoading, setViewLoading] = useState(false);
  const [viewError, setViewError] = useState("");
  const [detail, setDetail] = useState<PublicInquiryDetail | null>(null);

  const refreshList = useCallback(async () => {
    setListLoading(true);
    setListError("");
    try {
      const response = await fetch("/api/inquiries", { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || "문의 목록을 불러오지 못했습니다.");
      }
      setInquiries(Array.isArray(data.inquiries) ? data.inquiries : []);
    } catch (err) {
      setListError(err instanceof Error ? err.message : "문의 목록을 불러오지 못했습니다.");
    } finally {
      setListLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === "list") {
      void refreshList();
    }
  }, [tab, refreshList]);

  const resetForm = () => {
    setAuthorName("");
    setContact("");
    setEmail("");
    setOrderNumber("");
    setType("payment");
    setTitle("");
    setContent("");
    setPassword("");
    setIsPublic(false);
    setWebsite("");
  };

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setSuccessMessage("");
    setCreatedId("");

    if (!authorName.trim()) return setFormError("작성자 이름을 입력해주세요.");
    if (!contact.trim() && !email.trim()) {
      return setFormError("연락처 또는 이메일 중 하나 이상을 입력해주세요.");
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      return setFormError("이메일 형식을 확인해주세요.");
    }
    if (title.trim().length < 2) return setFormError("제목을 2자 이상 입력해주세요.");
    if (content.trim().length < 5) return setFormError("문의 내용을 5자 이상 입력해주세요.");
    if (password.length < 4) return setFormError("조회 비밀번호를 4자 이상 입력해주세요.");

    setSubmitting(true);
    try {
      const response = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          authorName: authorName.trim(),
          contact: contact.trim(),
          email: email.trim(),
          orderNumber: orderNumber.trim(),
          type,
          title: title.trim(),
          content: content.trim(),
          password,
          isPublic,
          website,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || "문의 접수에 실패했습니다.");
      }

      setSuccessMessage(data?.message || "문의가 접수되었습니다.");
      setCreatedId(data?.inquiry?.id || "");
      resetForm();
      void refreshList();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "문의 접수 중 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  }

  const openVerify = (id: string) => {
    setSelectedId(id);
    setDetail(null);
    setViewError("");
    setViewPassword("");
    setViewOrderNumber("");
    setViewEmail("");
    setVerifyMode("password");
  };

  async function handleView(id: string) {
    setViewError("");
    setViewLoading(true);
    try {
      const payload: Record<string, string> = { mode: "view", id };
      if (verifyMode === "password") {
        if (!viewPassword) throw new Error("조회 비밀번호를 입력해주세요.");
        payload.password = viewPassword;
      } else {
        if (!viewOrderNumber.trim() || !viewEmail.trim()) {
          throw new Error("주문번호와 이메일을 함께 입력해주세요.");
        }
        payload.orderNumber = viewOrderNumber.trim();
        payload.email = viewEmail.trim();
      }

      const response = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || "본인 확인에 실패했습니다.");
      }

      setDetail(data.inquiry as PublicInquiryDetail);
    } catch (err) {
      setDetail(null);
      setViewError(err instanceof Error ? err.message : "본인 확인 중 오류가 발생했습니다.");
    } finally {
      setViewLoading(false);
    }
  }

  return (
    <div className="w-full">
      <header className="text-center sm:text-left">
        <p className="text-[13px] font-semibold tracking-[0.22em] text-[#d8b46a]">SUPPORT</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          고객 문의
        </h1>
        <p className="mt-4 break-keep text-[15px] leading-7 text-white/70">
          결제·입금, PDF 수령, 서비스 이용, 환불·취소에 대해 문의를 남겨 주세요. 답변이 등록되면
          문의 번호와 조회 비밀번호(또는 주문번호+이메일)로 확인할 수 있습니다.
        </p>
      </header>

      <div className="mt-7 grid grid-cols-2 gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-2">
        <button
          type="button"
          onClick={() => setTab("write")}
          className={`min-h-[48px] rounded-xl px-4 text-[15px] font-bold transition ${
            tab === "write"
              ? "bg-[#d8b46a] text-[#171107]"
              : "text-white/60 hover:bg-white/[0.05]"
          }`}
        >
          문의하기
        </button>
        <button
          type="button"
          onClick={() => setTab("list")}
          className={`min-h-[48px] rounded-xl px-4 text-[15px] font-bold transition ${
            tab === "list"
              ? "bg-[#d8b46a] text-[#171107]"
              : "text-white/60 hover:bg-white/[0.05]"
          }`}
        >
          내 문의 확인 ({inquiries.length})
        </button>
      </div>

      {tab === "write" && (
        <form
          onSubmit={handleSubmit}
          className="mt-6 rounded-[26px] border border-[#d8b46a]/25 bg-white/[0.035] p-5 sm:p-7"
        >
          {successMessage && (
            <div className="mb-5 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-[15px] leading-6 text-emerald-200">
              <p className="font-semibold">{successMessage}</p>
              {createdId && (
                <p className="mt-1">
                  문의 번호: <span className="font-mono font-semibold">{createdId}</span>
                  <br />
                  조회 비밀번호와 함께 보관해 주세요.
                </p>
              )}
              <button
                type="button"
                onClick={() => {
                  setTab("list");
                  setSelectedId(createdId || null);
                }}
                className="mt-3 rounded-xl border border-emerald-300/40 px-3 py-2 text-[15px] font-semibold text-emerald-100 hover:bg-emerald-400/10"
              >
                내 문의 확인으로 이동
              </button>
            </div>
          )}

          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="inq-name" className="mb-2 block text-[15px] font-semibold text-[#ead29a]">
                  작성자 이름 <span className="text-[#d8b46a]">*</span>
                </label>
                <input
                  id="inq-name"
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  maxLength={30}
                  autoComplete="name"
                  placeholder="예: 최지훈"
                  className="min-h-[50px] w-full rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-base text-white outline-none placeholder:text-white/50 focus:border-[#d8b46a]/80"
                />
                <p className="mt-1.5 text-[13px] text-white/60">
                  목록에는 첫 글자 외 마스킹되어 표시됩니다. (예: 최**)
                </p>
              </div>

              <div>
                <label htmlFor="inq-type" className="mb-2 block text-[15px] font-semibold text-[#ead29a]">
                  문의 유형 <span className="text-[#d8b46a]">*</span>
                </label>
                <select
                  id="inq-type"
                  value={type}
                  onChange={(e) => setType(e.target.value as InquiryType)}
                  className="min-h-[50px] w-full rounded-2xl border border-white/10 bg-[#0b111c] px-4 py-3 text-base text-white outline-none focus:border-[#d8b46a]/80"
                >
                  {INQUIRY_TYPES.map((item) => (
                    <option key={item} value={item}>
                      {INQUIRY_TYPE_LABELS[item]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="inq-contact" className="mb-2 block text-[15px] font-semibold text-[#ead29a]">
                  연락처
                </label>
                <input
                  id="inq-contact"
                  type="text"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  maxLength={80}
                  autoComplete="tel"
                  placeholder="휴대폰 번호 (관리자만 확인)"
                  className="min-h-[50px] w-full rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-base text-white outline-none placeholder:text-white/50 focus:border-[#d8b46a]/80"
                />
              </div>

              <div>
                <label htmlFor="inq-email" className="mb-2 block text-[15px] font-semibold text-[#ead29a]">
                  이메일
                </label>
                <input
                  id="inq-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  maxLength={120}
                  autoComplete="email"
                  placeholder="답변 받으실 이메일 (관리자만 확인)"
                  className="min-h-[50px] w-full rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-base text-white outline-none placeholder:text-white/50 focus:border-[#d8b46a]/80"
                />
              </div>
            </div>
            <p className="-mt-1 text-[13px] leading-6 text-white/60">
              연락처·이메일은 관리자만 확인하며 공개 목록에는 표시되지 않습니다. 둘 중 하나 이상을
              입력해 주세요.
            </p>

            <div>
              <label htmlFor="inq-order" className="mb-2 block text-[15px] font-semibold text-[#ead29a]">
                주문번호 <span className="text-white/60">(선택)</span>
              </label>
              <input
                id="inq-order"
                type="text"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                maxLength={40}
                autoComplete="off"
                spellCheck={false}
                placeholder="예: DSA-20261219-ABC123"
                className="min-h-[50px] w-full rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-base tracking-wide text-white outline-none placeholder:text-white/50 focus:border-[#d8b46a]/80"
              />
              <p className="mt-1.5 text-[13px] text-white/60">
                주문번호를 입력해 두면 조회 비밀번호를 잊어도 주문번호+이메일로 확인할 수 있습니다.
              </p>
            </div>

            <div>
              <label htmlFor="inq-title" className="mb-2 block text-[15px] font-semibold text-[#ead29a]">
                제목 <span className="text-[#d8b46a]">*</span>
              </label>
              <input
                id="inq-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                placeholder="문의 제목을 입력해주세요."
                className="min-h-[50px] w-full rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-base text-white outline-none placeholder:text-white/50 focus:border-[#d8b46a]/80"
              />
            </div>

            <div>
              <label htmlFor="inq-content" className="mb-2 block text-[15px] font-semibold text-[#ead29a]">
                문의 내용 <span className="text-[#d8b46a]">*</span>
              </label>
              <textarea
                id="inq-content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={7}
                maxLength={2000}
                placeholder="문의 내용을 자세히 적어주세요."
                className="w-full resize-y rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-base leading-7 text-white outline-none placeholder:text-white/50 focus:border-[#d8b46a]/80"
              />
              <p className="mt-1 text-right text-[13px] text-white/70">{content.length} / 2000</p>
            </div>

            <div>
              <label htmlFor="inq-password" className="mb-2 block text-[15px] font-semibold text-[#ead29a]">
                조회 비밀번호 <span className="text-[#d8b46a]">*</span>
              </label>
              <input
                id="inq-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                maxLength={60}
                autoComplete="new-password"
                placeholder="4자 이상 (문의 확인용, 해시로 안전하게 저장)"
                className="min-h-[50px] w-full rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-base text-white outline-none placeholder:text-white/50 focus:border-[#d8b46a]/80"
              />
            </div>

            {/* honeypot (스팸 방지) */}
            <div className="hidden" aria-hidden="true">
              <label htmlFor="inq-website">website</label>
              <input
                id="inq-website"
                type="text"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
              />
            </div>

            <fieldset>
              <legend className="mb-2 block text-[15px] font-semibold text-[#ead29a]">공개 여부</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3 text-[15px] ${
                    !isPublic
                      ? "border-[#d8b46a]/70 bg-[#d8b46a]/10 text-white"
                      : "border-white/10 bg-white/[0.03] text-white/70"
                  }`}
                >
                  <input
                    type="radio"
                    name="inq-visibility"
                    checked={!isPublic}
                    onChange={() => setIsPublic(false)}
                    className="mt-1"
                  />
                  <span>
                    <span className="block font-semibold">비공개 (추천)</span>
                    <span className="mt-0.5 block text-[13px] leading-6 text-white/65">
                      제목·내용 모두 목록에 노출되지 않습니다.
                    </span>
                  </span>
                </label>
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3 text-[15px] ${
                    isPublic
                      ? "border-[#d8b46a]/70 bg-[#d8b46a]/10 text-white"
                      : "border-white/10 bg-white/[0.03] text-white/70"
                  }`}
                >
                  <input
                    type="radio"
                    name="inq-visibility"
                    checked={isPublic}
                    onChange={() => setIsPublic(true)}
                    className="mt-1"
                  />
                  <span>
                    <span className="block font-semibold">공개</span>
                    <span className="mt-0.5 block text-[13px] leading-6 text-white/65">
                      제목이 목록에 표시됩니다. 원문·답변은 본인 확인 후 열람합니다.
                    </span>
                  </span>
                </label>
              </div>
            </fieldset>
          </div>

          {formError && (
            <div className="mt-5 rounded-2xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-[15px] font-semibold text-red-200">
              {formError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-6 min-h-[54px] w-full touch-manipulation rounded-2xl bg-gradient-to-r from-[#c79b43] via-[#f0d18a] to-[#c79b43] px-5 py-4 text-base font-bold text-[#171107] shadow-[0_12px_35px_rgba(199,155,67,0.18)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "접수 중..." : "문의 접수하기"}
          </button>

          <p className="mt-3 text-center text-[13px] leading-6 text-white/60">
            문의와 관련된 주문 확인을 위해 주문번호를 함께 남겨 주시면 더 빠르게 도와드릴 수 있습니다.
          </p>
        </form>
      )}

      {tab === "list" && (
        <div className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[15px] text-white/70">
              본인 글은 조회 비밀번호(또는 주문번호+이메일)로 확인 후 열람할 수 있습니다.
            </p>
            <button
              type="button"
              onClick={() => void refreshList()}
              disabled={listLoading}
              className="rounded-full border border-white/15 px-3 py-1.5 text-[13px] font-semibold text-white/60 hover:border-[#d8b46a]/50 hover:text-[#e7c982] disabled:opacity-50"
            >
              {listLoading ? "새로고침 중..." : "새로고침"}
            </button>
          </div>

          {listError && (
            <div className="mb-4 rounded-2xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-[15px] text-red-200">
              {listError}
            </div>
          )}

          {inquiries.length === 0 ? (
            <div className="rounded-[26px] border border-white/[0.07] bg-white/[0.03] px-5 py-10 text-center">
              <p className="text-[15px] font-semibold text-white/70">아직 접수된 문의가 없습니다.</p>
              <p className="mt-2 text-[15px] text-white/65">
                궁금한 점이 있으면 위의 &lsquo;문의하기&rsquo;에서 문의를 남겨 주세요.
              </p>
              <button
                type="button"
                onClick={() => setTab("write")}
                className="mt-4 rounded-full bg-[#d8b46a] px-5 py-2.5 text-[15px] font-bold text-[#171107]"
              >
                문의하기
              </button>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {inquiries.map((item) => {
                const isSelected = selectedId === item.id;
                return (
                  <li
                    key={item.id}
                    className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4"
                  >
                    <button
                      type="button"
                      onClick={() => openVerify(item.id)}
                      className="flex w-full items-start justify-between gap-3 text-left"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[13px]">
                          <span className="rounded-full border border-[#d8b46a]/35 px-2 py-0.5 font-semibold text-[#e7c982]">
                            {item.typeLabel}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 font-semibold ${
                              item.status === "answered"
                                ? "bg-emerald-400/15 text-emerald-200"
                                : "bg-white/[0.06] text-white/75"
                            }`}
                          >
                            {item.statusLabel}
                          </span>
                          {!item.isPublic && (
                            <span className="text-white/65">🔒 비밀글</span>
                          )}
                        </div>
                        <p className="mt-2 truncate text-[15px] font-semibold text-white/85">
                          {item.isPublic && item.title ? item.title : "비밀 문의입니다."}
                        </p>
                        <p className="mt-1 text-[13px] text-white/65">
                          {item.maskedName} · {formatKst(item.createdAt)} ·{" "}
                          <span className="font-mono">{item.id}</span>
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full border border-white/15 px-3 py-1.5 text-[13px] font-semibold text-white/60">
                        {isSelected ? "선택됨" : "확인"}
                      </span>
                    </button>

                    {isSelected && (
                      <div className="mt-4 border-t border-white/[0.07] pt-4">
                        {detail ? (
                          <div>
                            <div className="rounded-2xl border border-white/[0.08] bg-[#070d17]/70 p-4">
                              <p className="text-[13px] text-white/65">
                                {detail.typeLabel} · {detail.maskedName} ·{" "}
                                {formatKst(detail.createdAt)}
                                {detail.orderNumber ? ` · 주문번호 ${detail.orderNumber}` : ""}
                              </p>
                              <h3 className="mt-2 text-base font-semibold text-white">
                                {detail.title}
                              </h3>
                              <p className="mt-3 whitespace-pre-wrap break-words text-[15px] leading-7 text-white/70">
                                {detail.content}
                              </p>
                            </div>

                            <div className="mt-3 rounded-2xl border border-[#d8b46a]/25 bg-[#d8b46a]/[0.06] p-4">
                              <p className="text-[15px] font-semibold text-[#ead29a]">
                                관리자 답변{" "}
                                <span className="ml-1 font-normal text-white/65">
                                  ({detail.statusLabel}
                                  {detail.answeredAt ? ` · ${formatKst(detail.answeredAt)}` : ""})
                                </span>
                              </p>
                              {detail.answer ? (
                                <p className="mt-2 whitespace-pre-wrap break-words text-[15px] leading-7 text-white/80">
                                  {detail.answer}
                                </p>
                              ) : (
                                <p className="mt-2 text-[15px] text-white/70">
                                  아직 답변이 등록되지 않았습니다. 답변이 등록되면 이곳에서 확인할 수
                                  있습니다.
                                </p>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setDetail(null);
                                setSelectedId(null);
                              }}
                              className="mt-3 rounded-xl border border-white/15 px-4 py-2 text-[15px] font-semibold text-white/60 hover:border-[#d8b46a]/50"
                            >
                              닫기
                            </button>
                          </div>
                        ) : (
                          <div>
                            <div className="mb-3 flex gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setVerifyMode("password");
                                  setViewError("");
                                }}
                                className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${
                                  verifyMode === "password"
                                    ? "bg-[#d8b46a] text-[#171107]"
                                    : "border border-white/15 text-white/60"
                                }`}
                              >
                                조회 비밀번호
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setVerifyMode("order");
                                  setViewError("");
                                }}
                                className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${
                                  verifyMode === "order"
                                    ? "bg-[#d8b46a] text-[#171107]"
                                    : "border border-white/15 text-white/60"
                                }`}
                              >
                                주문번호 + 이메일
                              </button>
                            </div>

                            {verifyMode === "password" ? (
                              <div>
                                <label
                                  htmlFor={`view-pw-${item.id}`}
                                  className="mb-1.5 block text-[13px] font-semibold text-[#ead29a]"
                                >
                                  조회 비밀번호
                                </label>
                                <input
                                  id={`view-pw-${item.id}`}
                                  type="password"
                                  value={viewPassword}
                                  onChange={(e) => setViewPassword(e.target.value)}
                                  autoComplete="off"
                                  placeholder="문의 접수 시 설정한 비밀번호"
                                  className="min-h-[48px] w-full rounded-xl border border-white/10 bg-white/[0.055] px-4 py-3 text-[15px] text-white outline-none placeholder:text-white/50 focus:border-[#d8b46a]/80"
                                />
                              </div>
                            ) : (
                              <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                  <label
                                    htmlFor={`view-on-${item.id}`}
                                    className="mb-1.5 block text-[13px] font-semibold text-[#ead29a]"
                                  >
                                    주문번호
                                  </label>
                                  <input
                                    id={`view-on-${item.id}`}
                                    type="text"
                                    value={viewOrderNumber}
                                    onChange={(e) => setViewOrderNumber(e.target.value)}
                                    autoComplete="off"
                                    placeholder="DSA-..."
                                    className="min-h-[48px] w-full rounded-xl border border-white/10 bg-white/[0.055] px-4 py-3 text-[15px] text-white outline-none placeholder:text-white/50 focus:border-[#d8b46a]/80"
                                  />
                                </div>
                                <div>
                                  <label
                                    htmlFor={`view-em-${item.id}`}
                                    className="mb-1.5 block text-[13px] font-semibold text-[#ead29a]"
                                  >
                                    주문 시 이메일
                                  </label>
                                  <input
                                    id={`view-em-${item.id}`}
                                    type="email"
                                    value={viewEmail}
                                    onChange={(e) => setViewEmail(e.target.value)}
                                    autoComplete="off"
                                    placeholder="이메일"
                                    className="min-h-[48px] w-full rounded-xl border border-white/10 bg-white/[0.055] px-4 py-3 text-[15px] text-white outline-none placeholder:text-white/50 focus:border-[#d8b46a]/80"
                                  />
                                </div>
                              </div>
                            )}

                            {viewError && (
                              <p className="mt-3 rounded-xl border border-red-400/30 bg-red-400/10 px-3 py-2 text-[15px] font-semibold text-red-200">
                                {viewError}
                              </p>
                            )}

                            <div className="mt-3 flex gap-2">
                              <button
                                type="button"
                                onClick={() => void handleView(item.id)}
                                disabled={viewLoading}
                                className="min-h-[46px] flex-1 rounded-xl bg-[#d8b46a] px-4 text-[15px] font-bold text-[#171107] transition hover:brightness-105 disabled:opacity-60"
                              >
                                {viewLoading ? "확인 중..." : "본인 확인 후 열람"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setSelectedId(null)}
                                className="rounded-xl border border-white/15 px-4 text-[15px] font-semibold text-white/70"
                              >
                                취소
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <p className="mt-5 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4 text-[13px] leading-6 text-white/65">
            · 비공개 문의는 제목·원문·답변 모두 공개 목록에 표시되지 않습니다.
            <br />
            · 연락처·이메일은 관리자만 확인하며, 본인 확인 전에는 서버에서 원문을 내려주지 않습니다.
            <br />
            · 비밀번호를 잊으신 경우 주문번호+이메일로 확인하거나, 새 문의를 남겨 주세요.
          </p>
        </div>
      )}

      <div className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[15px] text-white/65">
        <Link href="/" className="hover:text-[#d8b46a]">
          ← 홈으로
        </Link>
        <Link href="/orders" className="hover:text-[#d8b46a]">
          내 주문조회
        </Link>
        <Link href="/refund" className="hover:text-[#d8b46a]">
          환불정책
        </Link>
      </div>
    </div>
  );
}

// 마스킹 예시가 다른 곳에서도 재사용될 수 있도록 이름 내보내기 (사용되지 않아도 빌드에 영향 없음)
export { maskNameFirst };
