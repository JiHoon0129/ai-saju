import "server-only";

import { ADMIN_PRODUCTS } from "@/lib/admin-products";
import { getBankInfo } from "@/lib/bank";
import { readJson, writeJson } from "@/lib/store";
import type {
  ProductConfig,
  PublicSiteConfig,
  SiteBanner,
  SiteConfig,
} from "@/lib/site-types";

export type { ProductConfig, PublicSiteConfig, SiteBanner, SiteConfig };

export const SITE_CONFIG_KEY = "settings/site";

function defaultProducts(): ProductConfig[] {
  return ADMIN_PRODUCTS.map((product) => ({
    id: product.id,
    name: product.name,
    price: product.price,
    description: product.description,
    visible: true,
    highlights: [...product.highlights],
    needsPartner: product.needsPartner,
  }));
}

export function defaultSiteConfig(): SiteConfig {
  return {
    siteTitle: "다온 사주",
    siteSubtitle: "당신의 사주에 담긴\n인생의 이야기를 확인해보세요.",
    tagline: "AI가 풀어주는 당신의 운명",
    heroDescription:
      "생년월일과 태어난 시간을 입력하면 AI가 사주를 알기 쉽게 분석해드립니다.",
    banner: { enabled: false, text: "", link: "" },
    bank: getBankInfo(),
    products: defaultProducts(),
    updatedAt: "",
  };
}

function cleanText(value: unknown, fallback: string, maxLength = 200) {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLength);
}

function cleanPrice(value: unknown, fallback: number) {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  const rounded = Math.round(parsed);
  if (rounded < 0) return fallback;
  if (rounded > 10_000_000) return 10_000_000;
  return rounded;
}

/**
 * 저장된 값을 기본값 위에 덮어써서 항상 온전한 설정을 돌려줍니다.
 * 저장소가 비어 있거나 일부 값이 깨져 있어도 홈페이지는 기본값으로 동작합니다.
 */
export function normalizeSiteConfig(raw: unknown): SiteConfig {
  const base = defaultSiteConfig();
  if (!raw || typeof raw !== "object") return base;

  const value = raw as Record<string, unknown>;
  const bannerRaw = (value.banner ?? {}) as Record<string, unknown>;
  const bankRaw = (value.bank ?? {}) as Record<string, unknown>;
  const productsRaw = Array.isArray(value.products) ? value.products : [];

  const products = base.products.map((product) => {
    const saved = productsRaw.find(
      (item): item is Record<string, unknown> =>
        Boolean(item) &&
        typeof item === "object" &&
        (item as Record<string, unknown>).id === product.id
    );

    if (!saved) return product;

    return {
      ...product,
      name: cleanText(saved.name, product.name, 40),
      price: cleanPrice(saved.price, product.price),
      description: cleanText(saved.description, product.description, 160),
      visible:
        typeof saved.visible === "boolean" ? saved.visible : product.visible,
    };
  });

  // 기존 저장값이 이전 브랜드명("AI 사주")이면 "다온 사주"로 옮겨 표시합니다.
  const savedSiteTitle = value.siteTitle === "AI 사주" ? base.siteTitle : value.siteTitle;

  return {
    siteTitle: cleanText(savedSiteTitle, base.siteTitle, 30),
    siteSubtitle: cleanText(value.siteSubtitle, base.siteSubtitle, 160),
    tagline: cleanText(value.tagline, base.tagline, 60),
    heroDescription: cleanText(value.heroDescription, base.heroDescription, 200),
    banner: {
      enabled: bannerRaw.enabled === true,
      text: cleanText(bannerRaw.text, "", 200),
      link: cleanText(bannerRaw.link, "", 500),
    },
    bank: {
      bankName: cleanText(bankRaw.bankName, base.bank.bankName, 20),
      accountNumber: cleanText(bankRaw.accountNumber, base.bank.accountNumber, 30),
      accountHolder: cleanText(bankRaw.accountHolder, base.bank.accountHolder, 20),
    },
    products,
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : "",
  };
}

let cache: { value: SiteConfig; at: number } | null = null;
const CACHE_MS = 3000;

export function clearSiteConfigCache() {
  cache = null;
}

export async function getSiteConfig(): Promise<SiteConfig> {
  if (cache && Date.now() - cache.at < CACHE_MS) {
    return cache.value;
  }

  try {
    const saved = await readJson<unknown>(SITE_CONFIG_KEY);
    const value = normalizeSiteConfig(saved);
    cache = { value, at: Date.now() };
    return value;
  } catch (error) {
    console.error("site config load error", error);
    return defaultSiteConfig();
  }
}

export async function saveSiteConfig(
  input: unknown
): Promise<{ ok: boolean; config: SiteConfig }> {
  const config = normalizeSiteConfig(input);
  const value: SiteConfig = {
    ...config,
    updatedAt: new Date().toISOString(),
  };

  const ok = await writeJson(SITE_CONFIG_KEY, value);

  if (ok) {
    cache = { value, at: Date.now() };
  }

  return { ok, config: value };
}

/**
 * 홈페이지에서 실제로 보여줄 상품(노출 중인 유료 상품)만 골라 줍니다.
 */
export function visiblePaidProducts(config: SiteConfig): ProductConfig[] {
  return config.products.filter(
    (product) => product.id !== "free" && product.visible
  );
}

export function findProduct(
  config: SiteConfig,
  productId: string
): ProductConfig | undefined {
  return config.products.find((product) => product.id === productId);
}

export function toPublicSiteConfig(config: SiteConfig): PublicSiteConfig {
  return {
    siteTitle: config.siteTitle,
    siteSubtitle: config.siteSubtitle,
    tagline: config.tagline,
    heroDescription: config.heroDescription,
    banner: config.banner,
    bank: config.bank,
    products: visiblePaidProducts(config).map((product) => ({
      id: product.id,
      name: product.name,
      price: product.price,
      description: product.description,
      highlights: product.highlights,
      needsPartner: Boolean(product.needsPartner),
    })),
  };
}
