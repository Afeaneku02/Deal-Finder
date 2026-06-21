import { NextResponse } from "next/server";
import { hasEbayCredentials, searchEbayListings } from "@/lib/ebay";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") || "";
  const maxPrice = optionalNumber(searchParams.get("maxPrice"));
  const limit = optionalNumber(searchParams.get("limit")) || 10;

  if (!hasEbayCredentials()) {
    return NextResponse.json(
      { error: "eBay search is not configured yet. You can still use manual comps and other search sources." },
      { status: 501 }
    );
  }

  if (!q.trim()) {
    return NextResponse.json({ error: "Query parameter q is required." }, { status: 400 });
  }

  try {
    const listings = await searchEbayListings(q, maxPrice, limit);
    return NextResponse.json({ comparableListings: listings });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to search eBay." },
      { status: 500 }
    );
  }
}

function optionalNumber(value: string | null): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}
