"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { SiteBanner } from "@/lib/site-types";
import { formatKstDate } from "@/lib/download-policy";

const LAST_ORDER_STORAGE_KEY = "ai_saju_last_order_v1";
const RECENT_ORDERS_STORAGE_KEY = "ai_saju_recent_orders_v1";
const MAX_RECENT_ORDERS = 5;

type LookupValidation = {
  ok: boolean;
  checkedAt: string;
  pageCount: number;
  issueCount: number;
  issues: string[];
};

type LookupResult = {
  ok: true;
  orderNumber: string;
  status: "awaiting_deposit" | "deposit_confirmed" | "delivered";
  statusLabel: string;
  stage: 1 | 2 | 3;
  productId: string;
  productName: string;
  amount: number;
  createdAt: string;
  depositConfirmedAt: string | null;
  analysisGeneratedAt: string | null;
  emailSentAt: string | null;
  deliveredAt: string | null;
  receiptEmailSentAt: string | null;
  customerNameMasked: string;
  validation: LookupValidation | null;
  reportReady: boolean;
  canDownloadPdf: boolean;
  downloadExpiresAt?: string;
  downloadExpired?: boolean;
  downloadDaysRemaining?: number;
  emailed: boolean;
  analysis: string | null;
  fourPillars: { year: string; month: string; day: string; time: string } | null;
  fiveElements: {
    wood: number;
    fire: number;
    earth: number;
    metal: number;
    water: number;
  } | null;
};

type RecentOrder = {
  orderNumber: string;
  productName?: string;
  createdAt?: string;
};

type StepState = "done" | "active" | "pending" | "warning";

