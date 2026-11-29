/**
 * TEMPORARY — storage for the on-demand ISR probe (see src/instrumentation.ts). POST keeps a
 * report in the data cache under a slot; GET reads it back. Guarded by a key. Remove with the
 * probe.
 */
import { unstable_cache } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { ZZ_DEBUG_KEY } from "@/lib/zz-debug";

// One callback for writing and reading: unstable_cache keys on the callback's source, so the
// writer and the reader must be the same function. What it returns is set just before the call.
let pending = "EMPTY";
const slotValue = (slot: string) =>
  unstable_cache(async () => pending, ["zz-debug", slot], { revalidate: 3600 });

function allowed(req: NextRequest): boolean {
  return req.nextUrl.searchParams.get("k") === ZZ_DEBUG_KEY;
}

export async function POST(req: NextRequest) {
  if (!allowed(req)) return new NextResponse(null, { status: 404 });
  const slot = req.nextUrl.searchParams.get("slot") ?? "none";
  pending = (await req.text()).slice(0, 20000);
  const stored = await slotValue(slot)();
  return NextResponse.json({ kept: stored === pending });
}

export async function GET(req: NextRequest) {
  if (!allowed(req)) return new NextResponse(null, { status: 404 });
  const slot = req.nextUrl.searchParams.get("slot") ?? "none";
  pending = "EMPTY";
  const value = await slotValue(slot)();
  return new NextResponse(value, {
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}
