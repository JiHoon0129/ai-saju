import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PDF 생성 시 임베드하는 한글 폰트(Noto Sans KR 서브셋)를 서버 번들에 포함합니다.
  outputFileTracingIncludes: {
    "/*": ["./lib/fonts/**/*"],
  },
};

export default nextConfig;
