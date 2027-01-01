"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { formatPrice } from "@/lib/admin-products";
import { formatBankAccount } from "@/lib/bank";
import { BUSINESS_INFO, BUSINESS_NAME_LINE } from "@/lib/business-info";
import { GUIDE_PAGES } from "@/lib/seo";
import type { PublicProduct, PublicSiteConfig } from "@/lib/site-types";
import ProductOutlineTable from "@/components/ProductOutlineTable";
import SampleShowcase from "@/components/SampleShowcase";
import { getProductOutline } from "@/lib/product-outline";
import {
  KAKAO_CHANNEL_URL,
  KAKAO_CHANNEL_LABEL,
  SAMPLE_PDF_URL,
} from "@/lib/site-links";

const LAST_ORDER_STORAGE_KEY = "ai_saju_last_order_v1";
// 내 주문조회(/orders)에서 주문번호를 쉽게 다시 불러올 수 있도록 최근 주문번호만 가볍게 기억합니다.
// 연락처·이메일 같은 개인정보는 저장하지 않습니다.
const RECENT_ORDERS_STORAGE_KEY = "ai_saju_recent_orders_v1";
const MAX_RECENT_ORDERS = 5;

type RecentOrderEntry = {
  orderNumber: string;
  productName?: string;
  createdAt?: string;
};

function rememberRecentOrder(entry: RecentOrderEntry) {
  try {
    const raw = localStorage.getItem(RECENT_ORDERS_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as RecentOrderEntry[]) : [];
    const existing = Array.isArray(parsed)
      ? parsed.filter((item) => item && typeof item.orderNumber === "string")
      : [];
    const next = [
      entry,
      ...existing.filter((item) => item.orderNumber !== entry.orderNumber),
    ].slice(0, MAX_RECENT_ORDERS);
    localStorage.setItem(RECENT_ORDERS_STORAGE_KEY, JSON.stringify(next));
  } catch (error) {
    console.error("recent order save error", error);
  }
}

// 시진(時柱) 경계: 2시간 단위 12시진.
// 경계 시각을 그대로 보내면 시주가 한 칸 밀리므로,
// 각 시진의 안쪽(중간) 시각을 서버 계산에 사용합니다.
// 자시는 날짜(일주)가 바뀌는 23:00~24:00과 00:00~01:00을 나눕니다.
const BIRTH_TIME_OPTIONS = [
  { value: "00:30", label: "자시 (00:00 ~ 01:00)" },
  { value: "02:00", label: "축시 (01:00 ~ 03:00)" },
  { value: "04:00", label: "인시 (03:00 ~ 05:00)" },
  { value: "06:00", label: "묘시 (05:00 ~ 07:00)" },
  { value: "08:00", label: "진시 (07:00 ~ 09:00)" },
  { value: "10:00", label: "사시 (09:00 ~ 11:00)" },
  { value: "12:00", label: "오시 (11:00 ~ 13:00)" },
  { value: "14:00", label: "미시 (13:00 ~ 15:00)" },
  { value: "16:00", label: "신시 (15:00 ~ 17:00)" },
  { value: "18:00", label: "유시 (17:00 ~ 19:00)" },
  { value: "20:00", label: "술시 (19:00 ~ 21:00)" },
  { value: "22:00", label: "해시 (21:00 ~ 23:00)" },
  { value: "23:30", label: "자시 (23:00 ~ 24:00)" },
];

function getBirthTimeLabel(value: string) {
  return BIRTH_TIME_OPTIONS.find((option) => option.value === value)?.label || value;
}

type OrderResult = {
  orderNumber: string;
  productName: string;
  amount: number;
  bank: {
    bankName: string;
    accountNumber: string;
    accountHolder: string;
  };
  depositorName: string;
  createdAt: string;
  instructions: string[];
  email?: string;
};

async function readJsonResponse(response: Response): Promise<Record<string, unknown>> {
  const raw = await response.text();
  if (!raw.trim()) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    throw new Error(
      response.ok
        ? "서버 응답을 처리하지 못했습니다."
        : `서버 오류가 발생했습니다. (${response.status})`
    );
  }
}

