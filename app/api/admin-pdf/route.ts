import { NextResponse } from "next/server";
import { guardAdminRequest } from "@/lib/admin-auth";
import { buildSajuPdf } from "@/lib/pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  // 관리자 전용 API: 로그인한 관리자만 실행할 수 있습니다.
  const unauthorized = guardAdminRequest(request);
  if (unauthorized) return unauthorized;

  try {
    const body = await request.json();

    const {
      result,
      productName = "사주 분석",
      birthDate = "",
      birthTime = "",
      gender = "",
    } = body;

    if (typeof result !== "string" || !result.trim()) {
      return NextResponse.json(
        { error: "PDF로 만들 분석 결과가 없습니다." },
        { status: 400 }
      );
    }

    const pdf = buildSajuPdf({
      result,
      productName: String(productName),
      birthDate: String(birthDate),
      birthTime: String(birthTime),
      gender: String(gender),
    });

    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="ai-saju-result.pdf"',
        "Cache-Control": "no-store",
        "X-PDF-Generated": "true",
      },
    });
  } catch (error) {
    console.error("admin-pdf error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? `PDF 생성 중 오류가 발생했습니다: ${error.message}`
            : "PDF 생성 중 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}
