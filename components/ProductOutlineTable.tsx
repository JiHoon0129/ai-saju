import { formatPrice } from "@/lib/admin-products";
import { getProductOutline } from "@/lib/product-outline";
import type { PublicProduct } from "@/lib/site-types";

/**
 * 상품별 차례(목차)·예상 쪽수표.
 * 차례는 실제 리포트 생성 기준(lib/report-spec.ts)과 같고, 쪽수는 목표 분량으로 계산한 예상 범위입니다.
 */
export default function ProductOutlineTable({
  products,
}: {
  products: PublicProduct[];
}) {
  const rows = products
    .map((product) => ({ product, outline: getProductOutline(product.id) }))
    .filter(
      (row): row is { product: PublicProduct; outline: NonNullable<ReturnType<typeof getProductOutline>> } =>
        Boolean(row.outline)
    );

  if (rows.length === 0) return null;

  return (
    <section
      id="product-outline-table"
      aria-label="상품별 차례와 쪽수표"
      className="mt-6 w-full scroll-mt-6 rounded-[26px] border border-[#d8b46a]/25 bg-white/[0.035] p-5 sm:p-7"
    >
      <p className="text-[13px] font-semibold tracking-[0.2em] text-[#d8b46a]">
        CONTENTS &amp; PAGES
      </p>
      <h3 className="mt-1.5 text-xl font-semibold text-white sm:text-2xl">
        상품별 차례·쪽수표
      </h3>
      <p className="mt-2 break-keep text-[13px] leading-6 text-white/70 sm:text-sm">
        모든 리포트는 &lsquo;1. 사주 원국 요약&rsquo;으로 시작하고, 아래 차례 순서대로 AI가
        작성한 뒤 자동 검증을 거쳐 PDF로 만들어집니다. 쪽수는 글자 수에 따라 달라질 수 있는
        예상 범위입니다.
      </p>

      <div className="mt-5 overflow-x-auto rounded-2xl border border-white/10">
        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
          <thead>
            <tr className="bg-[#0b1320] text-[13px] text-[#e7c982]">
              <th scope="col" className="px-4 py-3 font-semibold">상품</th>
              <th scope="col" className="px-4 py-3 font-semibold">예상 쪽수</th>
              <th scope="col" className="px-4 py-3 font-semibold">차례 (섹션 구성)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ product, outline }) => (
              <tr
                key={product.id}
                className="border-t border-white/10 align-top text-white/85"
              >
                <td className="px-4 py-4">
                  <span className="block font-semibold text-white">{product.name}</span>
                  <span className="mt-1 block text-[13px] font-bold text-[#f0d18a]">
                    {formatPrice(product.price)}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-4">
                  <span className="font-semibold text-white">
                    A4 약 {outline.pageMin}~{outline.pageMax}쪽
                  </span>
                  <span className="mt-1 block text-[13px] text-white/65">
                    총 {outline.sectionCount}개 섹션
                  </span>
                </td>
                <td className="px-4 py-4">
                  <ol className="space-y-1 text-[13px] leading-6 text-white/75">
                    {outline.sections.map((section) => (
                      <li key={section}>{section}</li>
                    ))}
                  </ol>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[13px] leading-6 text-white/60">
        ※ 예상 쪽수는 각 상품의 목표 분량(최소 글자 수)을 기준으로 계산한 범위이며, 실제 PDF 쪽수는
        완성된 내용에 따라 달라집니다.
      </p>
    </section>
  );
}
