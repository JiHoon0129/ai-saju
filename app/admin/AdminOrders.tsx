"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatPrice } from "@/lib/admin-products";
import { getBankInfo, type BankInfo } from "@/lib/bank";
import { buildOrderSmsGuide } from "@/lib/email-templates";
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  countByStatus,
  formatOrderDate,
  type Order,
  type OrderStatus,
  type ReportValidation,
} from "@/lib/order-types";
import { DOWNLOAD_WINDOW_DAYS, formatKstDate, getDownloadStatus } from "@/lib/download-policy";

type OrdersResponse = {
  orders?: Order[];
  storage?: string;
  error?: string;
};

type ReportResponse = {
  ok?: boolean;
  validation?: ReportValidation;
  result?: string;
  charCount?: number;
  fileName?: string;
  pdfBase64?: string;
  order?: Order;
  error?: string;
};

type EmailMailDraft = {
  to: string;
  subject: string;
  text: string;
  fileName?: string;
};

type EmailResponse = {
  ok?: boolean;
  status?: string;
  kind?: string;
  message?: string;
  error?: string;
  validation?: ReportValidation;
  mail?: EmailMailDraft;
  order?: Order;
  messageId?: string;
};

type ReportFile = { url: string; fileName: string };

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

const DRAFT_STORAGE_KEY = "ai_saju_admin_email_drafts_v1";

async function readJson(response: Response) {
  return response.json().catch(() => ({} as Record<string, unknown>));
}

function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function base64ToBlob(base64: string, type: string) {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return new Blob([bytes], { type });
}

