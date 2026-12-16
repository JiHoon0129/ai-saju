import { NextResponse } from "next/server";
import { guardAdminRequest } from "@/lib/admin-auth";
import {
  clearSiteConfigCache,
  defaultSiteConfig,
  getSiteConfig,
  saveSiteConfig,
} from "@/lib/site-config";
import { getStoreBackend } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const unauthorized = guardAdminRequest(request);
  if (unauthorized) return unauthorized;

  const config = await getSiteConfig();

  return NextResponse.json({
    config,
    storage: getStoreBackend(),
  });
}

export async function PUT(request: Request) {
  const unauthorized = guardAdminRequest(request);
  if (unauthorized) return unauthorized;

  try {
    const body = await request.json();
    const reset = body?.reset === true;
    const { ok, config } = await saveSiteConfig(
      reset ? defaultSiteConfig() : (body?.config ?? body)
    );

    if (!ok) {
      return NextResponse.json(
        {
          error:
            "설정 저장에 실패했습니다. 저장소 연결 상태를 확인해 주세요.",
        },
        { status: 500 }
      );
    }

    clearSiteConfigCache();

    return NextResponse.json({
      ok: true,
      config,
      storage: getStoreBackend(),
    });
  } catch (error) {
    console.error("admin settings save error", error);

    return NextResponse.json(
      { error: "설정 저장 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
