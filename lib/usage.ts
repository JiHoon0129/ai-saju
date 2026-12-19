import "server-only";

import { getStoreBackend, readJson, writeJson } from "@/lib/store";
import type { Order } from "@/lib/order-types";

/**
 * 무료 사주 분석 이용 통계.
 *
 * - 개인정보(생년월일·태어난 시간·성별·이름 등)는 저장하지 않고,
 *   날짜별 무료 이용 건수와 누적 건수, 최근 이용 시각만 집계합니다.
 * - 저장소는 주문·설정과 같은 공용 store(lib/store.ts)를 사용합니다.
 *   (프로덕션에서는 Vercel Blob, 로컬에서는 메모리)
 */

export const USAGE_KEY = "usage/stats";
export const USAGE_DAILY_WINDOW = 14;

// 일별 통계는 최근 60일치만 남겨 저장 크기를 작게 유지합니다.
const DAILY_RETENTION_DAYS = 60;

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export type UsageStats = {
  version: 1;
  totalFree: number;
  dailyFree: Record<string, number>;
  lastUsedAt: string;
  updatedAt: string;
};

export type UsageDailyPoint = {
  date: string;
  freeCount: number;
  orderCount: number;
};

export type UsageSummary = {
  today: {
    date: string;
    freeCount: number;
    orderCount: number;
  };
  total: {
    freeCount: number;
    orderCount: number;
    revenue: number;
  };
  daily: UsageDailyPoint[];
  lastUsedAt: string;
  updatedAt: string;
  storage: string;
};

function emptyUsageStats(): UsageStats {
  return {
    version: 1,
    totalFree: 0,
    dailyFree: {},
    lastUsedAt: "",
    updatedAt: "",
  };
}

/** 한국 시간(Asia/Seoul, UTC+9) 기준 YYYY-MM-DD */
export function kstDateKey(now = new Date()): string {
  return new Date(now.getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);
}

function cleanCount(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.floor(parsed);
}

function normalizeUsageStats(raw: unknown): UsageStats {
  const base = emptyUsageStats();
  if (!raw || typeof raw !== "object") return base;

  const value = raw as Record<string, unknown>;
  const dailyRaw =
    value.dailyFree && typeof value.dailyFree === "object"
      ? (value.dailyFree as Record<string, unknown>)
      : {};

  const dailyFree: Record<string, number> = {};
  for (const [key, count] of Object.entries(dailyRaw)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
    const cleaned = cleanCount(count);
    if (cleaned > 0) dailyFree[key] = cleaned;
  }

  return {
    version: 1,
    totalFree: cleanCount(value.totalFree),
    dailyFree,
    lastUsedAt: typeof value.lastUsedAt === "string" ? value.lastUsedAt : "",
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : "",
  };
}

export async function getUsageStats(): Promise<UsageStats> {
  try {
    const raw = await readJson<unknown>(USAGE_KEY);
    return normalizeUsageStats(raw);
  } catch (error) {
    console.error("usage read error", error);
    return emptyUsageStats();
  }
}

/**
 * 무료 사주 분석 1건을 기록합니다.
 * 어떤 오류가 나더라도 예외를 던지지 않습니다. (분석 응답에 영향 없음)
 */
export async function recordFreeUsage(now = new Date()): Promise<boolean> {
  try {
    const stats = normalizeUsageStats(await readJson<unknown>(USAGE_KEY));
    const date = kstDateKey(now);
    const iso = now.toISOString();

    const dailyFree: Record<string, number> = {
      ...stats.dailyFree,
      [date]: (stats.dailyFree[date] ?? 0) + 1,
    };

    const cutoff = kstDateKey(
      new Date(now.getTime() - (DAILY_RETENTION_DAYS - 1) * DAY_MS)
    );
    for (const key of Object.keys(dailyFree)) {
      if (key < cutoff) delete dailyFree[key];
    }

    const next: UsageStats = {
      version: 1,
      totalFree: stats.totalFree + 1,
      dailyFree,
      lastUsedAt: iso,
      updatedAt: iso,
    };

    return await writeJson(USAGE_KEY, next);
  } catch (error) {
    console.error("usage record error", error);
    return false;
  }
}

function safeKstDateKey(iso: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return kstDateKey(date);
}

/**
 * 관리자 API 응답용 요약을 만듭니다.
 * - 무료 이용: usage/stats 집계
 * - 유료 주문: orders 저장소의 주문 목록
 *   (오늘/일별 주문 건수는 주문 생성 시각의 KST 날짜 기준, 매출은 입금 확인된 주문 합계)
 */
export function summarizeUsage(
  stats: UsageStats,
  orders: Order[],
  now = new Date()
): UsageSummary {
  const todayKey = kstDateKey(now);

  const orderCountByDate = new Map<string, number>();
  let totalRevenue = 0;

  for (const order of orders) {
    const dateKey = safeKstDateKey(order.createdAt);
    if (dateKey) {
      orderCountByDate.set(dateKey, (orderCountByDate.get(dateKey) ?? 0) + 1);
    }

    if (order.status !== "awaiting_deposit") {
      totalRevenue += Number(order.amount) || 0;
    }
  }

  const daily: UsageDailyPoint[] = [];
  for (let i = USAGE_DAILY_WINDOW - 1; i >= 0; i -= 1) {
    const date = kstDateKey(new Date(now.getTime() - i * DAY_MS));
    daily.push({
      date,
      freeCount: stats.dailyFree[date] ?? 0,
      orderCount: orderCountByDate.get(date) ?? 0,
    });
  }

  return {
    today: {
      date: todayKey,
      freeCount: stats.dailyFree[todayKey] ?? 0,
      orderCount: orderCountByDate.get(todayKey) ?? 0,
    },
    total: {
      freeCount: stats.totalFree,
      orderCount: orders.length,
      revenue: totalRevenue,
    },
    daily,
    lastUsedAt: stats.lastUsedAt,
    updatedAt: stats.updatedAt,
    storage: getStoreBackend(),
  };
}
