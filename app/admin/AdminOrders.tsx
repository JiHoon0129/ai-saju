"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { formatPrice } from "@/lib/admin-products";
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  countByStatus,
  formatOrderDate,
  type Order,
  type OrderStatus,
} from "@/lib/order-types";

type OrdersResponse = {
  orders?: Order[];
  storage?: string;
  error?: string;
};

const STATUS_PARTICLE: Record<OrderStatus, string> = {
  awaiting_deposit: "입금대기로",
  deposit_confirmed: "입금확인으로",
  delivered: "발송완료로",
};

const STATUS_STYLES: Record<OrderStatus, string> = {
  awaiting_deposit: "bg-amber-50 text-amber-700 border-amber-200",
  deposit_confirmed: "bg-blue-50 text-blue-700 border-blue-200",
  delivered: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

async function readJson(response: Response) {
  return response.json().catch(() => ({} as Record<string, unknown>));
}

export default function AdminOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [storage, setStorage] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState<OrderStatus | "all">("all");
  const [keyword, setKeyword] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [busyOrder, setBusyOrder] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/orders", { cache: "no-store" });
      const data = (await readJson(response)) as OrdersResponse;

      if (!response.ok) {
        throw new Error(data.error || "주문 목록을 불러오지 못했습니다.");
      }

      setOrders(Array.isArray(data.orders) ? data.orders : []);
      setStorage(data.storage || "");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "주문 목록을 불러오지 못했습니다."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const summary = useMemo(() => countByStatus(orders), [orders]);

  const filtered = useMemo(() => {
    const trimmed = keyword.trim().toLowerCase();

    return orders.filter((order) => {
      if (filter !== "all" && order.status !== filter) return false;
      if (!trimmed) return true;

      return [order.orderNumber, order.customerName, order.contact, order.depositorName]
        .join(" ")
        .toLowerCase()
        .includes(trimmed);
    });
  }, [orders, filter, keyword]);

  async function changeStatus(order: Order, status: OrderStatus) {
    if (order.status === status) return;

    setBusyOrder(order.orderNumber);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `/api/admin/orders/${encodeURIComponent(order.orderNumber)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        }
      );

      const data = await readJson(response);

      if (!response.ok) {
        throw new Error(
          typeof data.error === "string"
            ? data.error
            : "주문 상태를 변경하지 못했습니다."
        );
      }

      setOrders((prev) =>
        prev.map((item) =>
          item.orderNumber === order.orderNumber
            ? (data.order as Order)
            : item
        )
      );
      setMessage(
        `${order.orderNumber} 상태를 ${STATUS_PARTICLE[status]} 변경했습니다.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "주문 상태 변경 중 오류가 발생했습니다."
      );
    } finally {
      setBusyOrder(null);
    }
  }

  async function removeOrder(order: Order) {
    const confirmed = window.confirm(
      `${order.orderNumber} 주문을 삭제할까요?\n삭제하면 되돌릴 수 없습니다.`
    );

    if (!confirmed) return;

    setBusyOrder(order.orderNumber);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `/api/admin/orders/${encodeURIComponent(order.orderNumber)}`,
        { method: "DELETE" }
      );

      const data = await readJson(response);

      if (!response.ok) {
        throw new Error(
          typeof data.error === "string" ? data.error : "주문을 삭제하지 못했습니다."
        );
      }

      setOrders((prev) =>
        prev.filter((item) => item.orderNumber !== order.orderNumber)
      );
      setMessage(`${order.orderNumber} 주문을 삭제했습니다.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "주문 삭제 중 오류가 발생했습니다."
      );
    } finally {
      setBusyOrder(null);
    }
  }

  async function createReport(order: Order) {
    setBusyOrder(order.orderNumber);
    setError("");
    setMessage(
      `${order.orderNumber} 리포트를 만들고 있습니다. 분석에는 30초 이상 걸릴 수 있습니다.`
    );

    try {
      const response = await fetch(
        `/api/admin/orders/${encodeURIComponent(order.orderNumber)}/report`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ format: "pdf" }),
        }
      );

      if (!response.ok) {
        const data = await readJson(response);
        throw new Error(
          typeof data.error === "string"
            ? data.error
            : "리포트 생성에 실패했습니다."
        );
      }

      const blob = await response.blob();

      if (!blob.size) {
        throw new Error("생성된 PDF가 비어 있습니다.");
      }

      const fileName = `AI사주_${order.orderNumber}.pdf`;
      const file = new File([blob], fileName, { type: "application/pdf" });

      const canShare =
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] });

      if (canShare) {
        try {
          await navigator.share({
            title: `${order.productName} 리포트`,
            text: `${order.customerName}님의 AI 사주 분석 결과입니다.`,
            files: [file],
          });
          setMessage("리포트 PDF를 공유했습니다.");
          void load();
          return;
        } catch (err) {
          if (err instanceof DOMException && err.name === "AbortError") {
            setMessage("리포트 공유를 취소했습니다.");
            return;
          }
        }
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      setMessage("리포트 PDF를 다운로드했습니다.");
      void load();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "리포트 생성 중 오류가 발생했습니다."
      );
      setMessage("");
    } finally {
      setBusyOrder(null);
    }
  }

  return (
    <div className="space-y-5">
      {storage === "memory" && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm leading-6 text-amber-800">
          지금은 임시 메모리 저장소로 동작하고 있어 서버가 재시작되면 주문이 사라집니다.
          Vercel Storage(Blob 또는 Upstash Redis) 환경변수를 연결하면 자동으로 영구 저장됩니다.
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-semibold text-red-600">
          {error}
        </div>
      )}

      {message && !error && (
        <div className="rounded-2xl border border-green-200 bg-green-50 px-5 py-4 text-sm font-semibold text-green-700">
          {message}
        </div>
      )}

      <section className="rounded-3xl bg-white p-6 shadow-sm">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">고객 접수 내역</h2>
            <p className="mt-1 text-sm text-gray-500">
              주문을 확인하고 입금 확인·발송 완료로 상태를 바꾸거나, 리포트를 바로 만들 수 있습니다.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-600 transition hover:bg-gray-50 disabled:opacity-50"
          >
            {loading ? "불러오는 중..." : "새로고침"}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[
            { label: "입금대기", value: summary.awaiting_deposit, tone: "text-amber-700" },
            { label: "입금확인", value: summary.deposit_confirmed, tone: "text-blue-700" },
            { label: "발송완료", value: summary.delivered, tone: "text-emerald-700" },
            { label: "확인 매출", value: formatPrice(summary.revenue), tone: "text-[#111827]" },
          ].map((item) => (
            <div key={item.label} className="rounded-2xl border border-gray-200 bg-[#fafafa] px-4 py-3">
              <p className="text-xs text-gray-500">{item.label}</p>
              <p className={`mt-1 text-lg font-bold ${item.tone}`}>{item.value}</p>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {(["all", ...ORDER_STATUSES] as const).map((value) => {
              const label =
                value === "all" ? "전체" : ORDER_STATUS_LABELS[value];
              const active = filter === value;

              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setFilter(value)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "border-[#111827] bg-[#111827] text-white"
                      : "border-gray-200 bg-white text-gray-500 hover:border-gray-400"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <input
            type="search"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="주문번호·이름·연락처 검색"
            className="w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-gray-400 sm:w-64"
          />
        </div>

        <div className="mt-5 space-y-2.5">
          {loading && orders.length === 0 && (
            <p className="rounded-2xl border border-dashed border-gray-300 bg-white px-5 py-8 text-center text-sm text-gray-500">
              주문 내역을 불러오고 있습니다...
            </p>
          )}

          {!loading && filtered.length === 0 && (
            <p className="rounded-2xl border border-dashed border-gray-300 bg-white px-5 py-8 text-center text-sm text-gray-500">
              {orders.length === 0
                ? "아직 접수된 주문이 없습니다. 홈페이지에서 주문이 들어오면 이곳에 표시됩니다."
                : "조건에 맞는 주문이 없습니다."}
            </p>
          )}

          {filtered.map((order) => {
            const open = expanded === order.orderNumber;
            const busy = busyOrder === order.orderNumber;

            return (
              <div
                key={order.orderNumber}
                className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-gray-500">
                        {order.orderNumber}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${STATUS_STYLES[order.status]}`}
                      >
                        {ORDER_STATUS_LABELS[order.status]}
                      </span>
                      <span className="text-[11px] text-gray-400">
                        {formatOrderDate(order.createdAt)}
                      </span>
                    </div>

                    <p className="mt-1.5 truncate text-base font-bold">
                      {order.productName}
                      <span className="ml-2 text-sm font-semibold text-gray-500">
                        {formatPrice(order.amount)}
                      </span>
                    </p>

                    <p className="mt-1 text-sm text-gray-600">
                      {order.customerName} · {order.contact}
                      {order.email ? ` · ${order.email}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {order.status === "awaiting_deposit" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void changeStatus(order, "deposit_confirmed")}
                        className="rounded-xl bg-[#111827] px-3.5 py-2 text-xs font-bold text-white disabled:opacity-40"
                      >
                        입금 확인
                      </button>
                    )}

                    {order.status === "deposit_confirmed" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void changeStatus(order, "delivered")}
                        className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-40"
                      >
                        발송 완료
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void createReport(order)}
                      className="rounded-xl bg-[#8b4c9d] px-3.5 py-2 text-xs font-bold text-white disabled:opacity-40"
                    >
                      {busy ? "작업 중..." : "AI 리포트 PDF"}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setExpanded(open ? null : order.orderNumber)
                      }
                      className="rounded-xl border border-gray-200 px-3.5 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50"
                    >
                      {open ? "접기" : "상세"}
                    </button>
                  </div>
                </div>

                {open && (
                  <div className="mt-4 border-t border-gray-100 pt-4 text-sm">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Detail label="사주 정보" value={`${order.birthDate} · ${order.birthTime} · ${order.gender}`} />
                      <Detail label="입금자명" value={order.depositorName} />
                      <Detail
                        label="입금 확인 시각"
                        value={order.depositConfirmedAt ? formatOrderDate(order.depositConfirmedAt) : "미확인"}
                      />
                      <Detail
                        label="발송 완료 시각"
                        value={order.deliveredAt ? formatOrderDate(order.deliveredAt) : "-"}
                      />
                      {order.partner && (
                        <Detail
                          label="상대방 정보"
                          value={`${order.partner.name} · ${order.partner.birthDate} · ${order.partner.birthTime} · ${order.partner.gender}`}
                        />
                      )}
                      <Detail label="요청사항" value={order.note || "-"} />
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {ORDER_STATUSES.map((status) => (
                        <button
                          key={status}
                          type="button"
                          disabled={busy || order.status === status}
                          onClick={() => void changeStatus(order, status)}
                          className={`rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition ${
                            order.status === status
                              ? "border-gray-300 bg-gray-100 text-gray-400"
                              : "border-gray-200 bg-white text-gray-600 hover:border-gray-400"
                          }`}
                        >
                          {STATUS_PARTICLE[status]} 변경
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void removeOrder(order)}
                      className="mt-3 rounded-lg border border-red-200 px-3 py-1.5 text-[11px] font-semibold text-red-500 hover:bg-red-50 disabled:opacity-40"
                    >
                      주문 삭제
                    </button>

                    {order.analysis && (
                      <details className="mt-3 rounded-xl border border-gray-200 bg-[#fafafa] p-3">
                        <summary className="cursor-pointer text-xs font-bold text-gray-600">
                          생성된 AI 분석문 보기 (
                          {order.analysisGeneratedAt
                            ? formatOrderDate(order.analysisGeneratedAt)
                            : "저장됨"}
                          )
                        </summary>
                        <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap text-[12px] leading-6 text-gray-700">
                          {order.analysis}
                        </pre>
                      </details>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-[#fafafa] px-3 py-2">
      <p className="text-[11px] text-gray-500">{label}</p>
      <p className="mt-0.5 break-words font-medium text-gray-800">{value}</p>
    </div>
  );
}