export default function AdminOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [storage, setStorage] = useState("");
  const [bank, setBank] = useState<BankInfo>(() => getBankInfo());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState<OrderStatus | "all">("all");
  const [keyword, setKeyword] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [busyOrder, setBusyOrder] = useState<string | null>(null);
  const [busyLabel, setBusyLabel] = useState("");
  const [copiedKey, setCopiedKey] = useState("");
  const [reportFiles, setReportFiles] = useState<Record<string, ReportFile>>({});
  const [emailDrafts, setEmailDrafts] = useState<Record<string, EmailMailDraft>>({});
  const reportFilesRef = useRef<Record<string, ReportFile>>({});

  useEffect(() => {
    reportFilesRef.current = reportFiles;
  }, [reportFiles]);

  useEffect(() => {
    return () => {
      for (const file of Object.values(reportFilesRef.current)) {
        URL.revokeObjectURL(file.url);
      }
    };
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved) as Record<string, EmailMailDraft>;
      if (parsed && typeof parsed === "object") {
        // localStorage는 서버에서 읽을 수 없어 마운트 후 한 번만 복구합니다.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setEmailDrafts(parsed);
      }
    } catch (err) {
      console.error("email draft restore error", err);
    }
  }, []);

  const saveDrafts = useCallback(
    (updater: (prev: Record<string, EmailMailDraft>) => Record<string, EmailMailDraft>) => {
      setEmailDrafts((prev) => {
        const next = updater(prev);
        try {
          localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(next));
        } catch (err) {
          console.error("email draft save error", err);
        }
        return next;
      });
    },
    []
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [ordersResponse, settingsResponse] = await Promise.all([
        fetch("/api/admin/orders", { cache: "no-store" }),
        fetch("/api/admin/settings", { cache: "no-store" }).catch(() => null),
      ]);

      const data = (await readJson(ordersResponse)) as OrdersResponse;

      if (!ordersResponse.ok) {
        throw new Error(data.error || "주문 목록을 불러오지 못했습니다.");
      }

      if (settingsResponse && settingsResponse.ok) {
        const settingsData = (await settingsResponse.json().catch(() => null)) as {
          config?: { bank?: BankInfo };
        } | null;

        if (settingsData?.config?.bank?.bankName) {
          setBank(settingsData.config.bank);
        }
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

      return [
        order.orderNumber,
        order.customerName,
        order.contact,
        order.email,
        order.depositorName,
      ]
        .join(" ")
        .toLowerCase()
        .includes(trimmed);
    });
  }, [orders, filter, keyword]);

  async function copyText(key: string, text: string) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const area = document.createElement("textarea");
        area.value = text;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        document.body.removeChild(area);
      }

      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? "" : prev));
      }, 2000);
      return true;
    } catch (err) {
      console.error("copy error", err);
      setError("복사에 실패했습니다. 내용을 길게 눌러 직접 복사해 주세요.");
      return false;
    }
  }

  function replaceOrder(order: Order | undefined, orderNumber: string, fallback?: Partial<Order>) {
    setOrders((prev) =>
      prev.map((item) => {
        if (item.orderNumber !== orderNumber) return item;
        if (order) return order;
        return { ...item, ...fallback };
      })
    );
  }

  async function changeStatus(order: Order, status: OrderStatus) {
    if (order.status === status) return;

    setBusyOrder(order.orderNumber);
    setBusyLabel("상태 변경");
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

      replaceOrder(data.order as Order | undefined, order.orderNumber);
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
      setBusyLabel("");
    }
  }

  async function extendDownload(order: Order) {
    setBusyOrder(order.orderNumber);
    setBusyLabel("다운로드 기한 연장");
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `/api/admin/orders/${encodeURIComponent(order.orderNumber)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "extend-download",
            extendDownloadDays: DOWNLOAD_WINDOW_DAYS,
          }),
        }
      );
      const data = await readJson(response);
      if (!response.ok) {
        throw new Error(
          typeof data.error === "string" ? data.error : "다운로드 기한 연장에 실패했습니다."
        );
      }
      replaceOrder(data.order as Order | undefined, order.orderNumber);
      setMessage(`${order.orderNumber} PDF 다운로드 기한을 +${DOWNLOAD_WINDOW_DAYS}일 연장했습니다.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "다운로드 기한 연장 중 오류가 발생했습니다.");
    } finally {
      setBusyOrder(null);
      setBusyLabel("");
    }
  }

  async function removeOrder(order: Order) {
    const confirmed = window.confirm(
      `${order.orderNumber} 주문을 삭제할까요?\n삭제하면 되돌릴 수 없습니다.`
    );

    if (!confirmed) return;

    setBusyOrder(order.orderNumber);
    setBusyLabel("삭제");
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
      setReportFiles((prev) => {
        const old = prev[order.orderNumber];
        if (old) URL.revokeObjectURL(old.url);
        const next = { ...prev };
        delete next[order.orderNumber];
        return next;
      });
      saveDrafts((prev) => {
        const next = { ...prev };
        delete next[order.orderNumber];
        return next;
      });
      setMessage(`${order.orderNumber} 주문을 삭제했습니다.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "주문 삭제 중 오류가 발생했습니다."
      );
    } finally {
      setBusyOrder(null);
      setBusyLabel("");
    }
  }

  async function copyGuide(order: Order) {
    setError("");
    const text = buildOrderSmsGuide({
      customerName: order.customerName,
      orderNumber: order.orderNumber,
      productName: order.productName,
      amount: order.amount,
      email: order.email,
      depositorName: order.depositorName,
      bank,
    });

    const ok = await copyText(`guide-${order.orderNumber}`, text);
    if (ok) {
      setMessage(
        `${order.customerName}님께 보낼 "사주 나오는 동안 안내 문자"를 복사했습니다. 문자·카카오톡에 붙여넣어 보내세요.`
      );
    }
  }

  /**
   * "PDF 생성·오류 검증": 분석문이 없으면 AI로 만들고, PDF로 렌더링한 뒤
   * 자동 오류 검증을 실행합니다. (분석문이 있으면 다시 만들지 않고 PDF·검증만 갱신)
   */
  async function createReport(order: Order): Promise<ReportFile | null> {
    setBusyOrder(order.orderNumber);
    setBusyLabel("PDF 생성·검증");
    setError("");
    setMessage(
      `${order.orderNumber} 리포트를 만들고 오류를 검증하고 있습니다. ${
        order.analysis ? "PDF 렌더링과 검증에는 몇 초가 걸립니다." : "AI 분석에는 30초 이상 걸릴 수 있습니다."
      }`
    );

    try {
      const response = await fetch(
        `/api/admin/orders/${encodeURIComponent(order.orderNumber)}/report`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ format: "json" }),
        }
      );

      const data = (await readJson(response)) as ReportResponse;

      if (!response.ok) {
        throw new Error(
          typeof data.error === "string"
            ? data.error
            : "리포트 생성에 실패했습니다."
        );
      }

      if (!data.validation) {
        throw new Error("검증 결과를 받지 못했습니다.");
      }

      const base64 = String(data.pdfBase64 || "");
      if (!base64) {
        throw new Error("생성된 PDF가 비어 있습니다.");
      }

      const blob = base64ToBlob(base64, "application/pdf");
      if (!blob.size) {
        throw new Error("생성된 PDF가 비어 있습니다.");
      }

      const fileName = String(data.fileName || `AI사주_${order.orderNumber}.pdf`);
      const url = URL.createObjectURL(blob);

      setReportFiles((prev) => {
        const old = prev[order.orderNumber];
        if (old) URL.revokeObjectURL(old.url);
        return { ...prev, [order.orderNumber]: { url, fileName } };
      });

      replaceOrder(data.order, order.orderNumber, {
        validation: data.validation,
        analysis: data.result,
      });

      const validation = data.validation;

      if (validation.ok) {
        setMessage(
          `${order.orderNumber} 리포트 생성 완료 · 오류 검증 통과 (${validation.pageCount}페이지, ${formatBytes(
            validation.byteLength
          )}). 이제 고객 이메일로 발송할 수 있습니다.`
        );
      } else {
        setMessage(
          `${order.orderNumber} 리포트는 생성됐지만 오류 검증에서 ${validation.issues.length}건이 발견되었습니다. 아래 검증 결과를 확인하고 발송 전에 재생성해 주세요.`
        );
      }

      return { url, fileName };
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "리포트 생성 중 오류가 발생했습니다."
      );
      setMessage("");
      return null;
    } finally {
      setBusyOrder(null);
      setBusyLabel("");
    }
  }

  async function ensureReportFile(order: Order): Promise<ReportFile | null> {
    const existing = reportFiles[order.orderNumber];
    if (existing) return existing;
    return createReport(order);
  }

  async function previewReport(order: Order) {
    const file = await ensureReportFile(order);
    if (!file) return;

    const opened = window.open(file.url, "_blank");
    if (!opened) {
      setMessage(
        "새 탭이 차단되었습니다. 'PDF 다운로드'를 눌러 파일을 열어 확인해 주세요."
      );
    }
  }

  async function downloadReport(order: Order) {
    const file = await ensureReportFile(order);
    if (!file) return;

    const link = document.createElement("a");
    link.href = file.url;
    link.download = file.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setMessage(`${file.fileName} 파일을 다운로드했습니다.`);
  }

  async function sendReportEmail(order: Order) {
    if (!order.email) {
      setError("이 주문에는 이메일 주소가 없습니다. 주문 정보를 확인해 주세요.");
      return;
    }

    if (!order.validation?.ok) {
      setError(
        "오류 검증을 통과한 리포트만 발송할 수 있습니다. 먼저 'PDF 생성·오류 검증'을 실행해 주세요."
      );
      return;
    }

    setBusyOrder(order.orderNumber);
    setBusyLabel("이메일 발송");
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `/api/admin/orders/${encodeURIComponent(order.orderNumber)}/send-email`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: "report" }),
        }
      );

      const data = (await readJson(response)) as EmailResponse;

      if (data.order) {
        replaceOrder(data.order, order.orderNumber);
      } else if (data.validation) {
        replaceOrder(undefined, order.orderNumber, { validation: data.validation });
      }

      if (response.ok && data.status === "sent") {
        saveDrafts((prev) => {
          const next = { ...prev };
          delete next[order.orderNumber];
          return next;
        });
        setMessage(
          `${order.email}로 검증 완료된 PDF 리포트를 발송했습니다. (${data.validation?.pageCount ?? order.validation.pageCount}페이지)`
        );
        return;
      }

      if (data.status === "smtp_not_configured") {
        const mail = data.mail;
        saveDrafts((prev) => ({
          ...prev,
          [order.orderNumber]: {
            to: String(mail?.to || order.email),
            subject: String(
              mail?.subject || `[다온사주] ${order.productName} 리포트가 도착했습니다 (${order.orderNumber})`
            ),
            text: String(mail?.text || ""),
            fileName: String(mail?.fileName || `AI사주_${order.orderNumber}.pdf`),
          },
        }));
        setMessage(
          "이메일 발송 설정(RESEND_API_KEY 또는 SMTP_*)이 없어 실제 발송은 되지 않았습니다. 아래 메일 초안을 복사해 직접 발송하고, PDF를 다운로드해 첨부해 주세요."
        );
        return;
      }

      if (data.status === "validation_failed") {
        setError(
          data.error ||
            "오류 검증을 통과하지 못해 이메일 발송이 차단되었습니다. 검증 결과를 확인하고 재생성해 주세요."
        );
        setMessage("");
        return;
      }

      throw new Error(
        typeof data.error === "string" ? data.error : "이메일 발송에 실패했습니다."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "이메일 발송 중 오류가 발생했습니다."
      );
    } finally {
      setBusyOrder(null);
      setBusyLabel("");
    }
  }

  async function sendReceiptEmail(order: Order) {
    if (!order.email) {
      setError("이 주문에는 이메일 주소가 없습니다. 주문 정보를 확인해 주세요.");
      return;
    }

    setBusyOrder(order.orderNumber);
    setBusyLabel("접수 메일 재발송");
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `/api/admin/orders/${encodeURIComponent(order.orderNumber)}/send-email`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: "receipt" }),
        }
      );

      const data = (await readJson(response)) as EmailResponse;

      if (data.order) replaceOrder(data.order, order.orderNumber);

      if (response.ok && data.status === "sent") {
        setMessage(`${order.email}로 주문 접수 안내 메일을 다시 보냈습니다.`);
        return;
      }

      if (data.status === "smtp_not_configured") {
        const mail = data.mail;
        saveDrafts((prev) => ({
          ...prev,
          [order.orderNumber]: {
            to: String(mail?.to || order.email),
            subject: String(
              mail?.subject || `[다온사주] 주문 접수 안내 (${order.orderNumber})`
            ),
            text: String(mail?.text || ""),
            fileName: `AI사주_${order.orderNumber}.pdf`,
          },
        }));
        setMessage(
          "이메일 발송 설정이 없어 접수 안내 메일은 발송되지 않았습니다. 아래 메일 초안을 복사해 직접 보내 주세요."
        );
        return;
      }

      throw new Error(
        typeof data.error === "string" ? data.error : "접수 안내 메일 발송에 실패했습니다."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "접수 안내 메일 발송 중 오류가 발생했습니다."
      );
    } finally {
      setBusyOrder(null);
      setBusyLabel("");
    }
  }

  async function copyDraft(order: Order, field: "to" | "subject" | "text" | "all") {
    const draft = emailDrafts[order.orderNumber];
    if (!draft) return;

    const label =
      field === "to"
        ? "수신자"
        : field === "subject"
          ? "제목"
          : field === "text"
            ? "본문"
            : "수신자·제목·본문 전체";

    const value =
      field === "all"
        ? `수신자: ${draft.to}\n제목: ${draft.subject}\n\n${draft.text}`
        : draft[field];

    const ok = await copyText(`draft-${field}-${order.orderNumber}`, value);
    if (ok) {
      setMessage(
        `메일 ${label}를 복사했습니다. 메일 앱에 붙여넣어 발송해 주세요.${
          field === "all" ? " (PDF는 'PDF 다운로드'로 받아 첨부해 주세요)" : ""
        }`
      );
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
              주문별로 안내 문자를 복사하고, 원국 기점 PDF 리포트를 생성·오류 검증한 뒤 고객 이메일로 발송할 수 있습니다.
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
            placeholder="주문번호·이름·연락처·이메일 검색"
            className="w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-gray-400 sm:w-72"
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
            const validation = order.validation;
            const reportFile = reportFiles[order.orderNumber];
            const draft = emailDrafts[order.orderNumber];
            const canSendEmail = Boolean(order.email) && Boolean(validation?.ok);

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
                      {order.email ? ` · ${order.email}` : " · 이메일 없음"}
                    </p>

                    {(() => {
                      const download = getDownloadStatus(order);
                      return (
                        <p className="mt-1 text-[11px] text-gray-500">
                          PDF 다운로드 기한: {formatKstDate(download.expiresAt)}{" "}
                          {download.expired ? (
                            <span className="font-semibold text-red-600">
                              (만료 · 연장 필요)
                            </span>
                          ) : (
                            <span className="font-semibold text-indigo-600">
                              (D-{download.daysRemaining})
                            </span>
                          )}
                        </p>
                      );
                    })()}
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
                      onClick={() => void extendDownload(order)}
                      title="고객 PDF 다운로드 기한을 현재 기한(또는 지금)부터 +90일 연장합니다."
                      className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 disabled:opacity-40"
                    >
                      {busy && busyLabel === "다운로드 기한 연장"
                        ? "연장 중..."
                        : `+${DOWNLOAD_WINDOW_DAYS}일 연장`}
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void copyGuide(order)}
                      title="고객 이름·주문번호·상품명이 채워진 '사주 나오는 동안 안내 문자'를 복사합니다."
                      className="rounded-xl border border-[#d8b46a] bg-[#fdf8ec] px-3.5 py-2 text-xs font-bold text-[#8b6a22] transition hover:bg-[#f8efd9] disabled:opacity-40"
                    >
                      {copiedKey === `guide-${order.orderNumber}`
                        ? "✓ 안내 문자 복사됨"
                        : "안내 문자 복사"}
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void createReport(order)}
                      title="사주 원국 기점 PDF를 생성하고 자동 오류 검증을 실행합니다. (저장된 분석문이 있으면 다시 AI로 만들지 않고 PDF·검증만 갱신합니다)"
                      className="rounded-xl bg-[#8b4c9d] px-3.5 py-2 text-xs font-bold text-white disabled:opacity-40"
                    >
                      {busy && busyLabel === "PDF 생성·검증"
                        ? "생성·검증 중..."
                        : "PDF 생성·오류 검증"}
                    </button>

                    <button
                      type="button"
                      disabled={busy || !canSendEmail}
                      onClick={() => void sendReportEmail(order)}
                      title={
                        !order.email
                          ? "주문에 이메일 주소가 없습니다."
                          : !validation?.ok
                            ? "PDF 생성·오류 검증을 통과한 리포트만 발송할 수 있습니다."
                            : `${order.email}로 검증 완료된 PDF를 발송합니다.`
                      }
                      className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-40"
                    >
                      {busy && busyLabel === "이메일 발송"
                        ? "발송 중..."
                        : "고객 이메일로 PDF 발송"}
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

                {/* 오류 검증 결과 */}
                {validation && (
                  <div
                    className={`mt-3 rounded-xl border px-3.5 py-2.5 text-xs ${
                      validation.ok
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-red-200 bg-red-50 text-red-700"
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-bold">
                        {validation.ok ? "✓ 오류 검증 통과" : "⚠ 오류 검증 실패 — 발송 차단"}
                      </span>
                      <span>{validation.pageCount}페이지</span>
                      <span>{formatBytes(validation.byteLength)}</span>
                      <span className="opacity-70">
                        검증 {formatOrderDate(validation.checkedAt)}
                      </span>
                      {order.emailSentAt && (
                        <span className="font-semibold">
                          메일 발송 {formatOrderDate(order.emailSentAt)}
                        </span>
                      )}
                    </div>

                    {validation.issues.length > 0 && (
                      <ul className="mt-1.5 list-disc space-y-0.5 pl-4 leading-5">
                        {validation.issues.map((issue, index) => (
                          <li key={index}>{issue}</li>
                        ))}
                      </ul>
                    )}

                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void previewReport(order)}
                        className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                      >
                        {reportFile ? "PDF 미리보기" : "PDF 미리보기 (새로 생성)"}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void downloadReport(order)}
                        className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                      >
                        PDF 다운로드
                      </button>
                      {!reportFile && order.analysis && (
                        <span className="text-[11px] opacity-70">
                          저장된 분석문으로 PDF를 다시 만들고 검증합니다.
                        </span>
                      )}
                      {order.emailSentAt && (
                        <span className="text-[11px] opacity-80">
                          {order.emailMessageId
                            ? `메일 ID ${order.emailMessageId}`
                            : "발송 기록 있음"}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* 이메일 미설정 시 복사용 메일 초안 */}
                {draft && (
                  <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-900">
                    <p className="font-bold">
                      이메일 발송 설정 없음 — 아래 내용으로 직접 발송하세요
                    </p>
                    <p className="mt-1 leading-5 text-amber-800">
                      Vercel 환경변수에 <code>RESEND_API_KEY</code> 또는{" "}
                      <code>SMTP_HOST·SMTP_USER·SMTP_PASS</code>를 추가하면 이
                      버튼으로 바로 발송됩니다. 지금은 수신자·제목·본문을 복사하고 PDF를
                      다운로드해 메일에 첨부해 주세요.
                    </p>

                    <div className="mt-2.5 space-y-1.5 rounded-lg border border-amber-200 bg-white p-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="min-w-0 break-all">
                          <b className="text-gray-500">수신자</b> {draft.to}
                        </span>
                        <button
                          type="button"
                          onClick={() => void copyDraft(order, "to")}
                          className="rounded-md border border-gray-300 bg-white px-2 py-1 font-semibold text-gray-600 hover:bg-gray-50"
                        >
                          {copiedKey === `draft-to-${order.orderNumber}` ? "✓ 복사됨" : "복사"}
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="min-w-0 break-all">
                          <b className="text-gray-500">제목</b> {draft.subject}
                        </span>
                        <button
                          type="button"
                          onClick={() => void copyDraft(order, "subject")}
                          className="rounded-md border border-gray-300 bg-white px-2 py-1 font-semibold text-gray-600 hover:bg-gray-50"
                        >
                          {copiedKey === `draft-subject-${order.orderNumber}` ? "✓ 복사됨" : "복사"}
                        </button>
                      </div>
                      <pre className="max-h-56 overflow-auto whitespace-pre-wrap border-t border-gray-100 pt-2 text-[11px] leading-5 text-gray-700">
                        {draft.text}
                      </pre>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void copyDraft(order, "all")}
                        className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 font-semibold text-amber-900 hover:bg-amber-100"
                      >
                        {copiedKey === `draft-all-${order.orderNumber}`
                          ? "✓ 수신자·제목·본문 복사됨"
                          : "수신자·제목·본문 전체 복사"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void copyDraft(order, "text")}
                        className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 font-semibold text-amber-900 hover:bg-amber-100"
                      >
                        {copiedKey === `draft-text-${order.orderNumber}` ? "✓ 본문 복사됨" : "본문만 복사"}
                      </button>
                      {order.validation?.ok && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void downloadReport(order)}
                          className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-40"
                        >
                          PDF 다운로드 (첨부용)
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          saveDrafts((prev) => {
                            const next = { ...prev };
                            delete next[order.orderNumber];
                            return next;
                          })
                        }
                        className="rounded-lg px-2.5 py-1.5 font-semibold text-amber-700 hover:bg-amber-100"
                      >
                        초안 닫기
                      </button>
                    </div>
                  </div>
                )}

                {open && (
                  <div className="mt-4 border-t border-gray-100 pt-4 text-sm">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Detail label="사주 정보" value={`${order.birthDate} · ${order.birthTime} · ${order.gender}`} />
                      <Detail label="입금자명" value={order.depositorName} />
                      <Detail label="이메일" value={order.email || "-"} />
                      <Detail
                        label="입금 확인 시각"
                        value={order.depositConfirmedAt ? formatOrderDate(order.depositConfirmedAt) : "미확인"}
                      />
                      <Detail
                        label="발송 완료 시각"
                        value={order.deliveredAt ? formatOrderDate(order.deliveredAt) : "-"}
                      />
                      <Detail
                        label="이메일 발송 시각"
                        value={order.emailSentAt ? formatOrderDate(order.emailSentAt) : "-"}
                      />
                      <Detail
                        label="접수 안내 메일"
                        value={
                          order.receiptEmailSentAt
                            ? formatOrderDate(order.receiptEmailSentAt)
                            : "발송 기록 없음"
                        }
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

                      <button
                        type="button"
                        disabled={busy || !order.email}
                        onClick={() => void sendReceiptEmail(order)}
                        className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-gray-600 hover:border-gray-400 disabled:opacity-40"
                      >
                        {busy && busyLabel === "접수 메일 재발송"
                          ? "발송 중..."
                          : "주문 접수 안내 메일 보내기"}
                      </button>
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
