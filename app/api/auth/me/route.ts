import { NextResponse } from "next/server";
import { bannedResponse, resolveMemberFromRequest } from "@/lib/member-guard";
import { isMemberSessionConfigured } from "@/lib/member-auth";
import { toMemberPublic } from "@/lib/member-types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const headers = { "Cache-Control": "no-store" } as const;

  if (!isMemberSessionConfigured()) {
    return NextResponse.json(
      { authenticated: false, member: null, configured: false },
      { headers }
    );
  }

  try {
    const resolution = await resolveMemberFromRequest(request);

    if (resolution.status === "banned") {
      return bannedResponse();
    }

    if (resolution.status !== "ok") {
      return NextResponse.json(
        { authenticated: false, member: null, configured: true },
        { headers }
      );
    }

    return NextResponse.json(
      {
        authenticated: true,
        member: toMemberPublic(resolution.member),
        configured: true,
      },
      { headers }
    );
  } catch (error) {
    console.error("member me error", error);
    return NextResponse.json(
      { authenticated: false, member: null, configured: true },
      { headers }
    );
  }
}
