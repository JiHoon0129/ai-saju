// PDF 다운로드 기한 정책 (서버·클라이언트 공용, 외부 의존 없음)

export const DOWNLOAD_WINDOW_DAYS = 90;
export const DAY_MS = 24 * 60 * 60 * 1000;

export type DownloadPolicySource = {
  downloadExpiresAt?: string;
  reportReadyAt?: string;
  deliveredAt?: string;
  depositConfirmedAt?: string;
  createdAt: string;
};

function validTime(iso: string | undefined | null): number | null {
  if (!iso) return null;
  const time = new Date(iso).getTime();
  return Number.isFinite(time) ? time : null;
}

/**
 * 다운로드 만료 시각(ISO)을 계산합니다.
 * - 저장된 downloadExpiresAt 이 있으면 그대로 사용
 * - 없으면 리포트 발급 완료(reportReadyAt) → 발송 완료(deliveredAt) → 입금 확인 → 주문 시각 기준 90일
 */
export function resolveDownloadExpiresAt(order: DownloadPolicySource): string {
  const stored = validTime(order.downloadExpiresAt);
  if (stored !== null) return new Date(stored).toISOString();

  const base =
    validTime(order.reportReadyAt) ??
    validTime(order.deliveredAt) ??
    validTime(order.depositConfirmedAt) ??
    validTime(order.createdAt) ??
    Date.now();

  return new Date(base + DOWNLOAD_WINDOW_DAYS * DAY_MS).toISOString();
}

export type DownloadStatus = {
  expiresAt: string;
  expired: boolean;
  daysRemaining: number;
};

export function getDownloadStatus(
  order: DownloadPolicySource,
  now: number = Date.now()
): DownloadStatus {
  const expiresAt = resolveDownloadExpiresAt(order);
  const expiresMs = new Date(expiresAt).getTime();
  const remainingMs = expiresMs - now;
  const expired = remainingMs <= 0;
  const daysRemaining = expired ? 0 : Math.ceil(remainingMs / DAY_MS);

  return { expiresAt, expired, daysRemaining };
}

/** YYYY-MM-DD (Asia/Seoul) */
export function formatKstDate(iso: string | undefined | null): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  const y = kst.getUTCFullYear();
  const m = String(kst.getUTCMonth() + 1).padStart(2, "0");
  const d = String(kst.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
