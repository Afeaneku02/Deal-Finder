import { NextResponse } from "next/server";
import { searchAllSources } from "@/lib/sources/sourceManager";
import type { ComparableListing, DealInput, DealSearchInput, SourceSelection } from "@/lib/types";

type SearchRequest = {
  deal?: DealInput;
  search?: DealSearchInput;
  manualListings?: ComparableListing[];
  sources?: SourceSelection;
  searchAnyway?: boolean;
};

export async function POST(request: Request) {
  try {
    const body = await request.json() as SearchRequest;
    const manualOnly = body.search?.searchMode === "MANUAL";
    if (!manualOnly && !body.search?.query?.trim() && !body.search?.model?.trim() && !body.deal?.title?.trim() && !body.deal?.model?.trim()) {
      return NextResponse.json(
        { error: "Add a search request, product title, or model number before searching comparison sources." },
        { status: 400 }
      );
    }

    const result = await searchAllSources({
      deal: body.deal,
      search: body.search,
      manualListings: body.manualListings || [],
      sources: body.sources || body.search?.selectedSources,
      searchAnyway: body.searchAnyway
    });

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to search comparison sources." },
      { status: 500 }
    );
  }
}
