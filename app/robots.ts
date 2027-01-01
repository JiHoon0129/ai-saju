import type { MetadataRoute } from "next";

const SITE_URL = "https://ai-saju-lovat.vercel.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: [
        "/",
        "/2027-saju",
        "/zodiac",
        "/compatibility",
        "/wealth-career",
        "/support",
        "/terms",
        "/privacy",
        "/refund",
      ],
      disallow: ["/admin", "/api/", "/payment/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
