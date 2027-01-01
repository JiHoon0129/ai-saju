import Link from "next/link";
import type { ReactNode } from "react";
import { BUSINESS_INFO, BUSINESS_NAME_LINE } from "@/lib/business-info";
import { GUIDE_PAGES, type FaqItem, type GuideHref } from "@/lib/seo";
import RecentOrders from "@/components/RecentOrders";
import AuthNav from "@/components/AuthNav";
import SampleShowcase from "@/components/SampleShowcase";
import {
  KAKAO_CHANNEL_URL,
  SAMPLE_PDF_URL,
} from "@/lib/site-links";

function BrandMark() {
  return (
    <Link href="/" className="group flex items-center gap-2.5" aria-label={`${BUSINESS_INFO.brandName} 홈`}>
      <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#d8b46a]/60 bg-[#0b1019]/70 text-base text-[#e7c982] transition group-hover:border-[#e7c982]">
        ☯
      </span>
      <span className="text-lg font-semibold tracking-[0.12em] text-[#ead29a] sm:text-xl">
        {BUSINESS_INFO.brandName}
      </span>
    </Link>
  );
}

export function LandingHeader({ active }: { active?: GuideHref }) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#070b13]/90 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-5 py-3.5 sm:px-8">
        <div className="flex items-center justify-between gap-3">
          <BrandMark />
          <nav className="hidden items-center gap-5 text-[15px] font-medium text-white/70 lg:flex" aria-label="운세 가이드">
            {GUIDE_PAGES.map((page) => (
              <Link
                key={page.href}
                href={page.href}
                className={
                  active === page.href
                    ? "text-[#e8cc8d] transition hover:text-white"
                    : "transition hover:text-[#e8cc8d]"
                }
              >
                {page.label}
              </Link>
            ))}
            <Link
              href="/support"
              className="transition hover:text-[#e8cc8d]"
            >
              고객 문의
            </Link>
            <a
              href={SAMPLE_PDF_URL}
              target="_blank"
              rel="noreferrer"
              className="transition hover:text-[#e8cc8d]"
            >
              샘플 PDF
            </a>
            <Link
              href="/?start=1"
              className="rounded-full border border-[#d8b46a]/50 bg-[#0a1019]/60 px-4 py-1.5 text-[15px] font-semibold text-[#ead29a] transition hover:border-[#e8cc8d] hover:bg-[#151b25]/75"
            >
              무료 사주 보기
            </Link>
          </nav>
          <div className="flex items-center gap-2">
            <AuthNav className="hidden sm:inline-flex" />
            <Link
              href="/?start=1"
              className="rounded-full border border-[#d8b46a]/50 bg-[#0a1019]/60 px-3.5 py-2 text-[15px] font-semibold text-[#ead29a] transition hover:border-[#e8cc8d] lg:hidden"
            >
              무료 사주 보기
            </Link>
            <details className="relative lg:hidden">
              <summary
                aria-label="메뉴 열기"
                className="flex min-h-[44px] min-w-[44px] cursor-pointer list-none items-center justify-center rounded-full border border-white/20 bg-[#0a1019]/60 px-3 text-[15px] font-semibold text-white/85 transition hover:border-[#d8b46a]/50 hover:text-[#ead29a] [&::-webkit-details-marker]:hidden"
              >
                ☰ 메뉴
              </summary>
              <nav
                aria-label="모바일 메뉴"
                className="absolute right-0 z-50 mt-3 w-72 max-w-[calc(100vw-2.5rem)] rounded-2xl border border-[#d8b46a]/30 bg-[#08101b] p-2.5 text-left shadow-[0_20px_60px_rgba(0,0,0,0.55)]"
              >
                <Link href="/?start=1" className="block min-h-[48px] rounded-xl px-4 py-3 text-base font-semibold text-[#ead29a] hover:bg-white/[0.06]">무료 사주 보기</Link>
                <Link href="/" className="block min-h-[48px] rounded-xl px-4 py-3 text-base text-white/85 hover:bg-white/[0.06] hover:text-[#ead29a]">홈</Link>
                {GUIDE_PAGES.map((page) => (
                  <Link
                    key={page.href}
                    href={page.href}
                    className={`block min-h-[48px] rounded-xl px-4 py-3 text-base hover:bg-white/[0.06] hover:text-[#ead29a] ${
                      active === page.href ? "font-semibold text-[#f0d18a]" : "text-white/85"
                    }`}
                  >
                    {page.label}
                  </Link>
                ))}
                <div className="my-2 border-t border-white/10" />
                <a href={SAMPLE_PDF_URL} target="_blank" rel="noreferrer" className="block min-h-[48px] rounded-xl px-4 py-3 text-base text-white/85 hover:bg-white/[0.06] hover:text-[#ead29a]">샘플 PDF (4쪽)</a>
                <Link href="/support" className="block min-h-[48px] rounded-xl px-4 py-3 text-base text-white/85 hover:bg-white/[0.06] hover:text-[#ead29a]">고객 문의</Link>
                <a href={KAKAO_CHANNEL_URL} target="_blank" rel="noreferrer" className="block min-h-[48px] rounded-xl px-4 py-3 text-base font-semibold text-[#e7c982] hover:bg-white/[0.06]">💬 카카오톡 채널 상담</a>
                <div className="my-2 border-t border-white/10" />
                <Link href="/orders" className="block min-h-[48px] rounded-xl px-4 py-3 text-base text-white/85 hover:bg-white/[0.06] hover:text-[#ead29a]">내 주문조회</Link>
                <Link href="/mypage" className="block min-h-[48px] rounded-xl px-4 py-3 text-base text-white/85 hover:bg-white/[0.06] hover:text-[#ead29a]">마이페이지</Link>
                <Link href="/login" className="block min-h-[48px] rounded-xl px-4 py-3 text-base text-white/85 hover:bg-white/[0.06] hover:text-[#ead29a]">로그인 / 회원가입</Link>
              </nav>
            </details>
          </div>
        </div>
      </div>
    </header>
  );
}

