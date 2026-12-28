import type { ComparableListing, Confidence, DealInput, DealSearchInput, SourceSearchResult, SourceSelection } from "@/lib/types";
import { roundMoney } from "@/lib/dealMath";
import { parseSpecs } from "@/lib/specMatcher";
import { smartSearch } from "@/lib/search/smartSearch";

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
  const queryInfo = search ? buildDealSearchQuery(search) : buildSearchQuery(deal as DealInput);
  const warnings: string[] = [];

  if (queryInfo.confidence === "LOW" && !searchAnyway) {
    warnings.push("Search query is weak. Add an exact model number, brand, or more specs before searching external sources.");
  }

  const smartResult = await smartSearch({
    search: search || dealToSearch(deal as DealInput),
    query: queryInfo.query,
    manualListings,
    sources,
    limit
  });

  if (queryInfo.confidence === "LOW") {
    warnings.push("Only generic product context is available, so external comps may be weak or mismatched.");
  }
  if (smartResult.mode === "DEEP") {
    warnings.push("Deep Search uses more SerpAPI searches.");
  }
  warnings.push(...smartResult.quality.reasons);

  return {
    listings: dedupeAndNormalize(smartResult.listings),
    sourceStatuses: smartResult.statuses,
    query: queryInfo.query,
    queryConfidence: confidenceMin(queryInfo.confidence, smartResult.quality.level),
    warnings: [...new Set(warnings)],
    searchMode: smartResult.mode,
    searchQuality: smartResult.quality,
    estimatedCalls: smartResult.estimatedCalls,
    callsUsed: smartResult.callsUsed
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
  const mustHaveSpecs = cleanSpecsForSearch(search.mustHaveSpecs, query);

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
  const output: ComparableListing[] = [];

  for (const listing of listings) {
    const price = money(listing.price);
    const shippingCost = money(listing.shippingCost);
    const totalPrice = money(listing.totalPrice) || (price > 0 ? roundMoney(price + shippingCost) : 0);
    if (!listing.title) continue;

    const key = dedupeKey(listing, totalPrice);
    const existingIndex = output.findIndex((item) => dedupeKey(item, money(item.totalPrice)) === key);
    if (existingIndex >= 0) {
      output[existingIndex] = mergeDuplicate(output[existingIndex], { ...listing, price, shippingCost, totalPrice });
      continue;
    }
    output.push({ ...listing, price: price || null, shippingCost, totalPrice: totalPrice || null });
  }

  return output;
}

function dealToSearch(deal: DealInput): DealSearchInput {
  return {
    query: deal.title || deal.category || deal.brand || "",
    category: deal.category,
    brand: deal.brand,
    model: deal.model,
    maxBudget: deal.userBudget,
    userPriorities: deal.userPriorities,
    searchMode: "FAST"
  };
}

function clean(value?: string): string {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function cleanSpecsForSearch(specs?: string, query = ""): string {
  const queryHasSize = hasSizeSpec(query);
  const normalizedQuery = normalizeSearchText(query);

  return parseSpecs(String(specs || ""))
    .map((spec) => clean(spec))
    .map((spec) => chooseSearchSpecTerm(spec, normalizedQuery))
    .filter((spec) => spec && !(queryHasSize && hasSizeSpec(spec)))
    .join(" ");
}

function chooseSearchSpecTerm(spec: string, normalizedQuery: string): string {
  const alternatives = getSearchAlternatives(spec);
  const matchingAlternative = alternatives.find((alternative) => normalizedQuery.includes(normalizeSearchText(alternative)));
  if (matchingAlternative) return "";
  return alternatives[0] || spec;
}

function getSearchAlternatives(spec: string): string[] {
  const alternatives = spec
    .split(/\/|\bor\b/i)
    .map((part) => clean(part))
    .filter(Boolean);

  if (alternatives.length <= 1) return [spec];

  const sharedUnit = alternatives
    .map((part) => part.match(/\b(inch|in|gb|tb|hz|k)\b|"\s*$/i)?.[0]?.trim())
    .find(Boolean);

  return alternatives.map((part) => {
    if (!sharedUnit || hasUnit(part)) return part;
    if (!/\d/.test(part)) return part;
    return `${part} ${sharedUnit}`;
  });
}

function hasSizeSpec(value: string): boolean {
  return /\b\d+\s?(inch|in|")\b/i.test(value);
}

function hasUnit(value: string): boolean {
  return /\b(inch|in|gb|tb|hz|k)\b|"\s*$/i.test(value);
}

function normalizeSearchText(value: string): string {
  return clean(value).toLowerCase().replace(/[-_]+/g, " ");
}

function money(value: unknown): number {
  const parsed = Number(value || 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function dedupeKey(listing: ComparableListing, totalPrice: number): string {
  const url = clean(listing.url).toLowerCase().replace(/[?#].*$/, "");
  if (url) return `url|${url}`;
  const merchant = clean(listing.sellerName || listing.source).toLowerCase();
  return `${merchant}|${normalizeTitle(listing.title)}|${totalPrice || ""}`;
}

function mergeDuplicate(existing: ComparableListing, incoming: ComparableListing): ComparableListing {
  const sources = new Set([existing.source, incoming.source]);
  const notes = [existing.notes, incoming.notes, `Also found via ${incoming.source}`].filter(Boolean).join(" | ");
  return {
    ...existing,
    ...incoming,
    source: [...sources].join(" + "),
    sourceEngine: existing.sourceEngine || incoming.sourceEngine,
    url: existing.url || incoming.url,
    imageUrl: existing.imageUrl || incoming.imageUrl,
    notes
  };
}

function normalizeTitle(value: string): string {
  return clean(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 1)
    .slice(0, 12)
    .join(" ");
}

function confidenceMin(a: Confidence, b: Confidence): Confidence {
  const order: Confidence[] = ["LOW", "MEDIUM", "HIGH"];
  return order[Math.min(order.indexOf(a), order.indexOf(b))];
}
