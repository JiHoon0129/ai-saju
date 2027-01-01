import Link from "next/link";
import {
  getPublicRecentOrders,
  type PublicRecentOrdersPayload,
} from "@/lib/public-orders";

/**
 * "최근 실제 신청 현황" 섹션.
 * 저장된 실제 입금 확인 주문만 마스킹해서 보여 줍니다. (가짜·더미 내역 없음)
 * 실제 유료 주문이 0건이면 박스 자체를 숨기고, 1건 이상부터 자동으로 노출합니다.
 */
export default async function RecentOrders({
  data,
  compact = false,
}: {
  data?: PublicRecentOrdersPayload;
  compact?: boolean;
}) {
  const payload = data ?? (await getPublicRecentOrders());
  const orders = payload.orders;
  const hasOrders = orders.length > 0;
  const totalPaid = Number(payload.totalPaid) || 0;
  const freeUsage = Number(payload.freeUsage) || 0;

  // 유료 주문이 아직 없으면 "아무도 신청하지 않았다"는 인상을 주지 않도록 노출하지 않습니다.
  if (!hasOrders || totalPaid === 0) {
    return null;
  }

  return (
    <section
      id="recent-real-orders"
      aria-label="최근 실제 신청 현황"
      className={`w-full rounded-[26px] border border-[#d8b46a]/20 bg-[#08101b]/55 ${
        compact ? "p-4 sm:p-5" : "p-5 sm:p-7"
      } backdrop-blur-md`}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] font-semibold tracking-[0.22em] text-[#d8b46a]">
            REAL ORDERS
          </p>
          <h2 className="mt-1.5 text-lg font-semibold text-white sm:text-xl">
            최근 실제 신청 현황
          </h2>
        </div>
        <p className="break-keep text-[15px] leading-6 text-white/65 sm:max-w-sm sm:text-right">
          실제 입금이 확인된 유료 주문만 표시합니다. 이름은 첫 글자 외 마스킹하며, 테스트·예시
          내역은 포함하지 않습니다.
        </p>
      </div>

      <ul className="mt-5 divide-y divide-white/[0.07] overflow-hidden rounded-2xl border border-white/[0.07] bg-[#050a12]/50">
        {orders.map((order, index) => (
          <li
            key={`${order.orderedAt}-${order.maskedName}-${index}`}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 text-[15px]"
          >
            <span className="flex items-center gap-2.5">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#d8b46a]/35 bg-[#d8b46a]/[0.07] text-[13px] text-[#e7c982]">
                ✓
              </span>
              <span className="font-semibold text-white/90">{order.maskedName}</span>
              <span className="text-white/70">{order.productName}</span>
            </span>
            <span className="font-mono text-[13px] tracking-tight text-white/60">
              {order.orderedAt}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[13px] text-white/65">
        <span>
          실제 입금 확인 누적 {totalPaid.toLocaleString("ko-KR")}건
          {totalPaid > orders.length ? ` · 최근 ${orders.length}건 표시` : ""}
          {freeUsage >= 10
            ? ` · 무료 사주 분석 누적 ${freeUsage.toLocaleString("ko-KR")}회`
            : ""}
        </span>
        <Link href="/support" className="text-[#e7c982] hover:text-white">
          문의·답변 확인 →
        </Link>
      </div>
    </section>
  );
}