export function LandingBreadcrumb({ label }: { label: string }) {
  return (
    <nav aria-label="breadcrumb" className="mb-6 flex flex-wrap items-center gap-1.5 text-[13px] text-white/65 sm:text-[15px]">
      <Link href="/" className="hover:text-[#d8b46a]">
        홈
      </Link>
      <span className="text-white/55">/</span>
      <span className="text-white/60">{label}</span>
    </nav>
  );
}

export function SectionCard({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-[24px] border border-[#d8b46a]/15 bg-white/[0.035] p-5 sm:p-7 ${className}`}
    >
      {children}
    </section>
  );
}

export function SectionTitle({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div>
      {eyebrow && (
        <p className="text-[13px] font-semibold tracking-[0.2em] text-[#d8b46a]">{eyebrow}</p>
      )}
      <h2 className="mt-2 text-xl font-semibold text-white sm:text-2xl">{title}</h2>
      {children && <div className="mt-3 text-[15px] leading-7 text-white/70">{children}</div>}
    </div>
  );
}

export function FaqSection({ faqs }: { faqs: FaqItem[] }) {
  return (
    <SectionCard>
      <SectionTitle eyebrow="FAQ" title="자주 묻는 질문" />
      <div className="mt-5 space-y-2.5">
        {faqs.map((faq) => (
          <details
            key={faq.question}
            className="group rounded-2xl border border-white/[0.07] bg-[#08101b]/60 px-4 py-3.5 sm:px-5"
          >
            <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-[15px] font-semibold leading-6 text-white sm:text-[15px]">
              <span>{faq.question}</span>
              <span
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-base leading-none text-[#d8b46a] transition group-open:rotate-45"
              >
                +
              </span>
            </summary>
            <p className="mt-3 break-keep border-t border-white/[0.06] pt-3 text-[15px] leading-7 text-white/70">
              {faq.answer}
            </p>
          </details>
        ))}
      </div>
    </SectionCard>
  );
}

export function LandingCta({
  eyebrow = "FREE SAJU",
  title,
  description,
  priceNote,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  priceNote?: string;
}) {
  return (
    <section className="rounded-[26px] border border-[#d8b46a]/30 bg-[radial-gradient(circle_at_50%_0%,rgba(216,180,106,0.16),transparent_65%)] bg-[#08101b]/70 p-6 text-center sm:p-9">
      <p className="text-[13px] font-semibold tracking-[0.22em] text-[#d8b46a]">{eyebrow}</p>
      <h2 className="mt-3 text-2xl font-semibold text-white sm:text-3xl">{title}</h2>
      <p className="mx-auto mt-3 max-w-xl break-keep text-[15px] leading-7 text-white/70">{description}</p>
      {priceNote && (
        <p className="mx-auto mt-3 max-w-xl break-keep text-[15px] leading-6 text-white/70">{priceNote}</p>
      )}
      <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <Link
          href="/?start=1"
          className="inline-flex w-full items-center justify-center rounded-2xl bg-gradient-to-r from-[#c79b43] via-[#f0d18a] to-[#c79b43] px-8 py-4 text-base font-bold text-[#171107] shadow-[0_12px_35px_rgba(199,155,67,0.22)] transition hover:brightness-105 sm:w-auto"
        >
          무료 AI 사주 맛보기 →
        </Link>
        <Link
          href="/"
          className="inline-flex w-full items-center justify-center rounded-2xl border border-white/15 px-6 py-4 text-[15px] font-semibold text-white/75 transition hover:border-[#d8b46a]/60 hover:text-[#ead29a] sm:w-auto"
        >
          홈에서 상품 안내 보기
        </Link>
      </div>
      <p className="mt-4 text-[13px] leading-6 text-white/60">
        생년월일과 태어난 시간(시진)을 입력하면 사주 원국과 오행을 무료로 확인할 수 있습니다.
      </p>
    </section>
  );
}

export function LandingFooter() {
  return (
    <footer className="mt-14 border-t border-white/10 bg-[#050810] px-5 pb-8 pt-10 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-6 sm:grid-cols-[1.1fr_1fr]">
          <div>
            <BrandMark />
            <p className="mt-3 max-w-md break-keep text-[15px] leading-6 text-white/65">
              생년월일과 태어난 시간을 바탕으로 사주 원국과 오행을 살펴보고, AI가 이해하기 쉬운
              말로 풀이해 드립니다.
            </p>
          </div>
          <div>
            <p className="text-[13px] font-semibold tracking-[0.18em] text-[#d8b46a]">운세 가이드</p>
            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[15px] text-white/70">
              {GUIDE_PAGES.map((page) => (
                <Link key={page.href} href={page.href} className="hover:text-[#e8cc8d]">
                  {page.label}
                </Link>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-white/70 sm:text-[15px]">
              <Link href="/" className="hover:text-[#d8b46a]">
                홈
              </Link>
              <Link href="/orders" className="hover:text-[#d8b46a]">
                내 주문조회
              </Link>
              <Link href="/support" className="hover:text-[#d8b46a]">
                고객 문의
              </Link>
              <a href={KAKAO_CHANNEL_URL} target="_blank" rel="noreferrer" className="font-semibold text-[#e7c982] hover:text-white">
                카카오톡 채널
              </a>
              <a href={SAMPLE_PDF_URL} target="_blank" rel="noreferrer" className="hover:text-[#d8b46a]">
                샘플 PDF
              </a>
              <Link href="/mypage" className="hover:text-[#d8b46a]">
                마이페이지
              </Link>
              <Link href="/login" className="hover:text-[#d8b46a]">
                로그인
              </Link>
              <Link href="/terms" className="hover:text-[#d8b46a]">
                이용약관
              </Link>
              <Link href="/privacy" className="hover:text-[#d8b46a]">
                개인정보 처리방침
              </Link>
              <Link href="/refund" className="hover:text-[#d8b46a]">
                환불정책
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-8 border-t border-white/10 pt-6 text-center">
          <div className="space-y-1.5 text-[13px] leading-6 text-white/60 sm:text-[15px] sm:leading-6">
            <p className="text-[13px] font-semibold tracking-[0.04em] text-[#e7c982]/95 sm:text-[15px]">
              {BUSINESS_NAME_LINE}
            </p>
            <p className="break-keep">
              <span className="text-white/60">대표자</span> {BUSINESS_INFO.representative}
              <span className="mx-2 text-white/45">|</span>
              <span className="text-white/60">사업자등록번호</span> {BUSINESS_INFO.registrationNumber}
              <span className="mx-2 text-white/45">|</span>
              <span className="text-white/60">간이과세자</span>
            </p>
            <p className="break-keep">
              <span className="text-white/60">사업장 소재지</span> {BUSINESS_INFO.address}
            </p>
          </div>
          <p className="mx-auto mt-5 max-w-2xl break-keep text-[13px] leading-6 text-white/60">
            다온 사주의 모든 운세 콘텐츠는 전통 사주 해석을 참고한 정보로, 미래를 확정적으로
            예측하거나 중요한 의사결정의 유일한 근거로 사용할 수 없습니다. 결과는 참고용으로
            활용해 주세요.
          </p>
        </div>
      </div>
    </footer>
  );
}

export function LandingShell({
  active,
  jsonLd,
  children,
}: {
  active: GuideHref;
  jsonLd: Record<string, unknown>;
  children: ReactNode;
}) {
  const json = JSON.stringify(jsonLd).replace(/</g, "\\u003c");
  return (
    <div className="flex min-h-screen flex-col bg-[#070b13] text-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
      <LandingHeader active={active} />
      <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-8 sm:px-8 sm:py-12">{children}</main>
      <div className="mx-auto w-full max-w-4xl px-5 pb-10 sm:px-8">
        <SampleShowcase compact />
        <div className="mt-4">
          <RecentOrders compact />
        </div>
      </div>
      <LandingFooter />
    </div>
  );
}