async function readJson(response: Response): Promise<Record<string, unknown>> {
  const raw = await response.text();
  if (!raw.trim()) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function formatPrice(amount: number) {
  return `${(Number(amount) || 0).toLocaleString("ko-KR")}원`;
}

function formatDateTime(iso: string | null | undefined) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function loadRecentOrders(): RecentOrder[] {
  const merged: RecentOrder[] = [];
  const seen = new Set<string>();

  const push = (item: RecentOrder) => {
    const orderNumber = (item.orderNumber || "").trim();
    if (!orderNumber || seen.has(orderNumber)) return;
    seen.add(orderNumber);
    merged.push({ ...item, orderNumber });
  };

  try {
    const raw = localStorage.getItem(RECENT_ORDERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as RecentOrder[];
      if (Array.isArray(parsed)) {
        parsed.forEach((item) => {
          if (item && typeof item.orderNumber === "string") push(item);
        });
      }
    }
  } catch (error) {
    console.error("recent orders read error", error);
  }

  // 예전 버전에서 저장한 최근 주문 1건도 함께 보여줍니다.
  try {
    const last = localStorage.getItem(LAST_ORDER_STORAGE_KEY);
    if (last) {
      const parsed = JSON.parse(last) as {
        orderNumber?: string;
        productName?: string;
        createdAt?: string;
      };
      if (parsed?.orderNumber) {
        push({
          orderNumber: parsed.orderNumber,
          productName: parsed.productName,
          createdAt: parsed.createdAt,
        });
      }
    }
  } catch (error) {
    console.error("last order read error", error);
  }

  return merged.slice(0, MAX_RECENT_ORDERS);
}

function saveRecentOrder(item: RecentOrder) {
  try {
    const existing = loadRecentOrders();
    const next = [
      item,
      ...existing.filter((entry) => entry.orderNumber !== item.orderNumber),
    ].slice(0, MAX_RECENT_ORDERS);
    localStorage.setItem(RECENT_ORDERS_STORAGE_KEY, JSON.stringify(next));
  } catch (error) {
    console.error("recent order save error", error);
  }
}

function StepBadge({ state, no }: { state: StepState; no: number }) {
  const style =
    state === "done"
      ? "border-emerald-400/50 bg-emerald-400/10 text-emerald-300"
      : state === "active"
        ? "border-[#d8b46a] bg-[#d8b46a]/15 text-[#f0d18a]"
        : state === "warning"
          ? "border-amber-400/60 bg-amber-400/10 text-amber-300"
          : "border-white/10 bg-white/[0.03] text-white/60";

  return (
    <span
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[15px] font-bold ${style}`}
    >
      {state === "done" ? "✓" : no}
    </span>
  );
}

function AnalysisBody({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);

  return (
    <div className="space-y-2">
      {lines.map((line, index) => {
        const trimmed = line.trim();
        if (!trimmed) return null;

        const heading = trimmed.match(/^(?:#{1,6}\s*)?(\d{1,2})\s*[.)]\s*(.+)$/);
        if (heading) {
          return (
            <h3
              key={index}
              className="!mt-6 border-l-2 border-[#d8b46a]/60 pl-3 text-base font-semibold leading-7 text-[#f0d18a] first:!mt-0"
            >
              {trimmed.replace(/^#+\s*/, "").replace(/\*\*/g, "")}
            </h3>
          );
        }

        return (
          <p
            key={index}
            className="whitespace-pre-wrap text-[13px] leading-7 text-white/70 sm:text-[15px]"
          >
            {trimmed.replace(/\*\*/g, "")}
          </p>
        );
      })}
    </div>
  );
}

export default function OrdersClient({
  siteTitle,
  banner,
}: {
  siteTitle: string;
  banner: SiteBanner;
}) {
  const [orderNumber, setOrderNumber] = useState("");
  const [contact, setContact] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<LookupResult | null>(null);
  const [verifiedQuery, setVerifiedQuery] = useState<{
    orderNumber: string;
    contact: string;
  } | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [recentOrders, setRecentOrders] = useState<RecentOrder[]>([]);
  const [copied, setCopied] = useState(false);

  const resultRef = useRef<HTMLDivElement | null>(null);
  const contactRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const recent = loadRecentOrders();
    // localStorage·URL 쿼리는 서버에서 읽을 수 없어 마운트 후 한 번만 반영합니다.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRecentOrders(recent);

    try {
      const params = new URLSearchParams(window.location.search);
      const fromQuery = (params.get("orderNumber") || "").trim();
      const prefill = fromQuery || recent[0]?.orderNumber || "";
      if (prefill) {
        setOrderNumber(prefill.toUpperCase());
      }
    } catch (error) {
      console.error("orders page prefill error", error);
    }
  }, []);

  const copyOrderNumber = async (value: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const area = document.createElement("textarea");
        area.value = value;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        document.body.removeChild(area);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error("copy error", error);
    }
  };

  const applyRecentOrder = (item: RecentOrder) => {
    setOrderNumber(item.orderNumber);
    setError("");
    setResult(null);
    setVerifiedQuery(null);
    setPdfError("");
    contactRef.current?.focus();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;

    const trimmedOrderNumber = orderNumber.trim().toUpperCase();
    const trimmedContact = contact.trim();

    if (!trimmedOrderNumber) {
      setError("주문번호를 입력해주세요.");
      return;
    }
    if (!trimmedContact) {
      setError("주문 시 입력한 연락처(휴대폰 번호 또는 이메일)를 입력해주세요.");
      return;
    }

    setError("");
    setPdfError("");
    setLoading(true);
    setResult(null);
    setVerifiedQuery(null);

    try {
      const response = await fetch("/api/order/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber: trimmedOrderNumber,
          contact: trimmedContact,
        }),
      });

      const data = await readJson(response);

      if (!response.ok || data.ok !== true) {
        throw new Error(
          typeof data.error === "string"
            ? data.error
            : response.status === 429
              ? "조회 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요."
              : `주문 조회에 실패했습니다. (${response.status})`
        );
      }

      const lookup = data as unknown as LookupResult;
      setResult(lookup);
      setOrderNumber(lookup.orderNumber);
      setVerifiedQuery({
        orderNumber: lookup.orderNumber,
        contact: trimmedContact,
      });

      const recentItem: RecentOrder = {
        orderNumber: lookup.orderNumber,
        productName: lookup.productName,
        createdAt: lookup.createdAt,
      };
      saveRecentOrder(recentItem);
      setRecentOrders(loadRecentOrders());

      window.setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
    } catch (err) {
      console.error("order lookup error", err);
      setError(
        err instanceof Error
          ? err.message
          : "주문 조회 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!result || !verifiedQuery || pdfLoading) return;

    setPdfError("");
    setPdfLoading(true);

    try {
      const response = await fetch("/api/order/lookup/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(verifiedQuery),
      });

      const contentType = response.headers.get("content-type") || "";

      if (!response.ok || !contentType.includes("application/pdf")) {
        const data = await readJson(response);
        throw new Error(
          typeof data.error === "string"
            ? data.error
            : `PDF 다운로드에 실패했습니다. (${response.status})`
        );
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `AI사주_${result.orderNumber}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (err) {
      console.error("order lookup pdf error", err);
      setPdfError(
        err instanceof Error
          ? err.message
          : "PDF 다운로드 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요."
      );
    } finally {
      setPdfLoading(false);
    }
  };

  const depositDone = result ? result.status !== "awaiting_deposit" : false;
  const validationFailed = Boolean(result?.validation && !result.validation.ok);
  const reportDone = Boolean(
    result && (result.reportReady || result.status === "delivered")
  );

  const step1State: StepState = depositDone ? "done" : "active";
  const step2State: StepState = reportDone
    ? "done"
    : !depositDone
      ? "pending"
      : validationFailed
        ? "warning"
        : "active";
  const step3State: StepState = reportDone ? "done" : "pending";

  const fiveElementRows = result?.fiveElements
    ? [
        ["목(木)", result.fiveElements.wood],
        ["화(火)", result.fiveElements.fire],
        ["토(土)", result.fiveElements.earth],
        ["금(金)", result.fiveElements.metal],
        ["수(水)", result.fiveElements.water],
      ]
    : [];
  const fiveElementTotal = fiveElementRows.reduce(
    (sum, [, value]) => sum + (Number(value) || 0),
    0
  );

  return (
    <main className="min-h-screen bg-[#070b13] text-white">
      {banner.enabled && banner.text && (
        <div className="relative z-30 border-b border-[#d8b46a]/30 bg-[#1a1408] px-4 py-2.5 text-center">
          {banner.link ? (
            <a
              href={banner.link}
              target="_blank"
              rel="noreferrer"
              className="text-[13px] font-semibold leading-6 text-[#f0d18a] underline decoration-[#d8b46a]/40 underline-offset-2"
            >
              {banner.text}
            </a>
          ) : (
            <p className="text-[13px] font-semibold leading-6 text-[#f0d18a]">
              {banner.text}
            </p>
          )}
        </div>
      )}

      <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-5 py-6 sm:px-6">
        <Link
          href="/"
          className="group flex items-center gap-3"
          aria-label={`${siteTitle} 홈`}
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d8b46a]/60 bg-[#0b1019]/70 text-base text-[#e7c982] transition group-hover:border-[#e7c982]">
            ☯
          </span>
          <span className="text-lg font-semibold tracking-[0.12em] text-[#ead29a] sm:text-xl">
            {siteTitle}
          </span>
        </Link>

              <div className="flex items-center gap-2">
              <Link
                href="/support"
                className="rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-[15px] font-semibold text-white/70 transition hover:border-[#d8b46a]/50 hover:text-[#e7c982]"
              >
                고객 문의
              </Link>
              <Link
                href="/"
                className="rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-[15px] font-semibold text-white/70 transition hover:border-[#d8b46a]/50 hover:text-[#e7c982]"
              >
                사주 보기
              </Link>
              </div>
      </header>

      <div className="mx-auto w-full max-w-2xl px-5 pb-20 sm:px-6">
        <div className="mb-7 text-center">
          <p className="text-[15px] font-semibold tracking-[0.22em] text-[#d8b46a]">
            MY ORDER
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            내 주문조회 · PDF 다시보기
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-[15px] leading-7 text-white/70">
            로그인 없이 주문번호와 주문 시 입력한 연락처(휴대폰 번호 또는 이메일)만으로
            진행 상황을 확인할 수 있습니다. 제작·검증이 끝난 리포트는 아래에서 바로
            읽거나 PDF로 다시 다운로드할 수 있습니다.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-[26px] border border-[#d8b46a]/25 bg-white/[0.035] p-5 sm:p-6"
        >
          <div className="space-y-4">
            <div>
              <label
                htmlFor="lookup-order-number"
                className="mb-2 block text-[15px] font-semibold text-[#ead29a]"
              >
                주문번호
              </label>
              <input
                id="lookup-order-number"
                type="text"
                value={orderNumber}
                onChange={(event) => setOrderNumber(event.target.value)}
                placeholder="예: DSA-20261219-ABC123"
                autoComplete="off"
                spellCheck={false}
                className="w-full min-h-[52px] rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3.5 text-base tracking-wide text-white outline-none placeholder:text-white/50 focus:border-[#d8b46a]/80 focus:bg-white/[0.08]"
              />
            </div>

            <div>
              <label
                htmlFor="lookup-contact"
                className="mb-2 block text-[15px] font-semibold text-[#ead29a]"
              >
                연락처 (휴대폰 번호 또는 이메일)
              </label>
              <input
                id="lookup-contact"
                ref={contactRef}
                type="text"
                value={contact}
                onChange={(event) => setContact(event.target.value)}
                placeholder="주문 시 입력한 휴대폰 번호 또는 이메일"
                autoComplete="off"
                className="w-full min-h-[52px] rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3.5 text-base text-white outline-none placeholder:text-white/50 focus:border-[#d8b46a]/80 focus:bg-white/[0.08]"
              />
              <p className="mt-2 text-[13px] leading-6 text-white/60">
                휴대폰 번호는 숫자만 같으면 조회됩니다. (예: 010-1234-5678 / 01012345678)
                <br />
                이메일은 주문 시 입력한 주소와 같아야 합니다.
              </p>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-red-400/30 bg-red-400/[0.08] px-4 py-3 text-[15px] leading-6 text-red-200"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-5 min-h-[54px] w-full touch-manipulation rounded-2xl bg-gradient-to-r from-[#c79b43] via-[#f0d18a] to-[#c79b43] px-5 py-4 text-base font-bold text-[#171107] shadow-[0_12px_35px_rgba(199,155,67,0.18)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "주문 정보를 확인하고 있습니다..." : "내 주문 조회하기"}
          </button>
        </form>

        {recentOrders.length > 0 && (
          <div className="mt-4 rounded-[22px] border border-white/[0.07] bg-white/[0.025] p-4 sm:p-5">
            <p className="text-[13px] font-semibold tracking-[0.16em] text-[#d8b46a]">
              이 기기에 저장된 최근 주문번호
            </p>
            <p className="mt-1 text-[13px] leading-6 text-white/60">
              같은 브라우저에서 주문하면 주문번호만 이 기기에 저장됩니다. 연락처는 저장하지 않습니다.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {recentOrders.map((item) => (
                <button
                  key={item.orderNumber}
                  type="button"
                  onClick={() => applyRecentOrder(item)}
                  className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-left text-[13px] text-white/70 transition hover:border-[#d8b46a]/50 hover:text-[#e7c982]"
                >
                  <span className="block font-semibold tracking-wide">
                    {item.orderNumber}
                  </span>
                  {(item.productName || item.createdAt) && (
                    <span className="mt-0.5 block text-[13px] text-white/60">
                      {[item.productName, formatDateTime(item.createdAt)]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {result && (
          <div ref={resultRef} className="mt-7 space-y-4 scroll-mt-6">
            {/* 주문 요약 */}
            <div className="rounded-[26px] border border-[#d8b46a]/25 bg-white/[0.035] p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.07] pb-4">
                <div>
                  <p className="text-[13px] tracking-[0.18em] text-[#d8b46a]">
                    주문번호
                  </p>
                  <p className="mt-1 text-lg font-bold tracking-wide text-white">
                    {result.orderNumber}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full border px-3 py-1.5 text-[13px] font-semibold ${
                      result.status === "delivered"
                        ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
                        : result.status === "deposit_confirmed"
                          ? "border-[#d8b46a]/40 bg-[#d8b46a]/10 text-[#f0d18a]"
                          : "border-white/15 bg-white/[0.04] text-white/60"
                    }`}
                  >
                    {result.statusLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyOrderNumber(result.orderNumber)}
                    className="min-h-[36px] rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[13px] font-semibold text-white/60 transition hover:border-[#d8b46a]/40 hover:text-[#e7c982]"
                  >
                    {copied ? "✓ 복사됨" : "복사"}
                  </button>
                </div>
              </div>

              <div className="mt-4 space-y-2.5 text-[15px]">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[15px] text-white/65">상품</span>
                  <span className="font-semibold text-white">
                    {result.productName}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[15px] text-white/65">금액</span>
                  <span className="font-bold text-[#f0d18a]">
                    {formatPrice(result.amount)}
                  </span>
                </div>
                {result.customerNameMasked && (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[15px] text-white/65">주문자</span>
                    <span className="font-semibold text-white">
                      {result.customerNameMasked}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[15px] text-white/65">주문 일시</span>
                  <span className="text-white/70">
                    {formatDateTime(result.createdAt)}
                  </span>
                </div>
              </div>
            </div>

            {/* 진행 단계 */}
            <div className="rounded-[26px] border border-[#d8b46a]/25 bg-white/[0.035] p-5 sm:p-6">
              <p className="text-[15px] font-semibold text-[#e7c982]">
                진행 상황
              </p>

              <ol className="mt-4 space-y-4">
                <li className="flex gap-3">
                  <StepBadge state={step1State} no={1} />
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-white">
                      ① 입금 확인 대기
                      {depositDone && (
                        <span className="ml-2 text-[13px] font-medium text-emerald-300">
                          확인 완료
                        </span>
                      )}
                    </p>
                    <p className="mt-1 text-[13px] leading-6 text-white/70">
                      {depositDone
                        ? `입금이 확인되었습니다.${
                            result.depositConfirmedAt
                              ? ` (${formatDateTime(result.depositConfirmedAt)})`
                              : ""
                          }`
                        : "입금자명과 주문번호를 확인하면 바로 제작이 시작됩니다. (보통 10~30분 이내, 영업시간 외에는 다음 날 오전)"}
                    </p>
                  </div>
                </li>

                <li className="flex gap-3">
                  <StepBadge state={step2State} no={2} />
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-white">
                      ② 사주 원국 PDF 제작 · 오류 검증
                      {step2State === "done" && (
                        <span className="ml-2 text-[13px] font-medium text-emerald-300">
                          통과
                        </span>
                      )}
                      {step2State === "warning" && (
                        <span className="ml-2 text-[13px] font-medium text-amber-300">
                          재제작 중
                        </span>
                      )}
                    </p>
                    <p className="mt-1 text-[13px] leading-6 text-white/70">
                      {step2State === "done"
                        ? `사주 원국(연주·월주·일주·시주)과 오행을 기점으로 상세 PDF를 제작하고 오류 검증을 통과했습니다.${
                            result.validation
                              ? ` (${result.validation.pageCount}쪽 · 검증 ${formatDateTime(result.validation.checkedAt)})`
                              : ""
                          }`
                        : step2State === "warning"
                          ? "생성된 리포트에서 보완할 항목이 발견되어 다시 제작 중입니다. 검증을 통과하면 본문과 PDF가 공개됩니다."
                          : step2State === "active"
                            ? "원국 기점 상세 리포트를 제작하고 자동 오류 검증을 진행하고 있습니다."
                            : "입금 확인 후 사주 원국 기점 상세 PDF를 제작하고 자동 오류 검증을 거칩니다."}
                    </p>
                  </div>
                </li>

                <li className="flex gap-3">
                  <StepBadge state={step3State} no={3} />
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-white">
                      ③ 이메일 발송 · PDF 다시보기
                      {reportDone && (
                        <span className="ml-2 text-[13px] font-medium text-emerald-300">
                          {result.analysis ? "다운로드 가능" : "발송 완료"}
                        </span>
                      )}
                    </p>
                    <p className="mt-1 text-[13px] leading-6 text-white/70">
                      {step3State === "done"
                        ? result.analysis
                          ? result.emailed
                            ? `입력하신 이메일로 PDF 발송이 완료되었습니다.${
                                result.emailSentAt
                                  ? ` (${formatDateTime(result.emailSentAt)})`
                                  : ""
                              } 아래에서 웹으로 바로 읽거나 PDF로 다시 다운로드할 수 있습니다.`
                            : "리포트가 준비되었습니다. 아래에서 웹으로 바로 읽거나 PDF로 다시 다운로드할 수 있습니다."
                          : "발송 완료 처리된 주문입니다. 리포트 파일은 주문 시 입력하신 이메일을 확인해 주세요."
                        : "검증을 통과하면 입력하신 이메일로 PDF를 보내드리고, 이 화면에서도 바로 읽거나 다시 다운로드할 수 있습니다."}
                    </p>
                  </div>
                </li>
              </ol>

              {result.validation && (
                <div
                  className={`mt-5 rounded-xl border p-4 ${
                    result.validation.ok
                      ? "border-emerald-400/25 bg-emerald-400/[0.05]"
                      : "border-amber-400/30 bg-amber-400/[0.06]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[15px] font-semibold text-white">
                      오류 검증 상태
                    </p>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[13px] font-bold ${
                        result.validation.ok
                          ? "bg-emerald-400/15 text-emerald-300"
                          : "bg-amber-400/15 text-amber-300"
                      }`}
                    >
                      {result.validation.ok
                        ? "검증 통과"
                        : `보완 ${result.validation.issueCount}건`}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[13px] leading-6 text-white/70">
                    {result.validation.pageCount}쪽 · 확인 시각{" "}
                    {formatDateTime(result.validation.checkedAt)}
                  </p>
                  {!result.validation.ok &&
                    result.validation.issues.length > 0 && (
                      <ul className="mt-2 space-y-1 text-[13px] leading-6 text-amber-200/80">
                        {result.validation.issues.map((issue, index) => (
                          <li key={index}>· {issue}</li>
                        ))}
                      </ul>
                    )}
                </div>
              )}
            </div>

            {/* 완성된 리포트 */}
            {result.analysis && (
              <div className="rounded-[26px] border border-[#d8b46a]/30 bg-white/[0.04] p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[13px] tracking-[0.18em] text-[#d8b46a]">
                      REPORT
                    </p>
                    <h2 className="mt-1 text-xl font-semibold text-white">
                      {result.productName} 리포트
                    </h2>
                  </div>
                  {result.canDownloadPdf && (
                    <button
                      type="button"
                      onClick={handleDownloadPdf}
                      disabled={pdfLoading}
                      className="min-h-[46px] touch-manipulation rounded-2xl border border-[#d8b46a]/50 bg-[#d8b46a]/10 px-5 py-3 text-[15px] font-bold text-[#f0d18a] transition hover:bg-[#d8b46a]/20 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {pdfLoading
                        ? "PDF 준비 중..."
                        : "PDF 다시 다운로드"}
                    </button>
                  )}
                </div>

                {pdfError && (
                  <p
                    role="alert"
                    className="mt-3 rounded-xl border border-red-400/30 bg-red-400/[0.08] px-4 py-3 text-[15px] leading-6 text-red-200"
                  >
                    {pdfError}
                  </p>
                )}

                {result.fourPillars && (
                  <div className="mt-5 rounded-2xl border border-white/[0.07] bg-[#0a1019] p-4">
                    <p className="text-[15px] font-semibold text-[#e7c982]">
                      사주 원국 요약
                    </p>
                    <div className="mt-3 grid grid-cols-4 gap-2">
                      {(
                        [
                          ["연주", result.fourPillars.year],
                          ["월주", result.fourPillars.month],
                          ["일주", result.fourPillars.day],
                          ["시주", result.fourPillars.time],
                        ] as const
                      ).map(([label, value]) => (
                        <div
                          key={label}
                          className="rounded-xl border border-white/[0.07] bg-white/[0.03] px-2 py-3 text-center"
                        >
                          <p className="text-[13px] text-white/65">{label}</p>
                          <p className="mt-1 text-base font-bold tracking-wide text-[#f0d18a]">
                            {value || "-"}
                          </p>
                        </div>
                      ))}
                    </div>

                    {fiveElementRows.length > 0 && fiveElementTotal > 0 && (
                      <div className="mt-4 space-y-2">
                        {fiveElementRows.map(([label, value]) => (
                          <div key={String(label)} className="flex items-center gap-2">
                            <span className="w-14 shrink-0 text-[13px] text-white/75">
                              {label}
                            </span>
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-[#c79b43] to-[#f0d18a]"
                                style={{
                                  width: `${Math.round(
                                    ((Number(value) || 0) / fiveElementTotal) * 100
                                  )}%`,
                                }}
                              />
                            </div>
                            <span className="w-6 shrink-0 text-right text-[13px] text-white/70">
                              {value}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-5 rounded-2xl border border-white/[0.07] bg-[#0a1019] p-4 sm:p-5">
                  <AnalysisBody text={result.analysis} />
                </div>

                {result.canDownloadPdf && (
                  <div className="mt-4">
                    <p className="mb-2 text-center text-[15px] font-semibold text-[#e7c982]">
                      다운로드 가능: ~{formatKstDate(result.downloadExpiresAt)}
                      {typeof result.downloadDaysRemaining === "number"
                        ? ` (D-${result.downloadDaysRemaining})`
                        : ""}
                    </p>
                    <button
                      type="button"
                      onClick={handleDownloadPdf}
                      disabled={pdfLoading}
                      className="min-h-[54px] w-full touch-manipulation rounded-2xl bg-gradient-to-r from-[#c79b43] via-[#f0d18a] to-[#c79b43] px-5 py-4 text-base font-bold text-[#171107] shadow-[0_12px_35px_rgba(199,155,67,0.18)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {pdfLoading
                        ? "PDF를 준비하고 있습니다..."
                        : "PDF 다시 다운로드"}
                    </button>
                  </div>
                )}
                {result.reportReady && result.downloadExpired && (
                  <div className="mt-4 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-center">
                    <p className="text-[15px] font-bold text-amber-200">다운로드 기한이 지났습니다</p>
                    <p className="mt-1 text-[15px] leading-6 text-white/75">
                      다운로드 기한(~{formatKstDate(result.downloadExpiresAt)})이 지나 PDF를 다시 받을 수 없습니다.
                      재발급이 필요하시면 고객 문의로 요청해 주세요.
                    </p>
                    <Link
                      href="/support"
                      className="mt-3 inline-block rounded-xl border border-[#d8b46a]/50 px-4 py-2 text-[15px] font-semibold text-[#e7c982]"
                    >
                      고객 문의로 재발급 요청
                    </Link>
                  </div>
                )}

                <p className="mt-3 text-[13px] leading-6 text-white/60">
                  이 리포트는 주문하신 사주 원국을 기점으로 제작·검증된 결과입니다.
                  결과는 참고·오락 목적의 콘텐츠이며 중요한 의사결정을 대신하지 않습니다.
                </p>
              </div>
            )}

            {!result.analysis && result.status === "delivered" && (
              <div className="rounded-[26px] border border-white/[0.07] bg-white/[0.025] p-5 text-center text-[15px] leading-6 text-white/70">
                발송 완료된 주문입니다. 리포트 파일은 주문 시 입력하신 이메일을 확인해 주세요.
              </div>
            )}

            <div className="grid gap-2.5 sm:grid-cols-2">
              <Link
                href="/"
                className="rounded-2xl border border-white/10 bg-white/[0.035] px-5 py-4 text-center font-bold text-white/75 transition hover:border-[#d8b46a]/30 hover:bg-white/[0.06]"
              >
                홈으로
              </Link>
              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  setVerifiedQuery(null);
                  setPdfError("");
                  setOrderNumber("");
                  setContact("");
                  contactRef.current?.focus();
                }}
                className="rounded-2xl border border-[#d8b46a]/40 bg-[#d8b46a]/10 px-5 py-4 font-bold text-[#e7c982] transition hover:bg-[#d8b46a]/15"
              >
                다른 주문 조회
              </button>
            </div>
          </div>
        )}

        <div className="mt-8 rounded-[22px] border border-white/[0.06] bg-white/[0.02] p-5 text-[13px] leading-6 text-white/65">
          <p className="text-[15px] font-semibold text-[#d8b46a]">안내</p>
          <p className="mt-2">
            · 주문번호와 주문 시 입력한 연락처가 모두 일치해야 조회됩니다. 타인의 주문
            정보는 보여 드리지 않으며, 연락처·이메일 원문은 화면에 표시하지 않습니다.
          </p>
          <p className="mt-1">
            · 주문번호를 잃어버리신 경우 사이트 하단 고객센터 또는 주문 안내 문자에 회신해
            주세요.
          </p>
          <p className="mt-1">
            · 보안을 위해 짧은 시간에 반복 조회하면 잠시 제한될 수 있습니다.
          </p>
        </div>
      </div>
    </main>
  );
}
