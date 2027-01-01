import Image from "next/image";
import { SAMPLE_PAGES, SAMPLE_PDF_URL } from "@/lib/site-links";

/**
 * 실제 샘플 4쪽 미리보기 (public/sample/).
 * 예시본 PDF와 페이지 PNG를 그대로 보여 줍니다. (서버·클라이언트 모두에서 사용 가능)
 */
export default function SampleShowcase({
  compact = false,
  id = "sample-preview",
}: {
  compact?: boolean;
  id?: string;
}) {
  return (
    <section
      id={id}
      aria-label="실제 샘플 4쪽 미리보기"
      className={`w-full rounded-[26px] border border-[#d8b46a]/25 bg-white/[0.035] ${
        compact ? "p-5 sm:p-6" : "p-5 sm:p-7"
      }`}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] font-semibold tracking-[0.2em] text-[#d8b46a]">
            SAMPLE REPORT
          </p>
          <h3 className="mt-1.5 text-xl font-semibold text-white sm:text-2xl">
            실제 샘플 4쪽 미리보기
          </h3>
        </div>
        <p className="break-keep text-[13px] leading-6 text-white/70 sm:max-w-md sm:text-right">
          가상 인물로 만든 예시본입니다. 실제 리포트는 신청하신 생년월일시로 상품별
          차례에 따라 새로 작성합니다.
        </p>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {SAMPLE_PAGES.map((page, index) => (
          <a
            key={page.src}
            href={page.src}
            target="_blank"
            rel="noreferrer"
            className="group block overflow-hidden rounded-2xl border border-[#d8b46a]/25 bg-[#0a1019] transition hover:border-[#e7c982]/70"
            aria-label={`샘플 ${index + 1}쪽 ${page.label} 크게 보기`}
          >
            <Image
              src={page.src}
              alt={`다온 사주 리포트 샘플 ${index + 1}쪽 — ${page.label}`}
              width={827}
              height={1170}
              sizes="(max-width: 640px) 45vw, 220px"
              className="h-auto w-full"
            />
            <span className="block border-t border-white/10 px-3 py-2 text-[13px] font-medium text-white/75 group-hover:text-[#ead29a]">
              {index + 1}쪽 · {page.label}
            </span>
          </a>
        ))}
      </div>

      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <p className="break-keep text-[13px] leading-6 text-white/65">
          썸네일을 누르면 크게 볼 수 있습니다. 예시본은 2027 신년운세 리포트 4쪽 기준입니다.
        </p>
        <div className="flex flex-wrap gap-2">
          <a
            href={SAMPLE_PDF_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[46px] items-center justify-center rounded-2xl border border-[#d8b46a]/50 bg-[#d8b46a]/10 px-5 py-3 text-sm font-bold text-[#e7c982] transition hover:bg-[#d8b46a]/20"
          >
            샘플 PDF 열기 (4쪽)
          </a>
          {!compact && (
            <a
              href="#product-outline-table"
              className="inline-flex min-h-[46px] items-center justify-center rounded-2xl border border-white/20 bg-white/[0.04] px-5 py-3 text-sm font-semibold text-white/85 transition hover:border-[#d8b46a]/50 hover:text-[#e7c982]"
            >
              상품별 차례·쪽수 보기 ↓
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
