import type { ComparableListing, SourceStatus } from "@/lib/types";
import { hasEbayCredentials, searchEbayListings } from "@/lib/ebay";

export function ebaySourceStatus(): SourceStatus {
  if (!hasEbayCredentials()) {
    return {
      source: "ebay",
      enabled: false,
      searched: false,
      resultsFound: 0,
      usableResults: 0,
      message: "eBay search is not configured yet. You can still use manual comps and other search sources."
    };
  }

  return {
    source: "ebay",
    enabled: true,
    searched: false,
    resultsFound: 0,
    usableResults: 0,
    message: "eBay Browse API configured"
  };
}

export async function searchEbaySource(query: string, maxPrice?: number, limit?: number): Promise<ComparableListing[]> {
  if (!hasEbayCredentials()) return [];
  return searchEbayListings(query, maxPrice, limit);
}
