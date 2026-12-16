"use client";

import { useCallback, useEffect, useState } from "react";
import { formatPrice } from "@/lib/admin-products";
import { formatBankAccount } from "@/lib/bank";
import type { SiteConfig } from "@/lib/site-types";

type SettingsResponse = {
  config?: SiteConfig;
  storage?: string;
  error?: string;
};

async function readJson(response: Response) {
  return response.json().catch(() => ({} as Record<string, unknown>));
}

export default function AdminSettings() {
  const [config, setConfig] = useState<SiteConfig | null>(null);
  const [storage, setStorage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/settings", { cache: "no-store" });
      const data = (await readJson(response)) as SettingsResponse;

      if (!response.ok || !data.config) {
        throw new Error(data.error || "설정을 불러오지 못했습니다.");
      }

      setConfig(data.config);
      setStorage(data.storage || "");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "설정을 불러오지 못했습니다."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  function patch(partial: Partial<SiteConfig>) {
    setConfig((prev) => (prev ? { ...prev, ...partial } : prev));
    setMessage("");
  }

  function patchProduct(
    id: SiteConfig["products"][number]["id"],
    partial: Partial<SiteConfig["products"][number]>
  ) {
    setConfig((prev) =>
      prev
        ? {
            ...prev,
            products: prev.products.map((product) =>
              product.id === id ? { ...product, ...partial } : product
            ),
          }
        : prev
    );
    setMessage("");
  }

  async function save(reset = false) {
    if (!config && !reset) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reset ? { reset: true } : { config }),
      });

      const data = (await readJson(response)) as SettingsResponse;

      if (!response.ok || !data.config) {
        throw new Error(data.error || "설정을 저장하지 못했습니다.");
      }

      setConfig(data.config);
      setStorage(data.storage || storage);
      setMessage(
        reset
          ? "설정을 기본값으로 되돌렸습니다. 홈페이지에 반영됩니다."
          : "저장했습니다. 홈페이지에 바로 반영됩니다."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "설정을 저장하지 못했습니다."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading && !config) {
    return (
      <section className="rounded-3xl bg-white p-8 text-center text-sm text-gray-500 shadow-sm">
        홈페이지 설정을 불러오고 있습니다...
      </section>
    );
  }

  if (!config) {
    return (
      <section className="rounded-3xl bg-white p-8 text-center shadow-sm">
        <p className="text-sm text-gray-500">{error || "설정을 불러오지 못했습니다."}</p>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-4 rounded-xl border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-600"
        >
          다시 시도
        </button>
      </section>
    );
  }

  const paidProducts = config.products.filter(
    (product) => product.id !== "free"
  );

  return (
    <div className="space-y-5">
      {storage === "memory" && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm leading-6 text-amber-800">
          지금은 임시 메모리 저장소로 동작하고 있어 서버가 재시작되면 설정이 사라집니다.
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
        <h2 className="text-xl font-bold">사이트 문구</h2>
        <p className="mt-1 text-sm text-gray-500">
          저장하면 메인 홈페이지에 바로 반영됩니다. 비워 두면 기본 문구가 사용됩니다.
        </p>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Field label="사이트 제목 (로고·브라우저 제목)">
            <input
              value={config.siteTitle}
              onChange={(e) => patch({ siteTitle: e.target.value })}
              className={inputClass}
            />
          </Field>

          <Field label="상단 작은 문구">
            <input
              value={config.tagline}
              onChange={(e) => patch({ tagline: e.target.value })}
              className={inputClass}
            />
          </Field>

          <Field label="메인 제목 (줄바꿈 가능)">
            <textarea
              rows={2}
              value={config.siteSubtitle}
              onChange={(e) => patch({ siteSubtitle: e.target.value })}
              className={`${inputClass} resize-none`}
            />
          </Field>

          <Field label="소개 문구">
            <textarea
              rows={2}
              value={config.heroDescription}
              onChange={(e) => patch({ heroDescription: e.target.value })}
              className={`${inputClass} resize-none`}
            />
          </Field>
        </div>
      </section>

      <section className="rounded-3xl bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold">공지 배너</h2>
        <p className="mt-1 text-sm text-gray-500">
          홈페이지 맨 위에 안내 문구를 띄웁니다. (예: 설 연휴 상담 일정 안내)
        </p>

        <label className="mt-4 flex items-center gap-2 text-sm font-semibold text-gray-700">
          <input
            type="checkbox"
            checked={config.banner.enabled}
            onChange={(e) =>
              patch({ banner: { ...config.banner, enabled: e.target.checked } })
            }
            className="h-4 w-4"
          />
          배너 표시
        </label>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Field label="배너 문구">
            <input
              value={config.banner.text}
              onChange={(e) =>
                patch({ banner: { ...config.banner, text: e.target.value } })
              }
              className={inputClass}
            />
          </Field>

          <Field label="배너 링크 (선택)">
            <input
              value={config.banner.link}
              onChange={(e) =>
                patch({ banner: { ...config.banner, link: e.target.value } })
              }
              placeholder="https://..."
              className={inputClass}
            />
          </Field>
        </div>
      </section>

      <section className="rounded-3xl bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold">입금 계좌 안내</h2>
        <p className="mt-1 text-sm text-gray-500">
          주문서와 주문 완료 화면에 표시되는 계좌입니다.
        </p>

        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <Field label="은행">
            <input
              value={config.bank.bankName}
              onChange={(e) =>
                patch({ bank: { ...config.bank, bankName: e.target.value } })
              }
              className={inputClass}
            />
          </Field>

          <Field label="계좌번호 (숫자만)">
            <input
              value={config.bank.accountNumber}
              onChange={(e) =>
                patch({ bank: { ...config.bank, accountNumber: e.target.value } })
              }
              className={inputClass}
            />
          </Field>

          <Field label="예금주">
            <input
              value={config.bank.accountHolder}
              onChange={(e) =>
                patch({ bank: { ...config.bank, accountHolder: e.target.value } })
              }
              className={inputClass}
            />
          </Field>
        </div>

        <p className="mt-3 rounded-xl bg-[#fafafa] px-3 py-2 text-xs text-gray-500">
          고객에게는 {config.bank.bankName} {formatBankAccount(config.bank.accountNumber)}{" "}
          (예금주 {config.bank.accountHolder})로 표시됩니다.
        </p>
      </section>

      <section className="rounded-3xl bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold">상품 가격·노출</h2>
        <p className="mt-1 text-sm text-gray-500">
          가격을 바꾸면 주문서 금액도 같은 값으로 접수됩니다. 숨김으로 바꾸면 홈페이지 상품 목록에서 빠집니다.
        </p>

        <div className="mt-4 space-y-3">
          {paidProducts.map((product) => (
            <div
              key={product.id}
              className="rounded-2xl border border-gray-200 bg-white p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold">{product.name}</p>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-gray-500">
                    {formatPrice(product.price)}
                  </span>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-600">
                    <input
                      type="checkbox"
                      checked={product.visible}
                      onChange={(e) =>
                        patchProduct(product.id, { visible: e.target.checked })
                      }
                      className="h-4 w-4"
                    />
                    홈페이지 노출
                  </label>
                </div>
              </div>

              <div className="mt-3 grid gap-3 md:grid-cols-[1fr_140px]">
                <Field label="상품 설명">
                  <input
                    value={product.description}
                    onChange={(e) =>
                      patchProduct(product.id, { description: e.target.value })
                    }
                    className={inputClass}
                  />
                </Field>

                <Field label="가격 (원)">
                  <input
                    type="number"
                    min={0}
                    step={100}
                    value={product.price}
                    onChange={(e) =>
                      patchProduct(product.id, {
                        price: Number(e.target.value),
                      })
                    }
                    className={inputClass}
                  />
                </Field>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur">
        <div className="text-xs text-gray-500">
          {config.updatedAt
            ? `마지막 저장: ${new Date(config.updatedAt).toLocaleString("ko-KR")}`
            : "아직 저장된 설정이 없습니다."}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void save(true)}
            disabled={saving}
            className="rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-600 disabled:opacity-50"
          >
            기본값으로
          </button>
          <button
            type="button"
            onClick={() => void save(false)}
            disabled={saving}
            className="rounded-xl bg-[#111827] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
          >
            {saving ? "저장 중..." : "저장하고 홈페이지에 반영"}
          </button>
        </div>
      </div>
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-[#171b25] outline-none focus:border-gray-400";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-gray-500">
        {label}
      </span>
      {children}
    </label>
  );
}
