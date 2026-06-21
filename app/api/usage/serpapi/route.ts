import { NextResponse } from "next/server";
import { getUsageCounter } from "@/lib/usageCounter";
import { hasSerpApiKey, serpApiMonthlyLimit } from "@/lib/sources/serpapiSource";

export async function GET() {
  const usage = await getUsageCounter("serpapi", serpApiMonthlyLimit());

  return NextResponse.json({
    configured: hasSerpApiKey(),
    usage
  });
}
