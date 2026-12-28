import type { ComparableListing, SourceStatus } from "@/lib/types";
import { fetchSerpApiSource, joinNotes, serpApiBaseStatus, type SerpApiSourceResult } from "@/lib/sources/serpApiShared";

type GoogleOrganicResult = {
  title?: string;
  link?: string;
  displayed_link?: string;
  snippet?: string;
  source?: string;
};

type GoogleResponse = {
  organic_results?: GoogleOrganicResult[];
};

const source = "Google Search via SerpAPI";

export function serpApiGoogleSearchStatus(): Promise<SourceStatus> {
  return serpApiBaseStatus(source);
}

export function searchSerpApiGoogleSearch(query: string, limit = 10): Promise<SerpApiSourceResult> {
  const params = new URLSearchParams({
    engine: "google",
    q: query,
    gl: "us",
    hl: "en",
    num: String(Math.min(Math.max(limit, 1), 20))
  });

  if (process.env.SERPAPI_LOCATION) params.set("location", process.env.SERPAPI_LOCATION);

  return fetchSerpApiSource({
    source,
    params,
    normalize: (data) => normalizeGoogle(data as GoogleResponse).slice(0, limit)
  });
}

function normalizeGoogle(data: GoogleResponse): ComparableListing[] {
  return (data.organic_results || [])
    .map((result) => {
      if (!result.title) return null;
      const listing: ComparableListing = {
        source: result.source ? `${source} - ${result.source}` : source,
        sourceEngine: "google",
        title: result.title,
        price: null,
        shippingCost: null,
        totalPrice: null,
        condition: "Search context",
        url: result.link,
        snippet: result.snippet,
        notes: joinNotes([result.displayed_link, result.snippet, "Context only; verify price on the seller site."]),
        confidence: "LOW"
      };
      return listing;
    })
    .filter((listing): listing is ComparableListing => Boolean(listing));
}
