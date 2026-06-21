import type { ComparableListing, Confidence, DealInput, DealSearchInput, SourceSearchResult, SourceSelection, SourceStatus } from "@/lib/types";
import { normalizeManualListings, manualSourceStatus } from "@/lib/sources/manualSource";
import { ebaySourceStatus, searchEbaySource } from "@/lib/sources/ebaySource";
import { demoRetailSourceStatus, retailSourceStatus, searchMockRetailSource } from "@/lib/sources/mockRetailSource";
import { searchSerpApiShopping, serpApiSourceStatus } from "@/lib/sources/serpapiSource";
import { roundMoney } from "@/lib/dealMath";

export async function searchAllSources({
  deal,
  search,
  manualListings,
  sources,
  searchAnyway = false,
  limit = 10
}: {
  deal?: DealInput;
  search?: DealSearchInput;
  manualListings: ComparableListing[];
  sources?: SourceSelection;
  searchAnyway?: boolean;
  limit?: number;
}): Promise<SourceSearchResult> {
  const selected = {
    manual: sources?.manual !== false,
    ebay: sources?.ebay !== false,
    serpapi: sources?.serpapi !== false,
    retail: sources?.retail !== false,
    demo: sources?.demo === true
  };
  const queryInfo = search ? buildDealSearchQuery(search) : buildSearchQuery(deal as DealInput);
  const statuses: SourceStatus[] = [];
  const warnings: string[] = [];
  const listings: ComparableListing[] = [];

  if (queryInfo.confidence === "LOW" && !searchAnyway) {
    warnings.push("Search query is weak. Add an exact model number, brand, or more specs before searching external sources.");
  }

  if (selected.manual) {
    const manual = normalizeManualListings(manualListings);
    listings.push(...manual);
    statuses.push(manualSourceStatus(manual.length));
  } else {
    statuses.push({ source: "manual", enabled: false, message: "Manual comps disabled for this search" });
  }

  const ebayStatus = ebaySourceStatus();
  if (selected.ebay && ebayStatus.enabled && (queryInfo.confidence !== "LOW" || searchAnyway)) {
    try {
      const ebayListings = await searchEbaySource(queryInfo.query, search?.maxBudget ?? deal?.userBudget, limit);
      listings.push(...ebayListings);
      statuses.push({ ...ebayStatus, message: `${ebayListings.length} eBay comp${ebayListings.length === 1 ? "" : "s"} found` });
    } catch (error) {
      statuses.push({ source: "ebay", enabled: false, message: error instanceof Error ? error.message : "eBay search failed" });
    }
  } else if (!selected.ebay) {
    statuses.push({ source: "ebay", enabled: false, message: "eBay source not selected" });
  } else {
    statuses.push(ebayStatus);
  }

  if (selected.serpapi && (queryInfo.confidence !== "LOW" || searchAnyway)) {
    const serpResult = await searchSerpApiShopping(queryInfo.query, limit);
    listings.push(...serpResult.listings);
    statuses.push(serpResult.status);
  } else if (!selected.serpapi) {
    statuses.push({ source: "serpapi", enabled: false, message: "SerpAPI source not selected" });
  } else {
    statuses.push(await serpApiSourceStatus());
  }

  if (selected.retail) {
    statuses.push(retailSourceStatus());
  } else {
    statuses.push({ source: "retail", enabled: false, message: "Retail source not selected" });
  }

  const demoStatus = demoRetailSourceStatus(selected.demo);
  if (selected.demo && demoStatus.enabled && (queryInfo.confidence !== "LOW" || searchAnyway)) {
    const retailListings = await searchMockRetailSource(queryInfo.query);
    listings.push(...retailListings);
    statuses.push({ ...demoStatus, message: `${retailListings.length} demo retail comp${retailListings.length === 1 ? "" : "s"} found` });
  } else {
    statuses.push(demoStatus);
  }

  if (queryInfo.confidence === "LOW") {
    warnings.push("Only generic product context is available, so external comps may be weak or mismatched.");
  }

  return {
    listings: dedupeAndNormalize(listings),
    sourceStatuses: statuses,
    query: queryInfo.query,
    queryConfidence: queryInfo.confidence,
    warnings: [...new Set(warnings)]
  };
}

export function buildSearchQuery(deal: DealInput): { query: string; confidence: Confidence } {
  const brand = clean(deal.brand);
  const model = clean(deal.model);
  const title = clean(deal.title);
  const category = clean(deal.category);

  if (model && brand) return { query: `${brand} ${model}`, confidence: "HIGH" };
  if (model) return { query: model, confidence: "HIGH" };
  if (brand && title) return { query: `${brand} ${title}`, confidence: "MEDIUM" };
  if (title && title.split(/\s+/).length >= 4) return { query: title, confidence: "MEDIUM" };
  if (brand && category) return { query: `${brand} ${category}`, confidence: "LOW" };
  return { query: title || category || brand, confidence: "LOW" };
}

export function buildDealSearchQuery(search: DealSearchInput): { query: string; confidence: Confidence } {
  const brand = clean(search.brand);
  const model = clean(search.model);
  const query = clean(search.query);
  const category = clean(search.category);
  const mustHaveSpecs = clean(search.mustHaveSpecs);

  if (model && brand) return { query: [brand, model, mustHaveSpecs].filter(Boolean).join(" "), confidence: "HIGH" };
  if (model) return { query: [model, mustHaveSpecs].filter(Boolean).join(" "), confidence: "HIGH" };
  if (brand && query) return { query: [brand, query, mustHaveSpecs].filter(Boolean).join(" "), confidence: "MEDIUM" };
  if (query.split(/\s+/).length >= 4 || /\d+\s?(inch|in|gb|tb|hz|k)\b/i.test(query)) {
    return { query: [query, mustHaveSpecs].filter(Boolean).join(" "), confidence: "MEDIUM" };
  }
  if (brand && category) return { query: [brand, category, mustHaveSpecs].filter(Boolean).join(" "), confidence: "LOW" };
  return { query: [query, category, mustHaveSpecs].filter(Boolean).join(" "), confidence: "LOW" };
}

function dedupeAndNormalize(listings: ComparableListing[]): ComparableListing[] {
  const seen = new Set<string>();
  const output: ComparableListing[] = [];

  for (const listing of listings) {
    const price = money(listing.price);
    const shippingCost = money(listing.shippingCost);
    const totalPrice = roundMoney(money(listing.totalPrice) || price + shippingCost);
    if (!listing.title || totalPrice <= 0) continue;

    const key = `${listing.source}|${listing.title}|${totalPrice}|${listing.url || ""}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    output.push({ ...listing, price, shippingCost, totalPrice });
  }

  return output;
}

function clean(value?: string): string {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function money(value: unknown): number {
  const parsed = Number(value || 0);
  return Number.isFinite(parsed) ? parsed : 0;
}
