import Link from "next/link";
import {
  getPublicRecentOrders,
  type PublicRecentOrdersPayload,
} from "@/lib/public-orders";

/**
 * "최근 실제 신청 현황" 섹션.
 * 저장된 실제 입금 확인 주문만 마스킹해서 보여 줍니다. (가짜·더미 내역 없음)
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
  const freeUsage = Number(payload.freeUsage) || 0;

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
          <p className="text-[11px] font-semibold tracking-[0.22em] text-[#d8b46a]">
            REAL ORDERS
          </p>
          <h2 className="mt-1.5 text-lg font-semibold text-white sm:text-xl">
            최근 실제 신청 현황
          </h2>
        </div>
        <p className="break-keep text-[11px] leading-5 text-white/40 sm:max-w-sm sm:text-right">
          실제 입금이 확인된 유료 주문만 표시합니다. 이름은 첫 글자 외 마스킹하며, 테스트·예시
          내역은 포함하지 않습니다.
        </p>
      </div>

      {hasOrders ? (
        <>
          <ul className="mt-5 divide-y divide-white/[0.07] overflow-hidden rounded-2xl border border-white/[0.07] bg-[#050a12]/50">
            {orders.map((order, index) => (
              <li
                key={`${order.orderedAt}-${order.maskedName}-${index}`}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 text-sm"
              >
                <span className="flex items-center gap-2.5">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#d8b46a]/35 bg-[#d8b46a]/[0.07] text-[11px] text-[#e7c982]">
                    ✓
                  </span>
                  <span className="font-semibold text-white/85">{order.maskedName}</span>
                  <span className="text-white/55">{order.productName}</span>
                </span>
                <span className="font-mono text-[11px] tracking-tight text-white/40">
                  {order.orderedAt}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/40">
            <span>
              실제 입금 확인 누적 {payload.totalPaid.toLocaleString("ko-KR")}건
              {payload.totalPaid > orders.length ? ` · 최근 ${orders.length}건 표시` : ""}
              {freeUsage > 0
                ? ` · 무료 사주 분석 누적 ${freeUsage.toLocaleString("ko-KR")}회`
                : ""}
            </span>
            <Link href="/support" className="text-[#e7c982] hover:text-white">
              문의·답변 확인 →
            </Link>
          </div>
        </>
      ) : (
        <div className="mt-5 rounded-2xl border border-white/[0.07] bg-[#050a12]/50 px-5 py-6 text-center">
          <p className="break-keep text-sm font-semibold text-white/80">
            아직 공개할 유료 주문이 없어요. 첫 리포트 신청을 기다리고 있습니다.
          </p>
          {freeUsage > 0 && (
            <p className="mt-2 text-xs text-white/50">
              지금까지 무료 사주 분석{" "}
              <span className="font-semibold text-[#e7c982]">
                {freeUsage.toLocaleString("ko-KR")}회
              </span>
              가 이용되었습니다.
            </p>
          )}
          <p className="mt-2 break-keep text-[11px] leading-5 text-white/35">
            실제 입금 확인이 완료된 주문부터 이곳에 순서대로 표시됩니다. (가짜·예시 내역 없음)
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2.5">
            <Link
              href="/?start=1"
              className="rounded-full bg-gradient-to-r from-[#c79b43] via-[#f0d18a] to-[#c79b43] px-5 py-2.5 text-xs font-bold text-[#171107] transition hover:brightness-105"
            >
              무료 사주 보기
            </Link>
            <Link
              href="/support"
              className="rounded-full border border-white/15 bg-white/[0.04] px-5 py-2.5 text-xs font-semibold text-white/70 transition hover:border-[#d8b46a]/50 hover:text-[#e7c982]"
            >
              고객 문의
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
