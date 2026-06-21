import { NextResponse } from "next/server";
import { rankDeals } from "@/lib/dealRanker";
import type { ComparableListing, RankingWeights } from "@/lib/types";

type RankRequest = {
  listings?: ComparableListing[];
  maxResults?: number;
  weights?: RankingWeights;
};

export async function POST(request: Request) {
  try {
    const body = await request.json() as RankRequest;
    const result = rankDeals({
      listings: body.listings || [],
      maxResults: body.maxResults || 10,
      weights: body.weights || {}
    });

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to rank deals." },
      { status: 500 }
    );
  }
}
