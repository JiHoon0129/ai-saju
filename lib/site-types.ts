import type { AdminProductId } from "@/lib/admin-products";
import type { BankInfo } from "@/lib/bank";

// 홈페이지 설정 타입 (서버·클라이언트가 함께 사용합니다. 이 파일에는 서버 전용 코드가 없습니다.)

export type ProductConfig = {
  id: AdminProductId;
  name: string;
  price: number;
  description: string;
  visible: boolean;
  highlights: string[];
  needsPartner?: boolean;
};

export type SiteBanner = {
  enabled: boolean;
  text: string;
  link: string;
};

export type SiteConfig = {
  siteTitle: string;
  siteSubtitle: string;
  tagline: string;
  heroDescription: string;
  banner: SiteBanner;
  bank: BankInfo;
  products: ProductConfig[];
  updatedAt: string;
};

// 클라이언트 컴포넌트로 넘길 때 쓰는 값 (노출 중인 상품만)
export type PublicProduct = {
  id: AdminProductId;
  name: string;
  price: number;
  description: string;
  highlights: string[];
  needsPartner: boolean;
};

export type PublicSiteConfig = {
  siteTitle: string;
  siteSubtitle: string;
  tagline: string;
  heroDescription: string;
  banner: SiteBanner;
  bank: BankInfo;
  products: PublicProduct[];
};
