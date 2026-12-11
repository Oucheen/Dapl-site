import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";

import { getCurrentAdminPermissions } from "@/lib/admin-auth";
import { syncHousecallProJobs } from "@/lib/housecall-pro-sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function isAuthorized(request: NextRequest) {
  const authorization = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET?.trim();
  const querySecret = request.nextUrl.searchParams.get("secret");
  const cronAuthorized = Boolean(
    cronSecret && authorization === `Bearer ${cronSecret}` ||
      cronSecret && querySecret === cronSecret,
  );

  if (cronAuthorized) return true;
  return Boolean((await getCurrentAdminPermissions()).user);
}

async function runSync(request: NextRequest) {
  if (!(await isAuthorized(request))) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await syncHousecallProJobs();
    revalidatePath("/admin/dispatch");
    return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown Housecall Pro sync error";
    console.error("[housecall-pro-sync] failed", { message });
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  return runSync(request);
}

export async function POST(request: NextRequest) {
  return runSync(request);
}
