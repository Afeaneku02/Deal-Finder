import type { ComparableListing, SourceStatus } from "@/lib/types";

export const demoRetailEnabled = process.env.MOCK_RETAIL_DEMO === "true";

export function retailSourceStatus(): SourceStatus {
  return {
    source: "retail",
    enabled: false,
    searched: false,
    resultsFound: 0,
    usableResults: 0,
    message: "Retail APIs are not configured yet; no retail prices were used."
  };
}

export function demoRetailSourceStatus(selected: boolean): SourceStatus {
  if (!selected) {
    return { source: "demo", enabled: false, searched: false, resultsFound: 0, usableResults: 0, message: "Demo mode off" };
  }

  if (!demoRetailEnabled) {
    return {
      source: "demo",
      enabled: false,
      searched: false,
      resultsFound: 0,
      usableResults: 0,
      message: "Demo source selected but MOCK_RETAIL_DEMO is not true."
    };
  }

  return {
    source: "demo",
    enabled: true,
    searched: false,
    resultsFound: 0,
    usableResults: 0,
    message: "Demo retail source enabled; sample data is clearly marked and not current market data."
  };
}

export async function searchMockRetailSource(query: string): Promise<ComparableListing[]> {
  if (!demoRetailEnabled) return [];

  return [
    {
      source: "Retail demo",
      title: `Demo retail placeholder for ${query}`,
      price: 0,
      shippingCost: 0,
      totalPrice: 0,
      condition: "Demo only",
      notes: "Demo placeholder only. Not a real current retail price."
    }
  ].filter((listing) => listing.totalPrice > 0);
}

// TODO: Add Best Buy Products API source when configured.
// TODO: Add Walmart or other retail API source when configured.
// TODO: Add Amazon/Keepa price history source when configured.
// TODO: Add Google Custom Search or SerpAPI source only if explicitly configured.