function ProductCards({
  products,
  onSelect,
}: {
  products: PublicProduct[];
  onSelect: (productId: string) => void;
}) {
  if (products.length === 0) {
    return (
      <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-5 text-center text-[15px] leading-6 text-white/65">
        현재 주문 가능한 상품을 준비하고 있습니다. 잠시 후 다시 확인해 주세요.
      </div>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {products.map((product) => {
        const outline = getProductOutline(product.id);
        return (
        <div
          key={product.id}
          className="flex flex-col justify-between rounded-[24px] border border-[#d8b46a]/20 bg-white/[0.035] p-5 sm:p-6"
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-lg font-semibold text-white">{product.name}</h3>
              <p className="shrink-0 text-base font-bold text-[#f0d18a]">
                {formatPrice(product.price)}
              </p>
            </div>
            <p className="mt-2 text-[15px] leading-6 text-white/70">{product.description}</p>
            {outline && (
              <div className="mt-3 rounded-2xl border border-white/10 bg-[#0a1019] px-4 py-3">
                <p className="text-[13px] font-semibold text-[#e7c982]">
                  예상 A4 약 {outline.pageMin}~{outline.pageMax}쪽 · 총 {outline.sectionCount}개 섹션
                </p>
                <details className="mt-1.5">
                  <summary className="cursor-pointer text-[13px] font-medium text-white/75 hover:text-[#ead29a]">
                    차례(목차) 보기
                  </summary>
                  <ol className="mt-2 space-y-1 text-[13px] leading-6 text-white/75">
                    {outline.sections.map((section) => (
                      <li key={section}>{section}</li>
                    ))}
                  </ol>
                </details>
              </div>
            )}
            <ul className="mt-4 space-y-1.5">
              {product.highlights.map((item) => (
                <li key={item} className="flex gap-2 text-[15px] leading-6 text-white/70">
                  <span className="text-[#e7c982]">✓</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <button
            onClick={() => onSelect(product.id)}
            className="mt-5 min-h-[48px] w-full touch-manipulation rounded-2xl border border-[#d8b46a]/40 bg-[#d8b46a]/10 px-5 py-3 text-[15px] font-bold text-[#e7c982] transition hover:bg-[#d8b46a]/20"
          >
            이 상품 주문하기
          </button>
        </div>
        );
      })}
    </div>
  );
}

export default function Home({
  settings,
  recentOrdersSlot,
}: {
  settings: PublicSiteConfig;
  recentOrdersSlot?: ReactNode;
}) {
  const [member, setMember] = useState<{ id: string; name: string; email: string; contact: string } | null>(null);
  const [memberLoaded, setMemberLoaded] = useState(false);
  const [step, setStep] = useState<
    | "home"
    | "input"
    | "result"
    | "products"
    | "order"
    | "order-complete"
    | "service"
    | "guide"
    | "support"
    | "legal"
  >("home");

  const [analysis, setAnalysis] = useState("");

  const [fourPillars, setFourPillars] = useState({
    year: "",
    month: "",
    day: "",
    time: "",
  });

  const [fiveElements, setFiveElements] = useState({
    wood: 0,
    fire: 0,
    earth: 0,
    metal: 0,
    water: 0,
  });

  const [loading, setLoading] = useState(false);

  const [legalPage, setLegalPage] = useState<"terms" | "privacy" | "refund" | "business">("terms");

  const [birthDate, setBirthDate] = useState("");
  const [birthTime, setBirthTime] = useState("");
  const [gender, setGender] = useState<"남성" | "여성" | "">("");
  // 양력/음력(윤달)·태어난 시간 모름 입력
  const [calendarType, setCalendarType] = useState<"solar" | "lunar">("solar");
  const [isLeapMonth, setIsLeapMonth] = useState(false);
  const [timeUnknown, setTimeUnknown] = useState(false);
  // 무료 분석 결과 헤더(서버가 변환·계산한 값)
  const [resultMeta, setResultMeta] = useState<{
    solarDate: string;
    inputBirthDate: string;
    inputCalendar: "solar" | "lunar";
    isLeapMonth: boolean;
    timeUnknown: boolean;
  } | null>(null);
  const mobileMenuRef = useRef<HTMLDetailsElement | null>(null);

  // 주문(계좌이체) 상태
  const [selectedProductId, setSelectedProductId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [contact, setContact] = useState("");
  const [email, setEmail] = useState("");
  const [depositorName, setDepositorName] = useState("");
  const [note, setNote] = useState("");
  const [partnerName, setPartnerName] = useState("");
  const [partnerBirthDate, setPartnerBirthDate] = useState("");
  const [partnerBirthTime, setPartnerBirthTime] = useState("");
  const [partnerGender, setPartnerGender] = useState<"남성" | "여성" | "">("");
  const [agreed, setAgreed] = useState(false);
  const [orderLoading, setOrderLoading] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [orderResult, setOrderResult] = useState<OrderResult | null>(null);
  const [copiedLabel, setCopiedLabel] = useState("");
  // 주문서에서 이미 입력한 사주 정보를 다시 받지 않고, 필요할 때만 펼쳐 수정합니다.
  const [editSaju, setEditSaju] = useState(false);
  const [depositorTouched, setDepositorTouched] = useState(false);

  const selectedProduct =
    settings.products.find((product) => product.id === selectedProductId) || null;
  const bankInfo = settings.bank;
  // 화면에 표시 중인 결과가 지금 입력값과 같은 생년월일·달력 기준일 때만 서버 변환값을 씁니다.
  const resultMatchesInput = Boolean(
    resultMeta &&
      resultMeta.inputBirthDate === birthDate &&
      resultMeta.inputCalendar === calendarType &&
      resultMeta.isLeapMonth === (calendarType === "lunar" && isLeapMonth)
  );
  const isEffectiveTimeUnknown =
    timeUnknown || (resultMatchesInput && resultMeta?.timeUnknown === true);
  const birthTimeLabel = isEffectiveTimeUnknown
    ? "모름 (시주 미포함)"
    : getBirthTimeLabel(birthTime);
  const partnerBirthTimeLabel = getBirthTimeLabel(partnerBirthTime);
  const effectiveSolarDate = resultMatchesInput ? resultMeta?.solarDate || "" : "";
  const birthDateSummary =
    calendarType === "lunar"
      ? `음력 ${birthDate || "미입력"}${isLeapMonth ? " (윤달)" : ""}${
          effectiveSolarDate ? ` → 양력 ${effectiveSolarDate}` : ""
        }`
      : birthDate || "생년월일 미입력";

  const closeMobileMenu = () => {
    mobileMenuRef.current?.removeAttribute("open");
  };

  const scrollToTop = () => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const copyText = async (label: string, value: string) => {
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
      setCopiedLabel(label);
      window.setTimeout(() => setCopiedLabel(""), 2000);
    } catch (error) {
      console.error("copy error", error);
      alert("복사에 실패했습니다. 계좌번호를 직접 입력해 주세요.");
    }
  };

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LAST_ORDER_STORAGE_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved) as OrderResult;
      if (parsed?.orderNumber) {
        // localStorage는 서버에서 읽을 수 없어 마운트 후 한 번만 복구합니다.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setOrderResult(parsed);
      }
    } catch (error) {
      console.error("last order restore error", error);
    }
  }, []);

  // 로그인 상태 확인 (유료 주문은 로그인 필수, 무료 사주는 비로그인 그대로)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch("/api/auth/me", { cache: "no-store" });
        const data = await response.json().catch(() => ({}));
        if (cancelled) return;
        if (response.ok && data?.authenticated && data.member) {
          setMember(data.member);
          setCustomerName((prev) => prev || data.member.name || "");
          setContact((prev) => prev || data.member.contact || "");
          setEmail((prev) => prev || data.member.email || "");
        } else {
          setMember(null);
        }
      } catch (error) {
        console.error("member check error", error);
      } finally {
        if (!cancelled) setMemberLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleMemberLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch (error) {
      console.error("member logout error", error);
    } finally {
      setMember(null);
    }
  };

  // 운세 가이드 랜딩 페이지의 "무료 사주 맛보기" CTA(/?start=1)로 들어오면 바로 입력 화면을 엽니다.
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("start") === "1") {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setStep("input");
      }
    } catch (error) {
      console.error("start param parse error", error);
    }
  }, []);

  const startAnalysis = async () => {
    if (!birthDate) {
      alert("생년월일을 입력해주세요.");
      return;
    }

    if (!timeUnknown && !birthTime) {
      alert("태어난 시간을 선택하거나 '태어난 시간 모름'을 체크해주세요.");
      return;
    }

    if (!gender) {
      alert("성별을 선택해주세요.");
      return;
    }

    setLoading(true);
    setAnalysis("");
    setResultMeta(null);

    let received = "";

    try {
      const response = await fetch("/api/saju", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          birthDate,
          birthTime: timeUnknown ? "" : birthTime,
          gender,
          calendarType,
          isLeapMonth: calendarType === "lunar" && isLeapMonth,
          timeUnknown,
        }),
      });

      if (!response.ok) {
        const data = await readJsonResponse(response);
        throw new Error(
          typeof data.error === "string" ? data.error : "AI 분석에 실패했습니다."
        );
      }

      if (!response.body) {
        throw new Error("AI 분석 응답을 받지 못했습니다. 다시 시도해 주세요.");
      }

      // 사주 원국/오행(JSON 첫 줄)이 도착하는 즉시 결과 화면으로 넘어가고,
      // AI 문장은 스트리밍되는 대로 이어서 보여줍니다.
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let metaReady = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        if (!metaReady) {
          const newline = buffer.indexOf("\n");
          if (newline === -1) continue;

          const metaRaw = buffer.slice(0, newline);
          buffer = buffer.slice(newline + 1);
          metaReady = true;

          try {
            const meta = JSON.parse(metaRaw) as {
              fourPillars?: typeof fourPillars;
              fiveElements?: typeof fiveElements;
              timeUnknown?: boolean;
              solarDate?: string;
              inputCalendar?: "solar" | "lunar";
              isLeapMonth?: boolean;
            };

            if (meta.fourPillars && meta.fiveElements) {
              setFourPillars(meta.fourPillars);
              setFiveElements(meta.fiveElements);
            }
            setResultMeta({
              solarDate: typeof meta.solarDate === "string" ? meta.solarDate : birthDate,
              inputBirthDate: birthDate,
              inputCalendar: meta.inputCalendar === "lunar" ? "lunar" : calendarType,
              isLeapMonth: meta.isLeapMonth === true,
              timeUnknown: meta.timeUnknown === true || timeUnknown,
            });
          } catch (error) {
            console.error("saju meta parse error", error);
          }

          setStep("result");
          scrollToTop();
        }

        if (buffer) {
          received += buffer;
          buffer = "";
          setAnalysis(received);
        }
      }

      const rest = decoder.decode();
      if (rest) received += rest;

      if (!received.trim()) {
        throw new Error("AI 사주 분석 결과가 비어 있습니다. 다시 시도해 주세요.");
      }

      setAnalysis(received);
    } catch (error) {
      console.error(error);

      if (!received.trim()) {
        setAnalysis("");
        setStep("input");
      }

      alert(
        error instanceof Error
          ? error.message
          : "AI 사주 분석 중 오류가 발생했습니다."
      );
    } finally {
      setLoading(false);
    }
  };

  const copyAnalysis = async () => {
    await copyText("analysis", analysis);
  };

  // 무료 결과 공유하기: 모바일 공유 시트가 있으면 띄우고, 없으면 링크를 복사합니다.
  const shareResult = async () => {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/?start=1`
        : "/?start=1";
    const shareData = {
      title: "다온 사주 — 무료 AI 사주 맛보기",
      text: "생년월일로 보는 나의 사주, 무료로 확인해 보세요.",
      url,
    };

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share(shareData);
        setCopiedLabel("share");
        window.setTimeout(() => setCopiedLabel(""), 2000);
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }

    await copyText("share", url);
  };

  const resetInput = () => {
    setStep("input");
    setAnalysis("");
    setResultMeta(null);
    setSelectedProductId("");
    setOrderError("");
    setFourPillars({
      year: "",
      month: "",
      day: "",
      time: "",
    });
    setFiveElements({
      wood: 0,
      fire: 0,
      earth: 0,
      metal: 0,
      water: 0,
    });
  };

  const startOrder = (productId: string) => {
    setSelectedProductId(productId);
    setOrderError("");
    setAgreed(false);
    setStep("order");
    scrollToTop();
  };

  const validateOrder = () => {
    if (!selectedProduct) return "주문할 상품을 선택해주세요.";
    if (!customerName.trim()) return "주문자 이름을 입력해주세요.";
    if (!birthDate) return "생년월일을 입력해주세요.";
    if (!timeUnknown && !birthTime) return "태어난 시간을 선택하거나 '태어난 시간 모름'을 체크해주세요.";
    if (!gender) return "성별을 선택해주세요.";
    if (!contact.trim()) return "연락처(휴대폰 번호)를 입력해주세요.";
    const contactDigits = contact.replace(/[^0-9]/g, "");
    if (contactDigits.length < 9 || contactDigits.length > 11) {
      return "연락처(휴대폰 번호)를 정확히 입력해주세요.";
    }
    if (!email.trim()) return "이메일을 입력해주세요. (리포트 PDF를 받으실 주소)";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      return "이메일 형식을 확인해주세요.";
    }
    if (!depositorName.trim()) return "입금자명을 입력해주세요.";

    if (selectedProduct.needsPartner) {
      if (!partnerName.trim()) return "상대방 이름을 입력해주세요.";
      if (!partnerBirthDate) return "상대방 생년월일을 입력해주세요.";
      if (!partnerBirthTime) return "상대방 태어난 시간을 선택해주세요.";
      if (!partnerGender) return "상대방 성별을 선택해주세요.";
    }

    if (!agreed) return "상품 내용과 계좌이체 안내를 확인해주세요.";

    return "";
  };

  const submitOrder = async () => {
    if (orderLoading) return;

    const validationMessage = validateOrder();

    if (validationMessage) {
      setOrderError(validationMessage);
      return;
    }

    setOrderError("");
    setOrderLoading(true);

    try {
      const response = await fetch("/api/order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          productId: selectedProductId,
          customer: {
            name: customerName.trim(),
            birthDate,
            birthTime: timeUnknown ? "" : birthTime,
            gender,
            contact: contact.trim(),
            email: email.trim(),
            calendarType,
            isLeapMonth: calendarType === "lunar" && isLeapMonth,
            timeUnknown,
          },
          depositorName: depositorName.trim(),
          partner: selectedProduct?.needsPartner
            ? {
                name: partnerName.trim(),
                birthDate: partnerBirthDate,
                birthTime: partnerBirthTime,
                gender: partnerGender,
              }
            : null,
          note: note.trim(),
        }),
      });

      const data = await readJsonResponse(response);

      if (!response.ok) {
        if (response.status === 401 && data.code === "LOGIN_REQUIRED") {
          setMember(null);
        }
        throw new Error(
          typeof data.error === "string" ? data.error : "주문 접수에 실패했습니다."
        );
      }

      const result: OrderResult = {
        orderNumber: String(data.orderNumber || ""),
        productName: String(data.productName || selectedProduct?.name || ""),
        amount: Number(data.amount || selectedProduct?.price || 0),
        bank: (data.bank as OrderResult["bank"] | undefined) || bankInfo,
        depositorName: String(data.depositorName || depositorName.trim()),
        createdAt: String(data.createdAt || new Date().toISOString()),
        instructions: Array.isArray(data.instructions)
          ? data.instructions.map((instruction) => String(instruction))
          : [],
        email: String(data.email || email.trim()),
      };

      setOrderResult(result);

      try {
        localStorage.setItem(LAST_ORDER_STORAGE_KEY, JSON.stringify(result));
      } catch (error) {
        console.error("last order save error", error);
      }

      rememberRecentOrder({
        orderNumber: result.orderNumber,
        productName: result.productName,
        createdAt: result.createdAt,
      });

      setStep("order-complete");
      scrollToTop();
    } catch (error) {
      console.error("order submit error", error);
      setOrderError(
        error instanceof Error
          ? error.message
          : "주문 접수 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요."
      );
    } finally {
      setOrderLoading(false);
    }
  };

  const elements = [
    { name: "목(木)", value: fiveElements.wood },
    { name: "화(火)", value: fiveElements.fire },
    { name: "토(土)", value: fiveElements.earth },
    { name: "금(金)", value: fiveElements.metal },
    { name: "수(水)", value: fiveElements.water },
  ];

  const hasElementData = elements.some((element) => element.value > 0);
  const mostElement = [...elements].sort((a, b) => b.value - a.value)[0];
  const leastElement = [...elements].sort((a, b) => a.value - b.value)[0];

  return (
    <main className="min-h-screen bg-[#070b13] text-white">
      {settings.banner.enabled && settings.banner.text && (
        <div className="relative z-30 border-b border-[#d8b46a]/30 bg-[#1a1408] px-4 py-2.5 text-center">
          {settings.banner.link ? (
            <a
              href={settings.banner.link}
              target="_blank"
              rel="noreferrer"
              className="text-[13px] font-semibold leading-6 text-[#f0d18a] underline decoration-[#d8b46a]/40 underline-offset-2"
            >
              {settings.banner.text}
            </a>
          ) : (
            <p className="text-[13px] font-semibold leading-6 text-[#f0d18a]">
              {settings.banner.text}
            </p>
          )}
        </div>
      )}

      {/* ==================== HOME ==================== */}
      {step === "home" && (
        <section
          className="relative min-h-screen overflow-hidden"
          style={{
            backgroundImage:
              "linear-gradient(rgba(4,7,14,0.12), rgba(4,7,14,0.30)), url('/ai-saju-hero-bg.png')",
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_25%,rgba(218,177,88,0.12),transparent_38%)]" />

          {/* Header */}
          <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-6 sm:px-8 lg:px-10">
            <button
              onClick={() => setStep("home")}
              className="group flex items-center gap-3 sm:gap-4"
              aria-label={`${BUSINESS_INFO.brandName} 홈`}
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#d8b46a]/60 bg-[#0b1019]/70 text-lg text-[#e7c982] shadow-[0_0_25px_rgba(216,180,106,0.12)] backdrop-blur-md transition group-hover:border-[#e7c982]">
                ☯
              </span>
              <span className="text-xl font-semibold tracking-[0.14em] text-[#ead29a] sm:text-2xl lg:text-[26px]">
                {settings.siteTitle}
              </span>
            </button>

            <nav className="hidden items-center gap-7 text-[15px] font-medium text-white/75 lg:flex">
              <button onClick={() => setStep("service")} className="transition hover:text-[#e8cc8d]">서비스 소개</button>
              <button onClick={() => setStep("products")} className="transition hover:text-[#e8cc8d]">상품 안내</button>
              <button onClick={() => setStep("guide")} className="transition hover:text-[#e8cc8d]">이용안내</button>
              <a href="/support" className="transition hover:text-[#e8cc8d]">고객 문의</a>
              <a href={SAMPLE_PDF_URL} target="_blank" rel="noreferrer" className="transition hover:text-[#e8cc8d]">샘플 PDF</a>
              <a href="#saju-guides" className="transition hover:text-[#e8cc8d]">운세 가이드</a>
              <a href="/orders" className="text-[#e8cc8d] transition hover:text-white">내 주문조회</a>
            </nav>

            <div className="flex items-center gap-2">
              {/* 데스크톱: 로그인/마이페이지 + 시작 버튼 */}
              <div className="hidden items-center gap-2 lg:flex">
                {member ? (
                  <>
                    <Link
                      href="/mypage"
                      className="rounded-full border border-[#d8b46a]/50 bg-[#0a1019]/55 px-4 py-2 text-[15px] font-semibold text-[#ead29a] backdrop-blur-md transition hover:border-[#e8cc8d]"
                    >
                      마이페이지
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleMemberLogout()}
                      className="rounded-full border border-white/15 bg-[#0a1019]/55 px-4 py-2 text-[15px] font-semibold text-white/70 backdrop-blur-md transition hover:border-[#d8b46a]/60 hover:text-[#ead29a]"
                    >
                      로그아웃
                    </button>
                  </>
                ) : (
                  <Link
                    href="/login"
                    className="rounded-full border border-[#d8b46a]/50 bg-[#0a1019]/55 px-4 py-2 text-[15px] font-semibold text-[#ead29a] backdrop-blur-md transition hover:border-[#e8cc8d]"
                  >
                    로그인
                  </Link>
                )}
                <button
                  onClick={() => setStep("input")}
                  className="rounded-full border border-[#d8b46a]/50 bg-[#0a1019]/55 px-5 py-2 text-[15px] font-semibold text-[#ead29a] backdrop-blur-md transition hover:border-[#e8cc8d] hover:bg-[#151b25]/75"
                >
                  사주 시작하기
                </button>
              </div>

              {/* 모바일: 시작 버튼 1개 + 햄버거 메뉴 */}
              <button
                onClick={() => {
                  closeMobileMenu();
                  setStep("input");
                }}
                className="rounded-full border border-[#d8b46a]/50 bg-[#0a1019]/55 px-4 py-2 text-[15px] font-semibold text-[#ead29a] backdrop-blur-md transition hover:border-[#e8cc8d] lg:hidden"
              >
                무료 사주 보기
              </button>
              <details ref={mobileMenuRef} className="relative lg:hidden">
                <summary
                  aria-label="메뉴 열기"
                  className="flex min-h-[44px] min-w-[44px] cursor-pointer list-none items-center justify-center rounded-full border border-white/20 bg-[#0a1019]/70 px-3 text-[15px] font-semibold text-white/85 backdrop-blur-md transition hover:border-[#d8b46a]/60 hover:text-[#ead29a] [&::-webkit-details-marker]:hidden"
                >
                  ☰ 메뉴
                </summary>
                <nav
                  aria-label="모바일 메뉴"
                  className="absolute right-0 z-50 mt-3 w-72 max-w-[calc(100vw-2.5rem)] rounded-2xl border border-[#d8b46a]/30 bg-[#08101b] p-2.5 text-left shadow-[0_20px_60px_rgba(0,0,0,0.55)]"
                >
                  <button type="button" onClick={() => { closeMobileMenu(); setStep("input"); }} className="block min-h-[48px] w-full rounded-xl px-4 py-3 text-left text-base font-semibold text-[#ead29a] hover:bg-white/[0.06]">무료 사주 보기</button>
                  <button type="button" onClick={() => { closeMobileMenu(); setStep("products"); }} className="block min-h-[48px] w-full rounded-xl px-4 py-3 text-left text-base text-white/85 hover:bg-white/[0.06]">상품 안내 · 샘플</button>
                  <button type="button" onClick={() => { closeMobileMenu(); setStep("service"); }} className="block min-h-[48px] w-full rounded-xl px-4 py-3 text-left text-base text-white/85 hover:bg-white/[0.06]">서비스 소개</button>
                  <button type="button" onClick={() => { closeMobileMenu(); setStep("guide"); }} className="block min-h-[48px] w-full rounded-xl px-4 py-3 text-left text-base text-white/85 hover:bg-white/[0.06]">이용안내</button>
                  <div className="my-2 border-t border-white/10" />
                  {GUIDE_PAGES.map((page) => (
                    <Link key={page.href} href={page.href} onClick={closeMobileMenu} className="block min-h-[48px] rounded-xl px-4 py-3 text-base text-white/85 hover:bg-white/[0.06] hover:text-[#ead29a]">
                      {page.label}
                    </Link>
                  ))}
                  <a href="/support" onClick={closeMobileMenu} className="block min-h-[48px] rounded-xl px-4 py-3 text-base text-white/85 hover:bg-white/[0.06] hover:text-[#ead29a]">고객 문의</a>
                  <a href={KAKAO_CHANNEL_URL} target="_blank" rel="noreferrer" onClick={closeMobileMenu} className="block min-h-[48px] rounded-xl px-4 py-3 text-base font-semibold text-[#e7c982] hover:bg-white/[0.06]">💬 카카오톡 채널 상담</a>
                  <div className="my-2 border-t border-white/10" />
                  <Link href="/orders" onClick={closeMobileMenu} className="block min-h-[48px] rounded-xl px-4 py-3 text-base text-white/85 hover:bg-white/[0.06] hover:text-[#ead29a]">내 주문조회</Link>
                  {member ? (
                    <>
                      <Link href="/mypage" onClick={closeMobileMenu} className="block min-h-[48px] rounded-xl px-4 py-3 text-base text-white/85 hover:bg-white/[0.06] hover:text-[#ead29a]">마이페이지</Link>
                      <button type="button" onClick={() => { closeMobileMenu(); void handleMemberLogout(); }} className="block min-h-[48px] w-full rounded-xl px-4 py-3 text-left text-base text-white/85 hover:bg-white/[0.06]">로그아웃</button>
                    </>
                  ) : (
                    <Link href="/login" onClick={closeMobileMenu} className="block min-h-[48px] rounded-xl px-4 py-3 text-base font-semibold text-[#ead29a] hover:bg-white/[0.06]">로그인 / 회원가입</Link>
                  )}
                </nav>
              </details>
            </div>
          </header>

          {/* Hero */}
          <div className="relative z-10 mx-auto flex min-h-[calc(100vh-80px)] w-full max-w-7xl flex-col items-center px-5 pb-10 pt-10 text-center sm:px-8 sm:pt-14 lg:px-10 lg:pt-16">
            <div className="mb-5 flex items-center gap-3 text-[13px] font-medium tracking-[0.24em] text-[#e6c77f] sm:text-[15px]">
              <span className="h-px w-8 bg-[#d8b46a]/70 sm:w-12" />
              <span>{settings.tagline}</span>
              <span className="h-px w-8 bg-[#d8b46a]/70 sm:w-12" />
            </div>

            <p className="mb-4 text-[15px] font-medium tracking-[0.22em] text-white/75 sm:text-base">
              생년월일로 시작하는 나만의 이야기
            </p>

            <h1 className="text-6xl font-semibold tracking-[-0.045em] text-[#f2d99b] drop-shadow-[0_4px_28px_rgba(0,0,0,0.58)] sm:text-8xl lg:text-9xl">
              {settings.siteTitle}
            </h1>

            <h2 className="mt-5 text-2xl font-semibold leading-[1.45] tracking-tight text-white sm:text-3xl lg:text-[42px]">
              {settings.siteSubtitle.split("\n").map((line, index) => (
                <span key={index} className="block">
                  <span className={index === 0 ? "" : "text-[#e7ca88]"}>{line}</span>
                </span>
              ))}
            </h2>

            <p className="mt-6 max-w-2xl text-[15px] leading-7 text-white/80 sm:text-base lg:text-[17px]">
              {settings.heroDescription}
            </p>

            {/* Start CTA */}
            <div className="mt-10 w-full max-w-2xl sm:mt-12">
              <button
                onClick={() => setStep("input")}
                className="group w-full rounded-[28px] border border-[#d8b46a]/55 bg-[#08101b]/78 px-7 py-7 text-center shadow-[0_24px_90px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-xl transition hover:border-[#e7c982]/80 hover:bg-[#0b1420]/90 hover:shadow-[0_28px_100px_rgba(0,0,0,0.5)]"
              >
                <span className="block text-[15px] font-semibold tracking-[0.22em] text-[#d8b46a]">
                  AI SAJU
                </span>
                <span className="mt-2 block text-xl font-semibold text-white sm:text-2xl">
                  나의 사주 분석 시작하기
                </span>
                <span className="mt-2 block text-[15px] text-white/70">
                  생년월일과 태어난 시간을 입력해 나만의 사주를 확인해보세요.
                </span>
                <span className="mt-5 inline-flex rounded-2xl bg-gradient-to-r from-[#c79b43] via-[#f0d18a] to-[#c79b43] px-10 py-4 text-base font-bold text-[#171107] shadow-[0_12px_35px_rgba(199,155,67,0.22)] transition group-hover:brightness-105 sm:text-lg">
                  사주 시작하기  →
                </span>
              </button>

              <p className="mt-4 text-center text-[13px] leading-6 text-white/60">
                시작 버튼을 누른 후 생년월일 · 태어난 시간 · 성별을 입력합니다. 음력·윤달,
                태어난 시간 모름도 지원합니다.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <a
                  href={SAMPLE_PDF_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[46px] items-center justify-center rounded-2xl border border-white/20 bg-[#08101b]/60 px-5 py-3 text-sm font-semibold text-white/90 backdrop-blur-md transition hover:border-[#d8b46a]/60 hover:text-[#ead29a]"
                >
                  📄 샘플 PDF 4쪽 미리보기
                </a>
                <a
                  href={KAKAO_CHANNEL_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[46px] items-center justify-center rounded-2xl border border-[#e7c982]/45 bg-[#d8b46a]/10 px-5 py-3 text-sm font-semibold text-[#ead29a] backdrop-blur-md transition hover:bg-[#d8b46a]/20"
                >
                  💬 {KAKAO_CHANNEL_LABEL} 상담·소식
                </a>
              </div>
            </div>

            {/* 최근 주문 안내 */}
            {orderResult && (
              <div className="mt-8 w-full max-w-2xl rounded-2xl border border-[#d8b46a]/30 bg-[#08101b]/70 px-5 py-4 text-left backdrop-blur-md">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-[13px] tracking-[0.18em] text-[#d8b46a]">최근 주문</p>
                    <p className="mt-1 text-[15px] font-semibold text-white">
                      {orderResult.productName} · {formatPrice(orderResult.amount)}
                    </p>
                    <p className="mt-0.5 text-[13px] text-white/65">
                      주문번호 {orderResult.orderNumber}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => {
                        setStep("order-complete");
                        scrollToTop();
                      }}
                      className="rounded-full border border-[#d8b46a]/40 px-4 py-2 text-[15px] font-semibold text-[#ead29a] transition hover:bg-[#d8b46a]/10"
                    >
                      입금 안내 다시 보기
                    </button>
                    <a
                      href={`/orders?orderNumber=${encodeURIComponent(orderResult.orderNumber)}`}
                      className="rounded-full border border-emerald-400/40 bg-emerald-400/[0.08] px-4 py-2 text-[15px] font-semibold text-emerald-200 transition hover:bg-emerald-400/[0.15]"
                    >
                      내 주문조회 · PDF 다시보기
                    </a>
                  </div>
                </div>
              </div>
            )}

            {/* Benefits */}
            <div className="mt-12 grid w-full max-w-5xl grid-cols-2 gap-4 border-t border-white/10 pt-7 sm:mt-14 sm:grid-cols-4 sm:gap-5 sm:pt-9">
              {[
                ["✦", "맞춤형 사주 분석", "입력한 정보를 바탕으로"],
                ["◈", "AI 맞춤 해석", "쉽게 이해하는 풀이"],
                ["▤", "한눈에 보는 결과", "사주·오행을 함께 확인"],
                ["♙", "안심하고 이용", "개인정보 보호를 고려"],
              ].map(([icon, title, desc]) => (
                <div
                  key={title}
                  className="rounded-2xl border border-white/[0.09] bg-[#08101b]/20 px-4 py-5 backdrop-blur-md transition hover:border-[#d8b46a]/25 hover:bg-[#08101b]/30"
                >
                  <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-[#d8b46a]/45 bg-[#d8b46a]/[0.06] text-lg text-[#e7c982]">
                    {icon}
                  </div>
                  <p className="text-[15px] font-semibold text-white sm:text-[15px]">
                    {title}
                  </p>
                  <p className="mt-1 text-[13px] leading-6 text-white/65 sm:text-[15px]">
                    {desc}
                  </p>
                </div>
              ))}
            </div>

            {/* 운세 가이드: SEO 랜딩 페이지 내부 링크 */}
            <section id="saju-guides" className="mt-10 w-full max-w-5xl scroll-mt-6 border-t border-white/10 pt-8">
              <div className="flex flex-col items-center justify-between gap-2 sm:flex-row">
                <div className="text-center sm:text-left">
                  <p className="text-[13px] font-semibold tracking-[0.22em] text-[#d8b46a]">SAJU GUIDE</p>
                  <h2 className="mt-1.5 text-xl font-semibold text-white sm:text-2xl">운세 가이드</h2>
                </div>
                <p className="break-keep text-center text-[13px] leading-6 text-white/65 sm:text-right sm:text-[15px]">
                  2027 신년운세·띠별 운세·궁합·재물·직업운을 참고 자료로 읽어 보세요.
                </p>
              </div>
              <div className="mt-5 grid w-full grid-cols-2 gap-3 lg:grid-cols-4">
                {GUIDE_PAGES.map((page) => (
                  <Link
                    key={page.href}
                    href={page.href}
                    className="group rounded-2xl border border-[#d8b46a]/20 bg-[#08101b]/55 p-4 text-left backdrop-blur-md transition hover:border-[#e7c982]/60 hover:bg-[#0b1420]/80"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#d8b46a]/45 bg-[#d8b46a]/[0.06] text-base text-[#e7c982]">
                      {page.icon}
                    </span>
                    <p className="mt-3 text-[15px] font-semibold text-white group-hover:text-[#ead29a]">
                      {page.label}
                    </p>
                    <p className="mt-1 break-keep text-[13px] leading-6 text-white/70">{page.short}</p>
                  </Link>
                ))}
              </div>
            </section>

            {/* Footer: 법적 안내 + 사업자 정보 (클릭 없이 바로 표시) */}
            <div className="mt-10 w-full max-w-5xl">
              {recentOrdersSlot}
            </div>

            <footer className="mt-10 w-full border-t border-white/10 pb-2 pt-7 text-center">
              <div className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-[13px] text-white/70 sm:text-[15px]">
                <a href="/2027-saju" className="hover:text-[#d8b46a]">2027 신년운세</a>
                <a href="/zodiac" className="hover:text-[#d8b46a]">띠별 운세</a>
                <a href="/compatibility" className="hover:text-[#d8b46a]">사주 궁합</a>
                <a href="/wealth-career" className="hover:text-[#d8b46a]">재물·직업운</a>
                <a href="/orders" className="hover:text-[#d8b46a]">내 주문조회</a>
                <a href="/support" className="hover:text-[#d8b46a]">고객 문의</a>
                <a href={KAKAO_CHANNEL_URL} target="_blank" rel="noreferrer" className="font-semibold text-[#e7c982] hover:text-white">카카오톡 채널</a>
                <a href={SAMPLE_PDF_URL} target="_blank" rel="noreferrer" className="hover:text-[#d8b46a]">샘플 PDF</a>
                <a href="/login" className="hover:text-[#d8b46a]">로그인</a>
                <a href="/mypage" className="hover:text-[#d8b46a]">마이페이지</a>
                <button onClick={() => { setLegalPage("terms"); setStep("legal"); }} className="hover:text-[#d8b46a]">이용약관</button>
                <button onClick={() => { setLegalPage("privacy"); setStep("legal"); }} className="hover:text-[#d8b46a]">개인정보처리방침</button>
                <button onClick={() => { setLegalPage("refund"); setStep("legal"); }} className="hover:text-[#d8b46a]">환불정책</button>
                <button onClick={() => { setLegalPage("business"); setStep("legal"); }} className="hover:text-[#d8b46a]">사업자 정보</button>
              </div>

              <div className="mt-5 space-y-1.5 text-[13px] leading-6 text-white/60 sm:text-[15px] sm:leading-6">
                <p className="text-[13px] font-semibold tracking-[0.04em] text-[#e7c982]/95 sm:text-[15px]">
                  {BUSINESS_NAME_LINE}
                </p>
                <p className="break-keep">
                  <span className="text-white/60">대표자</span> {BUSINESS_INFO.representative}
                  <span className="mx-2 text-white/55">|</span>
                  <span className="text-white/60">사업자등록번호</span> {BUSINESS_INFO.registrationNumber}
                  <span className="mx-2 text-white/55">|</span>
                  <span className="text-white/60">간이과세자</span>
                </p>
                <p className="break-keep">
                  <span className="text-white/60">사업장 소재지</span> {BUSINESS_INFO.address}
                </p>
              </div>
            </footer>
          </div>
        </section>
      )}

      {/* ==================== INPUT ==================== */}
      {step === "input" && (
        <section
          className="min-h-screen px-4 py-5 sm:px-6 sm:py-12"
          style={{
            backgroundImage:
              "linear-gradient(rgba(4,7,14,0.88), rgba(4,7,14,0.94)), url('/ai-saju-hero-bg.png')",
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          <div className="mx-auto flex min-h-[calc(100vh-2.5rem)] max-w-xl items-start justify-center sm:min-h-[calc(100vh-4rem)] sm:items-center">
            <div className="w-full rounded-[28px] border border-[#d8b46a]/40 bg-[#08101b]/90 p-5 shadow-[0_25px_100px_rgba(0,0,0,0.5)] backdrop-blur-xl sm:rounded-[32px] sm:p-9">
              <button
                onClick={() => setStep("home")}
                className="mb-7 inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-full border border-white/10 bg-white/[0.035] px-4 py-2 text-[15px] text-white/70 transition hover:border-[#d8b46a]/40 hover:text-[#e7c982] sm:mb-9"
              >
                ← 처음으로
              </button>

              <div className="mb-7 sm:mb-8">
                <p className="mb-3 text-[15px] font-semibold tracking-[0.22em] text-[#d8b46a]">
                  AI SAJU
                </p>
                <h2 className="text-[29px] font-semibold tracking-tight text-white sm:text-4xl">
                  사주 정보 입력
                </h2>
                <p className="mt-3 text-[13px] leading-6 text-white/70 sm:text-base">
                  생년월일과 태어난 시간을 입력하면
                  <br />
                  당신의 사주를 분석해드립니다.
                </p>
              </div>

              <div className="space-y-4 sm:space-y-5">
                <div>
                  <label className="mb-2 block text-[15px] font-semibold text-[#ead29a]">
                    생년월일
                  </label>
                  <div
                    role="group"
                    aria-label="양력 또는 음력 선택"
                    className="mb-2.5 grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setCalendarType("solar");
                        setIsLeapMonth(false);
                      }}
                      aria-pressed={calendarType === "solar"}
                      className={`min-h-[48px] touch-manipulation rounded-xl px-4 py-2 text-base font-semibold transition ${
                        calendarType === "solar"
                          ? "bg-[#d8b46a] text-[#151109]"
                          : "text-white/80 hover:bg-white/[0.06]"
                      }`}
                    >
                      양력
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalendarType("lunar")}
                      aria-pressed={calendarType === "lunar"}
                      className={`min-h-[48px] touch-manipulation rounded-xl px-4 py-2 text-base font-semibold transition ${
                        calendarType === "lunar"
                          ? "bg-[#d8b46a] text-[#151109]"
                          : "text-white/80 hover:bg-white/[0.06]"
                      }`}
                    >
                      음력
                    </button>
                  </div>
                  <input
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    aria-label={`${calendarType === "lunar" ? "음력" : "양력"} 생년월일 선택`}
                    className="w-full min-h-[54px] cursor-pointer touch-manipulation rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-4 text-base text-white outline-none transition focus:border-[#d8b46a]/80 focus:bg-white/[0.08] focus:ring-1 focus:ring-[#d8b46a]/25" style={{ colorScheme: "dark" }}
                  />
                  {calendarType === "lunar" && (
                    <label className="mt-3 flex min-h-[48px] cursor-pointer items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-[15px] text-white/85">
                      <input
                        type="checkbox"
                        checked={isLeapMonth}
                        onChange={(e) => setIsLeapMonth(e.target.checked)}
                        className="h-5 w-5 accent-[#d8b46a]"
                      />
                      <span>윤달(윤생월)에 태어났습니다</span>
                    </label>
                  )}
                  <p className="mt-2 text-[13px] leading-6 text-white/60">
                    {calendarType === "lunar"
                      ? "음력 생일은 윤달 여부와 함께 양력으로 변환해 사주를 계산합니다."
                      : "양력 생일 기준입니다. 음력 생일은 위에서 '음력'을 선택해 주세요."}
                  </p>
                </div>

                <div>
                  <label className="mb-2 block text-[15px] font-semibold text-[#ead29a]">
                    태어난 시간
                  </label>
                  <select
                    value={birthTime}
                    onChange={(e) => setBirthTime(e.target.value)}
                    disabled={timeUnknown}
                    aria-label="태어난 시간대 선택"
                    className={`w-full min-h-[54px] touch-manipulation appearance-none rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-4 pr-11 text-base text-white outline-none transition focus:border-[#d8b46a]/80 focus:bg-white/[0.08] focus:ring-1 focus:ring-[#d8b46a]/25 ${
                      timeUnknown ? "cursor-not-allowed opacity-50" : "cursor-pointer"
                    }`}
                  >
                    <option value="" className="bg-[#08101b]">태어난 시간대를 선택해주세요</option>
                    {BIRTH_TIME_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value} className="bg-[#08101b]">
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <label className="mt-3 flex min-h-[48px] cursor-pointer items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-[15px] text-white/85">
                    <input
                      type="checkbox"
                      checked={timeUnknown}
                      onChange={(e) => setTimeUnknown(e.target.checked)}
                      className="h-5 w-5 accent-[#d8b46a]"
                    />
                    <span>태어난 시간을 몰라요 (시주 제외)</span>
                  </label>
                  <p className="mt-2 text-[13px] leading-6 text-white/60">
                    {timeUnknown
                      ? "태어난 시간을 모르면 시주를 제외한 년·월·일주 3기둥으로 풀이합니다. 시간을 임의로 채우지 않습니다."
                      : "시진은 2시간 단위입니다. 정확한 출생시간을 모르면 '태어난 시간을 몰라요'를 체크해 주세요."}
                  </p>
                </div>

                <div>
                  <label className="mb-2 block text-[15px] font-semibold text-[#ead29a]">
                    성별
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => setGender("남성")}
                      className={`min-h-[54px] touch-manipulation rounded-2xl border px-4 py-4 font-semibold transition ${
                        gender === "남성"
                          ? "border-[#d8b46a] bg-[#d8b46a] text-[#151109] shadow-[0_8px_25px_rgba(216,180,106,0.18)]"
                          : "border-white/10 bg-white/[0.055] text-white/60 hover:border-[#d8b46a]/40 hover:bg-white/[0.08]"
                      }`}
                    >
                      남성
                    </button>
                    <button
                      onClick={() => setGender("여성")}
                      className={`min-h-[54px] touch-manipulation rounded-2xl border px-4 py-4 font-semibold transition ${
                        gender === "여성"
                          ? "border-[#d8b46a] bg-[#d8b46a] text-[#151109] shadow-[0_8px_25px_rgba(216,180,106,0.18)]"
                          : "border-white/10 bg-white/[0.055] text-white/60 hover:border-[#d8b46a]/40 hover:bg-white/[0.08]"
                      }`}
                    >
                      여성
                    </button>
                  </div>
                </div>

                <button
                  onClick={startAnalysis}
                  disabled={loading}
                  className="mt-2 min-h-[56px] w-full touch-manipulation rounded-2xl border border-[#f1d58d]/70 bg-gradient-to-r from-[#c79b43] via-[#f0d18a] to-[#c79b43] px-6 py-4 text-base font-bold tracking-wide text-[#171107] shadow-[0_12px_35px_rgba(199,155,67,0.22)] transition hover:brightness-105 hover:shadow-[0_15px_45px_rgba(199,155,67,0.3)] disabled:cursor-not-allowed disabled:opacity-50 sm:text-lg"
                >
                  {loading ? "🔮 사주를 분석하고 있습니다..." : "사주 분석하기  →"}
                </button>

                <div className="flex items-center justify-center gap-2 pt-1 text-[13px] text-white/70">
                  <span className="text-[#d8b46a]">✦</span>
                  입력 정보는 사주 분석을 위한 용도로 사용됩니다.
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ==================== RESULT ==================== */}
      {step === "result" && (
        <section className="min-h-screen bg-[#070b13] px-4 py-6 sm:px-6 sm:py-12">
          <div className="mx-auto max-w-4xl">
            <div className="mb-7 text-center sm:mb-9">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-[#d8b46a]/45 bg-[#d8b46a]/[0.07] text-2xl text-[#e7c982] shadow-[0_0_30px_rgba(216,180,106,0.08)]">
                ✦
              </div>
              <p className="mb-2 text-[15px] font-semibold tracking-[0.22em] text-[#d8b46a]">
                AI SAJU ANALYSIS
              </p>
              <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                AI 사주 분석 결과
              </h2>
              <p className="mt-3 text-[15px] leading-6 text-white/70">
                입력하신 생년월일과 태어난 시간을 바탕으로
                <br />
                전통 사주 해석을 참고하여 AI가 분석한 결과입니다.
              </p>
            </div>

            <div className="mb-5 rounded-[26px] border border-[#d8b46a]/20 bg-white/[0.035] p-5 shadow-[0_18px_60px_rgba(0,0,0,0.18)] sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <p className="text-[15px] font-semibold text-[#e7c982]">📋 입력 정보</p>
                <span className="rounded-full border border-[#d8b46a]/20 bg-[#d8b46a]/[0.05] px-3 py-1 text-[13px] text-[#d8b46a]">
                  MY SAJU
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
                {[
                  ["생년월일", birthDateSummary],
                  ["태어난 시간", birthTimeLabel],
                  ["성별", gender],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded-2xl border border-white/[0.06] bg-white/[0.035] p-3.5 text-center sm:p-4"
                  >
                    <p className="text-[13px] text-white/60 sm:text-[15px]">{label}</p>
                    <p className="mt-1 text-[15px] font-semibold text-white sm:text-[15px]">
                      {value}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mb-5 rounded-[26px] border border-[#d8b46a]/20 bg-white/[0.035] p-5 shadow-[0_18px_60px_rgba(0,0,0,0.18)] sm:p-6">
              <div className="mb-5 flex items-center justify-between">
                <p className="text-[15px] font-semibold text-[#e7c982]">🔮 사주 원국</p>
                <span className="text-[13px] tracking-[0.15em] text-white/70">
                  FOUR PILLARS
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
                {[
                  ["년주", fourPillars.year],
                  ["월주", fourPillars.month],
                  ["일주", fourPillars.day],
                  ["시주", fourPillars.time || (timeUnknown || resultMeta?.timeUnknown ? "미상" : "")],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded-2xl border border-[#d8b46a]/15 bg-[#0b111b] p-4 text-center sm:p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
                  >
                    <div className="text-[15px] text-white/60">{label}</div>
                    <div className="mt-2 text-xl font-bold text-[#f0d18a] sm:text-2xl">
                      {value}
                    </div>
                  </div>
                ))}
              </div>
              {isEffectiveTimeUnknown && (
                <p className="mt-4 rounded-xl border border-[#d8b46a]/25 bg-[#d8b46a]/[0.06] px-4 py-3 text-[15px] leading-6 text-white/85">
                  태어난 시간을 몰라 시주를 제외하고 년주·월주·일주 3기둥으로 풀이했습니다.
                </p>
              )}
            </div>

            <div className="mb-5 rounded-[26px] border border-[#d8b46a]/20 bg-white/[0.035] p-5 shadow-[0_18px_60px_rgba(0,0,0,0.18)] sm:p-6">
              <div className="mb-5 flex items-center justify-between">
                <p className="text-[15px] font-semibold text-[#e7c982]">🌿 오행 분석</p>
                <span className="text-[13px] tracking-[0.15em] text-white/70">
                  FIVE ELEMENTS
                </span>
              </div>
              <div className="space-y-5">
                {elements.map((element) => (
                  <div key={element.name}>
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-[15px] font-semibold text-white/80">
                        {element.name}
                      </span>
                      <div className="flex items-center">
                        <span className="text-[15px] font-semibold text-[#e7c982]">
                          {element.value}개
                        </span>
                        <span className="ml-2 rounded-full bg-[#d8b46a]/10 px-2 py-1 text-[13px] text-[#e7c982]">
                          {element.value >= 3
                            ? "많음"
                            : element.value <= 1
                              ? "적음"
                              : "참고"}
                        </span>
                      </div>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-white/[0.07]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#a97b2d] to-[#f0d18a] transition-all duration-500"
                        style={{
                          width: `${Math.min(element.value * 12.5, 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              {isEffectiveTimeUnknown && (
                <p className="mt-4 text-[13px] leading-6 text-white/70">
                  ※ 태어난 시간을 몰라 시주를 제외한 3기둥(6글자) 기준 오행 개수입니다.
                </p>
              )}
            </div>

            <div className="mb-5 rounded-[26px] border border-[#d8b46a]/20 bg-white/[0.035] p-5 shadow-[0_18px_60px_rgba(0,0,0,0.18)] sm:p-6">
              <p className="mb-4 text-[15px] font-semibold text-[#e7c982]">🌿 오행 해석</p>
              <p className="mb-5 rounded-xl border border-white/[0.05] bg-white/[0.02] p-3 text-[15px] leading-6 text-white/60">
                ※ 아래 내용은 오행의 단순 개수를 기준으로 한 참고용 해석이며,
                전통 명리학의 오행 강약을 확정적으로 판단하는 기준은 아닙니다.
              </p>

              <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-[#d8b46a]/15 bg-[#d8b46a]/[0.06] p-4">
                  <p className="text-[15px] text-white/65">가장 많은 오행</p>
                  <p className="mt-1 text-lg font-bold text-[#f0d18a]">
                    {hasElementData ? mostElement.name : "분석 데이터 없음"}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/[0.06] bg-white/[0.025] p-4">
                  <p className="text-[15px] text-white/65">가장 적은 오행</p>
                  <p className="mt-1 text-lg font-bold text-white/75">
                    {hasElementData ? leastElement.name : "분석 데이터 없음"}
                  </p>
                </div>
              </div>

              <div className="space-y-3 text-[15px] leading-7 text-white/65">
                {!hasElementData && (
                  <p className="rounded-xl border border-amber-400/10 bg-amber-400/[0.04] p-3 text-amber-100/70">
                    오행 데이터가 아직 표시되지 않았습니다. 이전 단계의 분석 결과를 확인한 후 다시 시도해주세요.
                  </p>
                )}
                {hasElementData && fiveElements.wood === 0 && (
                  <p>🌱 목(木)이 부족한 편으로, 새로운 시작이나 유연한 사고를 의식적으로 보완해보는 것이 좋습니다.</p>
                )}
                {hasElementData && fiveElements.fire === 0 && (
                  <p>🔥 화(火)가 부족한 편으로, 활력과 표현력을 생활 속에서 조금씩 키워보는 것이 도움이 될 수 있습니다.</p>
                )}
                {hasElementData && fiveElements.earth === 0 && (
                  <p>🏔️ 토(土)가 부족한 편으로, 안정감과 꾸준함을 의식적으로 유지하는 것이 도움이 될 수 있습니다.</p>
                )}
                {hasElementData && fiveElements.metal === 0 && (
                  <p>⚔️ 금(金)이 부족한 편으로, 원칙과 판단력을 균형 있게 활용하는 것이 도움이 될 수 있습니다.</p>
                )}
                {hasElementData && fiveElements.water === 0 && (
                  <p>💧 수(水)가 부족한 편으로, 휴식과 유연한 사고를 생활 속에서 챙기는 것이 좋습니다.</p>
                )}
                {hasElementData &&
                  fiveElements.wood > 0 &&
                  fiveElements.fire > 0 &&
                  fiveElements.earth > 0 &&
                  fiveElements.metal > 0 &&
                  fiveElements.water > 0 && (
                    <p>🌈 다섯 오행이 모두 나타나 있어 특정 오행이 완전히 빠진 구조는 아닙니다. 각 요소의 비중을 참고해 균형을 살펴볼 수 있습니다.</p>
                  )}
              </div>
            </div>

            {/* Free result */}
            <div className="mb-5 rounded-[26px] border border-[#d8b46a]/20 bg-white/[0.035] p-5 shadow-[0_18px_60px_rgba(0,0,0,0.18)] sm:p-6">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <p className="text-[15px] font-semibold text-[#e7c982]">🧠 AI 분석 내용</p>
                  <p className="mt-1 text-[15px] text-white/60">기본 분석 결과</p>
                </div>
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[13px] text-white/70">
                  FREE
                </span>
              </div>

              <div className="space-y-4">
                {loading && !analysis.trim() && (
                  <div className="rounded-2xl border border-[#d8b46a]/25 bg-[#0a1019] p-5 sm:p-6">
                    <p className="text-[15px] font-semibold text-[#f0d18a]">
                      AI가 사주를 풀고 있습니다…
                    </p>
                    <div className="mt-3 space-y-2">
                      <div className="h-3 w-11/12 animate-pulse rounded-full bg-white/10" />
                      <div className="h-3 w-9/12 animate-pulse rounded-full bg-white/10" />
                      <div className="h-3 w-10/12 animate-pulse rounded-full bg-white/10" />
                    </div>
                  </div>
                )}

                {!loading && !analysis.trim() && (
                  <p className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-[15px] leading-6 text-white/65">
                    분석 결과가 표시되지 않았습니다. 다시 입력하고 분석을 시도해 주세요.
                  </p>
                )}

                {analysis
                  .split(/(?=#\s*\d+\.)/)
                  .filter((section) => section.trim())
                  .slice(0, 3)
                  .map((section, index) => {
                    const lines = section.trim().split("\n");
                    const title =
                      lines[0]?.replace(/^#\s*/, "") || `분석 ${index + 1}`;
                    const content = lines.slice(1).join("\n").trim();

                    return (
                      <div
                        key={index}
                        className="rounded-2xl border border-white/[0.06] bg-[#0a1019] p-5 sm:p-6"
                      >
                        <h3 className="mb-3 text-lg font-bold text-[#f0d18a]">
                          {title}
                        </h3>
                        <p className="whitespace-pre-line text-[15px] leading-7 text-white/65">
                          {content}
                        </p>
                      </div>
                    );
                  })}

                {loading && analysis.trim() && (
                  <p className="flex items-center gap-2 text-[15px] text-[#d8b46a]">
                    <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-[#d8b46a]" />
                    AI가 이어서 작성하고 있습니다…
                  </p>
                )}
              </div>
            </div>

            {/* Paid products */}
            <div className="mb-5 rounded-[26px] border border-[#d8b46a]/25 bg-gradient-to-b from-[#d8b46a]/[0.08] to-white/[0.025] p-5 shadow-[0_18px_60px_rgba(0,0,0,0.2)] sm:p-6">
              <div className="mb-5 flex flex-col gap-2">
                <p className="text-[15px] font-semibold tracking-[0.2em] text-[#d8b46a]">
                  PREMIUM SAJU
                </p>
                <h3 className="text-xl font-semibold text-white sm:text-2xl">
                  더 깊은 사주 분석
                </h3>
                <p className="text-[15px] leading-6 text-white/70">
                  원하는 상품을 선택해 주문서를 작성하면 계좌이체(무통장입금) 안내와 주문번호가 발급됩니다.
                  입금이 확인되면 분석 결과를 보내드립니다.
                </p>
              </div>

              <ProductCards products={settings.products} onSelect={startOrder} />

              <div className="mt-5">
                <SampleShowcase compact />
              </div>
            </div>

            <div className="mb-5 rounded-2xl border border-white/[0.05] bg-white/[0.02] p-4 text-center text-[13px] leading-6 text-white/70">
              다온 사주는 전통 사주 해석을 참고한 콘텐츠로, 중요한 의사결정의 유일한 근거로 사용하지 마세요.
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              <button
                onClick={copyAnalysis}
                className="rounded-2xl border border-white/10 bg-white/[0.035] px-5 py-4 font-bold sm:px-6 text-white/80 transition hover:border-[#d8b46a]/30 hover:bg-white/[0.06]"
              >
                {copiedLabel === "analysis" ? "✓ 복사되었습니다" : "📋 분석 결과 복사하기"}
              </button>

              <button
                onClick={() => void shareResult()}
                className="rounded-2xl border border-[#d8b46a]/40 bg-[#d8b46a]/10 px-5 py-4 font-bold sm:px-6 text-[#e7c982] transition hover:bg-[#d8b46a]/15"
              >
                {copiedLabel === "share" ? "✓ 공유했습니다" : "🔗 링크 복사 · 공유하기"}
              </button>

              <button
                onClick={resetInput}
                className="rounded-2xl border border-white/15 bg-white/[0.035] px-5 py-4 font-bold sm:px-6 text-white/85 transition hover:border-[#d8b46a]/40 hover:bg-white/[0.06]"
              >
                다시 입력하기
              </button>
            </div>
            <p className="mt-3 text-center text-[13px] leading-6 text-white/60">
              링크를 공유하면 친구도 무료 사주 맛보기를 바로 볼 수 있습니다.
            </p>
          </div>
        </section>
      )}

      {/* ==================== PRODUCTS ==================== */}
      {step === "products" && (
        <section className="min-h-screen bg-[#070b13] px-5 py-10 sm:px-6 sm:py-14">
          <div className="mx-auto max-w-4xl">
            <button onClick={() => setStep("home")} className="mb-8 text-[15px] text-white/70 hover:text-[#e7c982]">← 홈으로</button>

            <div className="mb-10 text-center">
              <p className="text-[15px] font-semibold tracking-[0.22em] text-[#d8b46a]">PRODUCTS</p>
              <h2 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">상품 안내</h2>
              <p className="mx-auto mt-4 max-w-2xl text-[15px] leading-7 text-white/70">
                모든 유료 상품은 계좌이체(무통장입금)로 주문을 접수합니다.
                주문서를 작성하면 입금 계좌와 주문번호가 안내되며, 입금이 확인되면 사주 원국 기점 상세 PDF 리포트를 제작·검증해 입력하신 이메일로 보내드립니다.
              </p>
            </div>

            <ProductCards products={settings.products} onSelect={startOrder} />

            <ProductOutlineTable products={settings.products} />

            <div className="mt-6">
              <SampleShowcase />
            </div>

            <div className="mt-6 rounded-[26px] border border-[#d8b46a]/20 bg-white/[0.035] p-5 text-[15px] leading-7 text-white/70 sm:p-6">
              <p className="font-semibold text-[#f0d18a]">이용 안내</p>
              <p className="mt-2">
                사주 정보(생년월일·태어난 시간·성별)를 입력하면 무료로 사주 원국과 기본 분석을 먼저 확인할 수 있습니다.
                유료 상품을 주문할 때는 연락처·이메일·입금자명을 함께 남겨주세요. 완성된 PDF 리포트는 입력하신 이메일로 보내드립니다.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* ==================== ORDER ==================== */}
      {step === "order" && (
        <section className="min-h-screen bg-[#070b13] px-4 py-6 sm:px-6 sm:py-12">
          <div className="mx-auto max-w-2xl">
            <button
              onClick={() => {
                setOrderError("");
                setStep(analysis ? "result" : "products");
              }}
              className="mb-7 inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-full border border-white/10 bg-white/[0.035] px-4 py-2 text-[15px] text-white/70 transition hover:border-[#d8b46a]/40 hover:text-[#e7c982]"
            >
              ← 이전으로
            </button>

            {!selectedProduct ? (
              <div className="rounded-[28px] border border-[#d8b46a]/25 bg-white/[0.035] p-6 text-center sm:p-8">
                <p className="text-[15px] text-white/60">주문할 상품이 선택되지 않았습니다.</p>
                <button
                  onClick={() => setStep("products")}
                  className="mt-5 rounded-2xl border border-[#d8b46a]/40 bg-[#d8b46a]/10 px-5 py-3 text-[15px] font-bold text-[#e7c982]"
                >
                  상품 보러 가기
                </button>
              </div>
            ) : memberLoaded && !member ? (
              <div className="rounded-[28px] border border-[#d8b46a]/30 bg-white/[0.035] p-6 text-center sm:p-8">
                <p className="text-[13px] font-semibold tracking-[0.22em] text-[#d8b46a]">
                  MEMBER ONLY
                </p>
                <h2 className="mt-3 text-2xl font-semibold text-white">
                  유료 사주 주문은 로그인 후 이용할 수 있어요
                </h2>
                <p className="mx-auto mt-3 max-w-md break-keep text-[15px] leading-7 text-white/70">
                  선택하신 상품({selectedProduct.name})은 회원 로그인 후 주문·결제할 수 있습니다.
                  회원가입은 무료이며, 가입 후 주문 내역·PDF 다운로드·문의 답변을 마이페이지에서
                  확인할 수 있어요.
                </p>
                <p className="mt-2 text-[15px] text-white/65">
                  무료 사주 맛보기는 로그인 없이 지금도 바로 볼 수 있습니다.
                </p>
                <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
                  <Link
                    href="/login"
                    className="rounded-2xl bg-gradient-to-r from-[#c79b43] via-[#f0d18a] to-[#c79b43] px-5 py-4 text-base font-bold text-[#171107]"
                  >
                    로그인
                  </Link>
                  <Link
                    href="/signup"
                    className="rounded-2xl border border-[#d8b46a]/50 bg-[#d8b46a]/10 px-5 py-4 text-base font-bold text-[#e7c982]"
                  >
                    회원가입
                  </Link>
                </div>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="mt-4 text-[15px] text-white/65 underline underline-offset-2 hover:text-[#e7c982]"
                >
                  로그인 상태 새로고침
                </button>
              </div>
            ) : (
              <>
                <div className="mb-6 text-center">
                  <p className="text-[15px] font-semibold tracking-[0.22em] text-[#d8b46a]">
                    ORDER
                  </p>
                  <h2 className="mt-3 text-3xl font-semibold text-white">주문서 작성</h2>
                  <p className="mt-3 text-[15px] text-white/65">
                    계좌이체(무통장입금)로 진행되며, 주문 접수 후 입금 계좌와 주문번호를 안내해 드립니다.
                  </p>
                </div>

                {/* 상품 요약 */}
                <div className="mb-4 rounded-[26px] border border-[#d8b46a]/25 bg-white/[0.035] p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-4 border-b border-white/[0.07] pb-4">
                    <div>
                      <p className="text-[13px] tracking-[0.18em] text-[#d8b46a]">선택한 상품</p>
                      <h3 className="mt-1 text-lg font-semibold text-white">{selectedProduct.name}</h3>
                      <p className="mt-1 text-[15px] leading-6 text-white/65">{selectedProduct.description}</p>
                    </div>
                    <p className="shrink-0 text-lg font-bold text-[#f0d18a]">
                      {formatPrice(selectedProduct.price)}
                    </p>
                  </div>
                  <ul className="mt-4 grid gap-1.5 sm:grid-cols-2">
                    {selectedProduct.highlights.map((item) => (
                      <li key={item} className="flex gap-2 text-[15px] leading-6 text-white/70">
                        <span className="text-[#e7c982]">✓</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* 주문자 정보 */}
                <div className="mb-4 rounded-[26px] border border-[#d8b46a]/20 bg-white/[0.035] p-5 sm:p-6">
                  <p className="mb-4 text-[15px] font-semibold text-[#e7c982]">주문자 정보</p>

                  <div className="space-y-4">
                    <div>
                      <label className="mb-2 block text-[15px] font-semibold text-white/60">이름 *</label>
                      <input
                        type="text"
                        value={customerName}
                        onChange={(e) => {
                          const value = e.target.value;
                          setCustomerName(value);
                          if (!depositorTouched) setDepositorName(value);
                        }}
                        placeholder="주문자 이름"
                        autoComplete="name"
                        className="w-full min-h-[50px] rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-[15px] text-white outline-none placeholder:text-white/60 focus:border-[#d8b46a]/70"
                      />
                    </div>

                    {editSaju ? (
                      <div className="space-y-4 rounded-2xl border border-[#d8b46a]/25 bg-[#d8b46a]/[0.04] p-4">
                        <div>
                          <label className="mb-2 block text-[15px] font-semibold text-white/60">달력</label>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => { setCalendarType("solar"); setIsLeapMonth(false); }}
                              className={`min-h-[46px] rounded-xl border px-4 py-2 text-[15px] font-semibold transition ${
                                calendarType === "solar"
                                  ? "border-[#d8b46a] bg-[#d8b46a] text-[#151109]"
                                  : "border-white/10 bg-white/[0.055] text-white/70"
                              }`}
                            >
                              양력
                            </button>
                            <button
                              type="button"
                              onClick={() => setCalendarType("lunar")}
                              className={`min-h-[46px] rounded-xl border px-4 py-2 text-[15px] font-semibold transition ${
                                calendarType === "lunar"
                                  ? "border-[#d8b46a] bg-[#d8b46a] text-[#151109]"
                                  : "border-white/10 bg-white/[0.055] text-white/70"
                              }`}
                            >
                              음력
                            </button>
                          </div>
                          {calendarType === "lunar" && (
                            <label className="mt-2.5 flex min-h-[46px] cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-white/[0.055] px-4 py-2.5 text-[15px] text-white/85">
                              <input type="checkbox" checked={isLeapMonth} onChange={(e) => setIsLeapMonth(e.target.checked)} className="h-5 w-5 accent-[#d8b46a]" />
                              <span>윤달(윤생월)에 태어났습니다</span>
                            </label>
                          )}
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                          <div>
                            <label className="mb-2 block text-[15px] font-semibold text-white/60">생년월일 ({calendarType === "lunar" ? "음력" : "양력"}) *</label>
                            <input
                              type="date"
                              value={birthDate}
                              onChange={(e) => setBirthDate(e.target.value)}
                              className="w-full min-h-[50px] cursor-pointer touch-manipulation rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-[15px] text-white outline-none focus:border-[#d8b46a]/70"
                              style={{ colorScheme: "dark" }}
                            />
                          </div>
                          <div>
                            <label className="mb-2 block text-[15px] font-semibold text-white/60">태어난 시간 *</label>
                            <select
                              value={birthTime}
                              onChange={(e) => setBirthTime(e.target.value)}
                              disabled={timeUnknown}
                              className={`w-full min-h-[50px] touch-manipulation appearance-none rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 pr-10 text-[15px] text-white outline-none focus:border-[#d8b46a]/70 ${
                                timeUnknown ? "cursor-not-allowed opacity-50" : "cursor-pointer"
                              }`}
                            >
                              <option value="" className="bg-[#08101b]">시간대 선택</option>
                              {BIRTH_TIME_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value} className="bg-[#08101b]">
                                  {option.label}
                                </option>
                              ))}
                            </select>
                            <label className="mt-2.5 flex min-h-[46px] cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-white/[0.055] px-4 py-2.5 text-[15px] text-white/85">
                              <input type="checkbox" checked={timeUnknown} onChange={(e) => setTimeUnknown(e.target.checked)} className="h-5 w-5 accent-[#d8b46a]" />
                              <span>태어난 시간 모름 (시주 제외)</span>
                            </label>
                          </div>
                        </div>

                        <div>
                          <label className="mb-2 block text-[15px] font-semibold text-white/60">성별 *</label>
                          <div className="grid grid-cols-2 gap-3">
                            <button
                              type="button"
                              onClick={() => setGender("남성")}
                              className={`min-h-[48px] touch-manipulation rounded-2xl border px-4 py-3 text-[15px] font-semibold transition ${
                                gender === "남성"
                                  ? "border-[#d8b46a] bg-[#d8b46a] text-[#151109]"
                                  : "border-white/10 bg-white/[0.055] text-white/60 hover:border-[#d8b46a]/40"
                              }`}
                            >
                              남성
                            </button>
                            <button
                              type="button"
                              onClick={() => setGender("여성")}
                              className={`min-h-[48px] touch-manipulation rounded-2xl border px-4 py-3 text-[15px] font-semibold transition ${
                                gender === "여성"
                                  ? "border-[#d8b46a] bg-[#d8b46a] text-[#151109]"
                                  : "border-white/10 bg-white/[0.055] text-white/60 hover:border-[#d8b46a]/40"
                              }`}
                            >
                              여성
                            </button>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setEditSaju(false)}
                          className="min-h-[44px] w-full touch-manipulation rounded-xl border border-[#d8b46a]/40 bg-[#d8b46a]/10 px-4 py-2.5 text-[15px] font-bold text-[#e7c982]"
                        >
                          사주 정보 적용하기
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-4 py-3">
                        <div>
                          <p className="text-[13px] text-white/65">사주 정보</p>
                          <p className="mt-1 text-[15px] font-semibold text-white">
                            {birthDateSummary} ·{" "}
                            {timeUnknown ? "시간 모름 (시주 제외)" : birthTime ? birthTimeLabel : "시간 미선택"} ·{" "}
                            {gender || "성별 미선택"}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setEditSaju(true)}
                          className="shrink-0 rounded-full border border-white/10 px-3 py-1.5 text-[13px] font-semibold text-white/60 transition hover:border-[#d8b46a]/40 hover:text-[#e7c982]"
                        >
                          수정
                        </button>
                      </div>
                    )}

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-2 block text-[15px] font-semibold text-white/60">연락처 (휴대폰) *</label>
                        <input
                          type="tel"
                          value={contact}
                          onChange={(e) => setContact(e.target.value)}
                          placeholder="010-0000-0000"
                          autoComplete="tel"
                          required
                          className="w-full min-h-[50px] rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-[15px] text-white outline-none placeholder:text-white/60 focus:border-[#d8b46a]/70"
                        />
                        <p className="mt-1.5 text-[13px] leading-6 text-white/70">
                          입금 확인·결과 안내에 사용합니다.
                        </p>
                      </div>
                      <div>
                        <label className="mb-2 block text-[15px] font-semibold text-white/60">이메일 *</label>
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="result@example.com"
                          autoComplete="email"
                          required
                          className="w-full min-h-[50px] rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-[15px] text-white outline-none placeholder:text-white/60 focus:border-[#d8b46a]/70"
                        />
                        <p className="mt-1.5 text-[13px] leading-6 text-white/70">
                          완성된 PDF 리포트를 받으실 이메일 주소입니다.
                        </p>
                      </div>
                    </div>

                    <div>
                      <label className="mb-2 block text-[15px] font-semibold text-white/60">입금자명 *</label>
                      <input
                        type="text"
                        value={depositorName}
                        onChange={(e) => {
                          setDepositorTouched(true);
                          setDepositorName(e.target.value);
                        }}
                        placeholder="실제로 입금하실 때 표시되는 이름"
                        className="w-full min-h-[50px] rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-[15px] text-white outline-none placeholder:text-white/60 focus:border-[#d8b46a]/70"
                      />
                      <p className="mt-1.5 text-[13px] leading-6 text-white/70">
                        입금자명이 다르면 입금 확인이 늦어질 수 있습니다.
                      </p>
                    </div>
                  </div>
                </div>

                {/* 궁합 상대방 정보 */}
                {selectedProduct.needsPartner && (
                  <div className="mb-4 rounded-[26px] border border-[#d8b46a]/20 bg-white/[0.035] p-5 sm:p-6">
                    <p className="mb-1 text-[15px] font-semibold text-[#e7c982]">상대방 정보</p>
                    <p className="mb-4 text-[13px] leading-6 text-white/60">
                      궁합 분석에 필요한 상대방의 사주 정보입니다. 상대방 정보는 양력 생년월일과 태어난 시간(시진)이 필요합니다.
                    </p>

                    <div className="space-y-4">
                      <div>
                        <label className="mb-2 block text-[15px] font-semibold text-white/60">이름 *</label>
                        <input
                          type="text"
                          value={partnerName}
                          onChange={(e) => setPartnerName(e.target.value)}
                          placeholder="상대방 이름"
                          className="w-full min-h-[50px] rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-[15px] text-white outline-none placeholder:text-white/60 focus:border-[#d8b46a]/70"
                        />
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-2 block text-[15px] font-semibold text-white/60">생년월일 *</label>
                          <input
                            type="date"
                            value={partnerBirthDate}
                            onChange={(e) => setPartnerBirthDate(e.target.value)}
                            className="w-full min-h-[50px] cursor-pointer touch-manipulation rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-[15px] text-white outline-none focus:border-[#d8b46a]/70"
                            style={{ colorScheme: "dark" }}
                          />
                        </div>
                        <div>
                          <label className="mb-2 block text-[15px] font-semibold text-white/60">태어난 시간 *</label>
                          <select
                            value={partnerBirthTime}
                            onChange={(e) => setPartnerBirthTime(e.target.value)}
                            className="w-full min-h-[50px] cursor-pointer touch-manipulation appearance-none rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 pr-10 text-[15px] text-white outline-none focus:border-[#d8b46a]/70"
                          >
                            <option value="" className="bg-[#08101b]">시간대 선택</option>
                            {BIRTH_TIME_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value} className="bg-[#08101b]">
                                {option.label}
                              </option>
                            ))}
                          </select>
                          <p className="mt-1.5 text-[13px] text-white/70">
                            {partnerBirthTime ? partnerBirthTimeLabel : "시진(2시간) 단위로 선택해주세요."}
                          </p>
                        </div>
                      </div>

                      <div>
                        <label className="mb-2 block text-[15px] font-semibold text-white/60">성별 *</label>
                        <div className="grid grid-cols-2 gap-3">
                          <button
                            type="button"
                            onClick={() => setPartnerGender("남성")}
                            className={`min-h-[48px] touch-manipulation rounded-2xl border px-4 py-3 text-[15px] font-semibold transition ${
                              partnerGender === "남성"
                                ? "border-[#d8b46a] bg-[#d8b46a] text-[#151109]"
                                : "border-white/10 bg-white/[0.055] text-white/60 hover:border-[#d8b46a]/40"
                            }`}
                          >
                            남성
                          </button>
                          <button
                            type="button"
                            onClick={() => setPartnerGender("여성")}
                            className={`min-h-[48px] touch-manipulation rounded-2xl border px-4 py-3 text-[15px] font-semibold transition ${
                              partnerGender === "여성"
                                ? "border-[#d8b46a] bg-[#d8b46a] text-[#151109]"
                                : "border-white/10 bg-white/[0.055] text-white/60 hover:border-[#d8b46a]/40"
                            }`}
                          >
                            여성
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 요청사항 */}
                <div className="mb-4 rounded-[26px] border border-[#d8b46a]/20 bg-white/[0.035] p-5 sm:p-6">
                  <label className="mb-2 block text-[15px] font-semibold text-white/60">
                    요청사항 (선택)
                  </label>
                  <textarea
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="궁금한 점이나 특히 알고 싶은 부분을 적어주세요."
                    className="w-full resize-none rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-[15px] leading-6 text-white outline-none placeholder:text-white/60 focus:border-[#d8b46a]/70"
                  />
                </div>

                {/* 입금 계좌 */}
                <div className="mb-4 rounded-[26px] border border-[#d8b46a]/30 bg-[#d8b46a]/[0.05] p-5 sm:p-6">
                  <div className="flex items-center justify-between">
                    <p className="text-[15px] font-semibold text-[#f0d18a]">입금 계좌</p>
                    <span className="rounded-full border border-[#d8b46a]/30 bg-[#d8b46a]/10 px-3 py-1 text-[13px] text-[#e7c982]">
                      계좌이체
                    </span>
                  </div>

                  <div className="mt-4 space-y-2 rounded-2xl border border-white/[0.06] bg-[#0a1019] p-4 text-[15px]">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[15px] text-white/65">은행</span>
                      <span className="font-semibold text-white">{bankInfo.bankName}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[15px] text-white/65">계좌번호</span>
                      <span className="font-semibold tracking-wide text-white">
                        {formatBankAccount(bankInfo.accountNumber)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[15px] text-white/65">예금주</span>
                      <span className="font-semibold text-white">{bankInfo.accountHolder}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] pt-2">
                      <span className="text-[15px] text-white/65">입금 금액</span>
                      <span className="font-bold text-[#f0d18a]">{formatPrice(selectedProduct.price)}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => copyText("account", bankInfo.accountNumber)}
                    className="mt-3 min-h-[44px] w-full touch-manipulation rounded-xl border border-[#d8b46a]/40 bg-[#d8b46a]/10 px-4 py-2.5 text-[15px] font-semibold text-[#e7c982] transition hover:bg-[#d8b46a]/20"
                  >
                    {copiedLabel === "account" ? "✓ 계좌번호가 복사되었습니다" : "계좌번호 복사하기"}
                  </button>
                  <p className="mt-2 text-[13px] leading-6 text-white/70">
                    주문 접수 후 발급되는 주문번호를 입금 메모에 남겨주시면 확인이 빠릅니다.
                  </p>
                </div>

                <label className="mb-4 flex items-start gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.025] p-4 text-[15px] leading-6 text-white/70">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="mt-1 accent-[#d8b46a]"
                  />
                  <span>
                    상품 내용과 계좌이체(무통장입금) 진행 방식을 확인했습니다.
                    입금 확인 후 분석이 시작되며, 디지털 콘텐츠 특성상 분석이 시작된 이후에는 환불이 제한될 수 있습니다.
                  </span>
                </label>

                {orderError && (
                  <div className="mb-4 rounded-2xl border border-red-400/20 bg-red-400/[0.06] p-4 text-[15px] leading-6 text-red-200">
                    {orderError}
                  </div>
                )}

                <button
                  type="button"
                  onClick={submitOrder}
                  disabled={orderLoading}
                  className="min-h-[56px] w-full touch-manipulation rounded-2xl border border-[#f1d58d]/70 bg-gradient-to-r from-[#c79b43] via-[#f0d18a] to-[#c79b43] px-6 py-4 text-base font-bold text-[#171107] shadow-[0_12px_35px_rgba(199,155,67,0.22)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50 sm:text-lg"
                >
                  {orderLoading ? "주문을 접수하고 있습니다..." : "주문 접수하기"}
                </button>

                <p className="mt-3 text-center text-[13px] leading-6 text-white/60">
                  주문 접수 단계에서는 결제가 이루어지지 않습니다. 안내된 계좌로 직접 입금해 주세요.
                </p>
              </>
            )}
          </div>
        </section>
      )}

      {/* ==================== ORDER COMPLETE ==================== */}
      {step === "order-complete" && (
        <section className="min-h-screen bg-[#070b13] px-4 py-6 sm:px-6 sm:py-12">
          <div className="mx-auto max-w-2xl">
            {!orderResult ? (
              <div className="rounded-[28px] border border-[#d8b46a]/25 bg-white/[0.035] p-6 text-center sm:p-8">
                <p className="text-[15px] text-white/60">확인할 주문 내역이 없습니다.</p>
                <button
                  onClick={() => setStep("products")}
                  className="mt-5 rounded-2xl border border-[#d8b46a]/40 bg-[#d8b46a]/10 px-5 py-3 text-[15px] font-bold text-[#e7c982]"
                >
                  상품 보러 가기
                </button>
              </div>
            ) : (
              <>
                <div className="mb-7 text-center">
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-emerald-400/40 bg-emerald-400/[0.08] text-2xl text-emerald-300">
                    ✓
                  </div>
                  <p className="mb-2 text-[15px] font-semibold tracking-[0.22em] text-[#d8b46a]">
                    ORDER RECEIVED
                  </p>
                  <h2 className="text-3xl font-semibold tracking-tight text-white">
                    주문이 접수되었습니다
                  </h2>
                  <p className="mt-3 text-[15px] leading-6 text-white/70">
                    아래 계좌로 입금해 주시면 확인 후 사주 리포트 제작이 시작됩니다.
                  </p>
                </div>

                <div className="mb-4 rounded-[26px] border border-[#d8b46a]/25 bg-white/[0.035] p-5 sm:p-6">
                  <div className="flex items-center justify-between border-b border-white/[0.07] pb-4">
                    <div>
                      <p className="text-[13px] tracking-[0.18em] text-[#d8b46a]">주문번호</p>
                      <p className="mt-1 text-lg font-bold tracking-wide text-white">
                        {orderResult.orderNumber}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText("order-number", orderResult.orderNumber)}
                      className="min-h-[40px] rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[13px] font-semibold text-white/60 transition hover:border-[#d8b46a]/40 hover:text-[#e7c982]"
                    >
                      {copiedLabel === "order-number" ? "✓ 복사됨" : "복사"}
                    </button>
                  </div>

                  <div className="mt-4 space-y-2 text-[15px]">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[15px] text-white/65">상품</span>
                      <span className="font-semibold text-white">{orderResult.productName}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[15px] text-white/65">금액</span>
                      <span className="font-bold text-[#f0d18a]">{formatPrice(orderResult.amount)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[15px] text-white/65">입금자명</span>
                      <span className="font-semibold text-white">{orderResult.depositorName}</span>
                    </div>
                  </div>
                </div>

                <div className="mb-4 rounded-[26px] border border-[#d8b46a]/25 bg-white/[0.035] p-5 sm:p-6">
                  <p className="text-[15px] font-semibold text-[#e7c982]">사주 리포트가 나오는 동안 안내</p>
                  <p className="mt-2 text-[15px] leading-6 text-white/75">
                    입금이 확인되면 아래 순서로 진행되며, 완성된 리포트는 입력하신 이메일로 보내드립니다.
                  </p>
                  <ol className="mt-4 space-y-3">
                    {[
                      ["1", "입금 확인", "입금자명과 주문번호를 확인합니다. 확인되면 바로 시작됩니다."],
                      ["2", "사주 원국 기점 상세 PDF 제작 · 오류 검증", "연주·월주·일주·시주 원국과 오행 분포를 기점으로 대운·세운·월별 흐름까지 페이지 제한 없이 제작하고, 필수 섹션·깨진 문자·PDF 무결성을 자동으로 검증합니다."],
                      ["3", "이메일로 PDF 발송 · 내 주문조회에서 다시보기", "검증을 통과한 PDF 리포트를 입력하신 이메일로 보내드리고, 사이트 상단 '내 주문조회'에서 진행 상황 확인·PDF 다시 다운로드도 할 수 있습니다."],
                    ].map(([no, title, desc]) => (
                      <li key={no} className="flex gap-3">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#d8b46a]/40 bg-[#d8b46a]/10 text-[13px] font-bold text-[#e7c982]">{no}</span>
                        <div>
                          <p className="text-[15px] font-semibold text-white">{title}</p>
                          <p className="mt-1 text-[13px] leading-6 text-white/70">{desc}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                  <div className="mt-4 space-y-1.5 rounded-xl border border-white/[0.06] bg-[#0a1019] p-3 text-[13px] leading-6 text-white/75">
                    <p><span className="text-[#d8b46a]">예상 소요 시간</span> · 입금 확인 후 보통 10~30분 이내 (영업시간 외 접수는 다음 날 오전)</p>
                    {orderResult.email && (
                      <p><span className="text-[#d8b46a]">발송 이메일</span> · <span className="font-semibold text-white/75">{orderResult.email}</span> (이메일 주소가 다르면 주문번호와 함께 문의해 주세요)</p>
                    )}
                    <p><span className="text-[#d8b46a]">문의</span> · 사이트 하단 고객센터, <a href={KAKAO_CHANNEL_URL} target="_blank" rel="noreferrer" className="font-semibold text-[#e7c982] underline underline-offset-2">카카오톡 채널 &lsquo;다온 사주&rsquo;</a> 또는 주문 안내 문자에 회신해 주세요. 문의 시 주문번호 <span className="font-semibold text-white/75">{orderResult.orderNumber}</span>를 알려주세요.</p>
                  </div>
                </div>

                <div className="mb-4 rounded-[26px] border border-[#d8b46a]/30 bg-[#d8b46a]/[0.05] p-5 sm:p-6">
                  <p className="text-[15px] font-semibold text-[#f0d18a]">입금 계좌</p>

                  <div className="mt-4 rounded-2xl border border-white/[0.06] bg-[#0a1019] p-4">
                    <p className="text-[15px] text-white/65">{orderResult.bank.bankName}</p>
                    <p className="mt-1 text-xl font-bold tracking-wide text-white">
                      {formatBankAccount(orderResult.bank.accountNumber)}
                    </p>
                    <p className="mt-1 text-[15px] text-white/70">예금주 {orderResult.bank.accountHolder}</p>
                    <p className="mt-3 text-[15px] font-semibold text-[#f0d18a]">
                      입금 금액 {formatPrice(orderResult.amount)}
                    </p>
                  </div>

                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => copyText("account-done", orderResult.bank.accountNumber)}
                      className="min-h-[46px] touch-manipulation rounded-xl border border-[#d8b46a]/40 bg-[#d8b46a]/10 px-4 py-2.5 text-[15px] font-semibold text-[#e7c982] transition hover:bg-[#d8b46a]/20"
                    >
                      {copiedLabel === "account-done" ? "✓ 계좌번호 복사됨" : "계좌번호 복사"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          "summary",
                          [
                            "[다온 사주 주문 안내]",
                            `주문번호: ${orderResult.orderNumber}`,
                            `상품: ${orderResult.productName} / ${formatPrice(orderResult.amount)}`,
                            `입금계좌: ${orderResult.bank.bankName} ${formatBankAccount(orderResult.bank.accountNumber)} (예금주: ${orderResult.bank.accountHolder})`,
                            `입금자명: ${orderResult.depositorName}`,
                          ].join("\n")
                        )
                      }
                      className="min-h-[46px] touch-manipulation rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-[15px] font-semibold text-white/70 transition hover:border-[#d8b46a]/40 hover:text-[#e7c982]"
                    >
                      {copiedLabel === "summary" ? "✓ 주문 안내 복사됨" : "주문 안내 복사"}
                    </button>
                  </div>
                </div>

                <div className="mb-4 rounded-[26px] border border-white/[0.07] bg-white/[0.025] p-5 sm:p-6">
                  <p className="text-[15px] font-semibold text-[#e7c982]">입금 안내</p>
                  <ol className="mt-3 space-y-2 text-[15px] leading-6 text-white/70">
                    {(orderResult.instructions.length > 0
                      ? orderResult.instructions
                      : [
                          `아래 계좌로 ${formatPrice(orderResult.amount)}을 입금해주세요.`,
                          `입금자명은 "${orderResult.depositorName}"으로 보내주세요.`,
                          `통장 메모(또는 송금 메모)에 주문번호 ${orderResult.orderNumber}를 적어주세요.`,
                          "입금이 확인되면 사주 원국 기점 상세 PDF 리포트를 제작·검증한 뒤 입력하신 이메일로 보내드립니다.",
                        ]
                    ).map((instruction, index) => (
                      <li key={index} className="flex gap-2">
                        <span className="text-[#d8b46a]">{index + 1}.</span>
                        <span>{instruction}</span>
                      </li>
                    ))}
                  </ol>
                  <p className="mt-4 rounded-xl border border-[#d8b46a]/20 bg-[#d8b46a]/[0.05] p-3 text-[13px] leading-6 text-white/75">
                    입금 확인 후 입력하신 이메일({orderResult.email || "주문서에 입력하신 이메일"})로 오류 검증을 통과한 PDF 리포트를 보내드립니다.
                    주문번호를 함께 보관해 주세요. 사이트 상단의 <a href={`/orders?orderNumber=${encodeURIComponent(orderResult.orderNumber)}`} className="font-semibold text-[#e7c982] underline decoration-[#d8b46a]/40 underline-offset-2">내 주문조회</a>에서 주문번호와 연락처로 진행 상황을 확인하고 PDF를 다시 다운로드할 수 있습니다.
                  </p>
                </div>

                <a
                  href={`/orders?orderNumber=${encodeURIComponent(orderResult.orderNumber)}`}
                  className="mb-2.5 block rounded-2xl border border-emerald-400/40 bg-emerald-400/[0.08] px-5 py-4 text-center font-bold text-emerald-200 transition hover:bg-emerald-400/[0.15]"
                >
                  내 주문조회 · 진행 상황 확인 / PDF 다시보기 →
                </a>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <button
                    onClick={() => setStep("home")}
                    className="rounded-2xl border border-white/10 bg-white/[0.035] px-5 py-4 font-bold text-white/75 transition hover:border-[#d8b46a]/30 hover:bg-white/[0.06]"
                  >
                    홈으로
                  </button>
                  <button
                    onClick={() => {
                      setSelectedProductId("");
                      setStep("products");
                      scrollToTop();
                    }}
                    className="rounded-2xl border border-[#d8b46a]/40 bg-[#d8b46a]/10 px-5 py-4 font-bold text-[#e7c982] transition hover:bg-[#d8b46a]/15"
                  >
                    다른 상품 보기
                  </button>
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {step === "service" && (
        <section className="min-h-screen bg-[#070b13] px-5 py-10 sm:px-6 sm:py-14">
          <div className="mx-auto max-w-4xl">
            <button onClick={() => setStep("home")} className="mb-8 text-[15px] text-white/70 hover:text-[#e7c982]">← 홈으로</button>
            <div className="mb-10 text-center">
              <p className="text-[15px] font-semibold tracking-[0.22em] text-[#d8b46a]">SERVICE</p>
              <h2 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">다온 사주 서비스 소개</h2>
              <p className="mx-auto mt-4 max-w-2xl text-[15px] leading-7 text-white/70">
                생년월일과 태어난 시간을 바탕으로 사주 원국과 오행을 확인하고 AI가 이해하기 쉬운 형태로 내용을 정리합니다.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                ["01", "사주 원국", "년주·월주·일주·시주를 확인합니다."],
                ["02", "오행 분석", "목·화·토·금·수의 분포를 확인합니다."],
                ["03", "상세 분석", "재물운·직업운·관계·흐름 등을 확장합니다."],
              ].map(([n, t, d]) => (
                <div
                  key={n}
                  className="rounded-[24px] border border-[#d8b46a]/15 bg-white/[0.035] p-5 sm:p-6"
                >
                  <p className="text-[15px] tracking-[0.2em] text-[#d8b46a]">{n}</p>
                  <h3 className="mt-3 text-lg font-semibold text-white">{t}</h3>
                  <p className="mt-3 text-[15px] leading-6 text-white/70">{d}</p>
                </div>
              ))}
            </div>
            <div className="mt-5 rounded-[26px] border border-[#d8b46a]/20 bg-white/[0.035] p-5 sm:p-6">
              <h3 className="text-lg font-semibold text-[#f0d18a]">이용 전 안내</h3>
              <p className="mt-3 text-[15px] leading-7 text-white/75">
                다온 사주 결과는 전통적인 사주 해석을 참고한 콘텐츠이며 미래를 확정적으로 예측하는 자료가 아닙니다.
              </p>
            </div>
          </div>
        </section>
      )}

      {step === "guide" && (
        <section className="min-h-screen bg-[#070b13] px-5 py-10 sm:px-6 sm:py-14">
          <div className="mx-auto max-w-3xl">
            <button
              onClick={() => setStep("home")}
              className="mb-8 text-[15px] text-white/70 hover:text-[#e7c982]"
            >
              ← 홈으로
            </button>

            <div className="mb-10 text-center">
              <p className="text-[15px] font-semibold tracking-[0.22em] text-[#d8b46a]">
                GUIDE
              </p>

              <h2 className="mt-3 text-3xl font-semibold text-white">
                이용안내
              </h2>

              <p className="mx-auto mt-4 max-w-xl text-[15px] leading-7 text-white/70">
                간단한 정보 입력부터 무료 사주 분석, 유료 상품 주문까지
                순서대로 이용할 수 있습니다.
              </p>
            </div>

            <div className="space-y-3">
              {[
                [
                  "1. 정보 입력",
                  "생년월일, 태어난 시간(시진), 성별을 입력합니다."
                ],
                [
                  "2. 무료 분석",
                  "사주 원국과 오행, 기본 AI 분석 결과를 무료로 확인합니다."
                ],
                [
                  "3. 상품 선택",
                  "연애운·재물·직업운·상세 분석·궁합·종합 분석 중 원하는 상품을 선택합니다."
                ],
                [
                  "4. 주문서 작성 · 계좌이체",
                  "연락처·이메일·입금자명을 입력해 주문을 접수하면 주문번호와 입금 계좌가 안내됩니다. 안내된 계좌로 직접 입금해 주세요."
                ],
                [
                  "5. 입금 확인 후 결과",
                  "입금이 확인되면 사주 원국을 기점으로 상세 PDF 리포트를 제작하고 자동 오류 검증을 거친 뒤 입력하신 이메일로 보내드립니다. 사이트 상단 '내 주문조회'에서 주문번호와 연락처로 진행 상황을 확인하고 PDF를 다시 다운로드할 수도 있습니다."
                ],
              ].map(([t, d]) => (
                <div
                  key={t}
                  className="rounded-2xl border border-white/[0.06] bg-white/[0.035] p-5"
                >
                  <h3 className="font-semibold text-[#f0d18a]">
                    {t}
                  </h3>

                  <p className="mt-2 text-[15px] leading-6 text-white/70">
                    {d}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-6 rounded-2xl border border-[#d8b46a]/15 bg-[#d8b46a]/[0.04] p-5">
              <p className="text-[15px] font-semibold text-[#d8b46a]">
                이용 시 참고해주세요
              </p>

              <p className="mt-2 text-[15px] leading-6 text-white/70">
                다온 사주 결과는 전통적인 사주 해석을 참고한 콘텐츠이며,
                미래를 확정적으로 예측하거나 중요한 의사결정을 대신하는 자료가 아닙니다.
              </p>
            </div>
          </div>
        </section>
      )}

      {step === "support" && (
        <section className="min-h-screen bg-[#070b13] px-5 py-10 sm:px-6 sm:py-14">
          <div className="mx-auto max-w-2xl">
            <button onClick={() => setStep("home")} className="mb-8 text-[15px] text-white/70 hover:text-[#e7c982]">← 홈으로</button>
            <div className="rounded-[28px] border border-[#d8b46a]/20 bg-white/[0.035] p-6 sm:p-8">
              <p className="text-[15px] font-semibold tracking-[0.22em] text-[#d8b46a]">SUPPORT</p>
              <h2 className="mt-3 text-3xl font-semibold text-white">고객 문의</h2>
              <p className="mt-3 text-[15px] leading-6 text-white/70">
                서비스 이용 중 궁금한 점이나 결제·입금, PDF 수령, 환불 문의를 전용 고객 문의 페이지에서 남길 수 있습니다.
                답변이 등록되면 문의 번호와 조회 비밀번호로 확인할 수 있습니다.
              </p>
              <div className="mt-7 grid gap-2.5 sm:grid-cols-2">
                <a
                  href="/support"
                  className="flex min-h-[54px] items-center justify-center rounded-2xl bg-gradient-to-r from-[#c79b43] via-[#f0d18a] to-[#c79b43] px-5 py-4 font-bold text-[#171107]"
                >
                  고객 문의 작성·확인하기
                </a>
                <a
                  href="/orders"
                  className="flex min-h-[54px] items-center justify-center rounded-2xl border border-[#d8b46a]/40 bg-[#d8b46a]/10 px-5 py-4 font-bold text-[#e7c982]"
                >
                  내 주문조회
                </a>
              </div>
            </div>
          </div>
        </section>
      )}

      {step === "legal" && (
        <section className="min-h-screen bg-[#070b13] px-5 py-10 sm:px-6 sm:py-14">
          <div className="mx-auto max-w-3xl">
            <button onClick={() => setStep("home")} className="mb-8 text-[15px] text-white/70 hover:text-[#e7c982]">← 홈으로</button>
            <div className="mb-6 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              {[
                ["terms", "이용약관"], ["privacy", "개인정보처리방침"], ["refund", "환불정책"], ["business", "사업자 정보"]
              ].map(([key, label]) => (
                <button key={key} onClick={() => setLegalPage(key as typeof legalPage)} className={`min-h-[44px] touch-manipulation rounded-full border px-3 py-2 text-[15px] font-medium sm:px-4 ${
                  legalPage === key
                    ? "border-[#d8b46a] bg-[#d8b46a]/10 text-[#f0d18a]"
                    : "border-white/10 text-white/70"
                }`}>{label}</button>
              ))}
            </div>
            <div className="rounded-[28px] border border-[#d8b46a]/20 bg-white/[0.035] p-6 sm:p-8">
              {legalPage === "terms" && <div><h2 className="text-2xl font-semibold text-white">이용약관</h2><div className="mt-6 space-y-5 text-[15px] leading-7 text-white/75"><p><b className="text-[#e7c982]">제1조 목적</b><br/>본 약관은 다온 사주 서비스의 이용과 관련한 기본적인 사항을 정하는 것을 목적으로 합니다.</p><p><b className="text-[#e7c982]">제2조 서비스의 성격</b><br/>본 서비스는 사주 해석을 참고한 AI 콘텐츠를 제공합니다. 결과는 오락 및 참고 목적이며 특정 미래를 보장하지 않습니다.</p><p><b className="text-[#e7c982]">제3조 유료 서비스</b><br/>유료 서비스는 계좌이체(무통장입금)로 주문을 접수하며, 상품 내용과 가격은 주문 화면에 표시합니다. 입금이 확인된 후 분석이 시작됩니다.</p></div></div>}
              {legalPage === "privacy" && <div><h2 className="text-2xl font-semibold text-white">개인정보처리방침</h2><div className="mt-6 space-y-5 text-[15px] leading-7 text-white/75"><p><b className="text-[#e7c982]">수집 항목</b><br/>사주 분석에 필요한 생년월일·태어난 시간·성별, 주문 접수를 위한 이름·연락처·이메일·입금자명을 수집합니다.</p><p><b className="text-[#e7c982]">이용 목적</b><br/>사주 분석 제공, 주문·입금 확인, 결과 발송, 서비스 운영 및 문의 응대를 위한 목적으로 사용합니다.</p><p><b className="text-[#e7c982]">보관 및 파기</b><br/>실제 운영 시 항목별 보관 기간과 파기 절차를 법령 및 서비스 정책에 맞게 확정합니다.</p></div></div>}
              {legalPage === "refund" && <div><h2 className="text-2xl font-semibold text-white">환불정책</h2><div className="mt-6 space-y-5 text-[15px] leading-7 text-white/75"><p><b className="text-[#e7c982]">입금 전</b><br/>상품 내용과 가격을 확인한 후 주문할 수 있으며, 입금 전에는 주문을 취소할 수 있습니다.</p><p><b className="text-[#e7c982]">입금 후</b><br/>분석이 시작되기 전까지는 환불이 가능합니다. 분석이 시작된 이후에는 디지털 콘텐츠 제공이 개시된 것으로 보아 환불이 제한될 수 있으며, 이 경우 주문 화면과 주문 안내에 명확히 표시합니다.</p></div></div>}
              {legalPage === "business" && <div><h2 className="text-2xl font-semibold text-white">사업자 정보</h2><div className="mt-6 rounded-2xl border border-white/[0.06] bg-[#0a1019] p-5 text-[15px] leading-8 text-white/70"><p>브랜드명: <span className="text-white/70">{BUSINESS_INFO.brandName}</span></p><p>상호: <span className="text-white/70">{BUSINESS_INFO.operatorName} ({BUSINESS_INFO.taxType})</span></p><p>대표자: <span className="text-white/70">{BUSINESS_INFO.representative}</span></p><p>사업자등록번호: <span className="text-white/70">{BUSINESS_INFO.registrationNumber}</span></p><p>사업장 소재지: <span className="text-white/70">{BUSINESS_INFO.address}</span></p></div></div>}
            </div>
          </div>
        </section>
      )}

    </main>
  );
}
