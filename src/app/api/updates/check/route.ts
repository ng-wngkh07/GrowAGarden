import { NextResponse } from "next/server";
import { checkLatestRelease } from "@/lib/app-updater";
import { SECURITY_HEADERS } from "@/lib/security";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const force = searchParams.get("force") === "1" || searchParams.get("force") === "true";
  const result = await checkLatestRelease({ force });
  return NextResponse.json(result, {
    headers: {
      ...SECURITY_HEADERS,
      "Cache-Control": "no-store",
    },
  });
}
