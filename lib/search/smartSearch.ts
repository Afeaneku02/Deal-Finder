import type { ComparableListing, DealSearchInput, SearchMode, SearchQuality, SourceSelection, SourceStatus } from "@/lib/types";
import { normalizeManualListings, manualSourceStatus } from "@/lib/sources/manualSource";
import { searchSerpApiAmazon } from "@/lib/sources/serpApiAmazonSource";
import { searchSerpApiEbay } from "@/lib/sources/serpApiEbaySource";
import { searchSerpApiGoogleSearch } from "@/lib/sources/serpApiGoogleSearchSource";
import { searchSerpApiGoogleShopping } from "@/lib/sources/serpApiGoogleShoppingSource";
import { searchSerpApiWalmart } from "@/lib/sources/serpApiWalmartSource";
import { evaluateSearchQuality } from "@/lib/search/searchQuality";

type SmartSearchInput = {
  search: DealSearchInput;
  query: string;
  manualListings: ComparableListing[];
  sources?: SourceSelection;
  limit?: number;
};

type SmartSearchResult = {
  listings: ComparableListing[];
  statuses: SourceStatus[];
  quality: SearchQuality;
  mode: SearchMode;
  estimatedCalls: number;
  callsUsed: number;
};

type SerpRunner = () => Promise<{ listings: ComparableListing[]; status: SourceStatus; callsUsed: number }>;

export async function smartSearch({
  search,
  query,
  manualListings,
  sources,
  limit = 10
}: SmartSearchInput): Promise<SmartSearchResult> {
  const selected = selectedSources(search, sources);
  const mode = search.searchMode || "FAST";
  const manual = selected.manual ? normalizeManualListings(manualListings) : [];
  const statuses: SourceStatus[] = selected.manual ? [manualSourceStatus(manual.length)] : [skippedStatus("Manual", "Manual comps disabled.")];

  if (mode === "MANUAL") {
    return {
      listings: manual,
      statuses: [
        ...statuses,
        skippedStatus("Google Shopping", "Manual Only mode did not call SerpAPI."),
        skippedStatus("eBay via SerpAPI", "Manual Only mode did not call SerpAPI."),
        skippedStatus("Walmart via SerpAPI", "Manual Only mode did not call SerpAPI."),
        skippedStatus("Amazon via SerpAPI", "Manual Only mode did not call SerpAPI."),
        skippedStatus("Google Search via SerpAPI", "Manual Only mode did not call SerpAPI.")
      ],
      quality: manualQuality(manual),
      mode,
      estimatedCalls: 0,
      callsUsed: 0
    };
  }

  if (mode === "DEEP") {
    const runners = deepRunners(selected, query, limit);
    const results = await Promise.all(runners.map((runner) => runner.run()));
    const listings = [...manual, ...results.flatMap((result) => result.listings)];
    return {
      listings,
      statuses: [...statuses, ...results.map((result) => result.status), ...unsearchedDeepStatuses(selected)],
      quality: evaluateSearchQuality(listings, search),
      mode,
      estimatedCalls: runners.length,
      callsUsed: results.reduce((sum, result) => sum + result.callsUsed, 0)
    };
  }

  return fastSearch({ search, query, manual, selected, statuses, limit });
}

function selectedSources(search: DealSearchInput, sources?: SourceSelection): Required<Pick<SourceSelection, "manual" | "googleShopping" | "serpApiEbay" | "serpApiWalmart" | "serpApiAmazon" | "serpApiGoogleSearch">> {
  const mode = search.searchMode || "FAST";
  const merged = { ...search.selectedSources, ...sources };
  return {
    manual: merged.manual !== false,
    googleShopping: merged.googleShopping !== false && merged.serpapi !== false,
    serpApiEbay: merged.serpApiEbay !== false,
    serpApiWalmart: merged.serpApiWalmart !== false,
    serpApiAmazon: mode === "DEEP" ? merged.serpApiAmazon !== false : merged.serpApiAmazon === true,
    serpApiGoogleSearch: mode === "DEEP" ? merged.serpApiGoogleSearch !== false : merged.serpApiGoogleSearch === true
  };
}

async function fastSearch({
  search,
  query,
  manual,
  selected,
  statuses,
  limit
}: {
  search: DealSearchInput;
  query: string;
  manual: ComparableListing[];
  selected: ReturnType<typeof selectedSources>;
  statuses: SourceStatus[];
  limit: number;
}): Promise<SmartSearchResult> {
  let listings = [...manual];
  let callsUsed = 0;
  let searchStatuses = [...statuses];

  if (!selected.googleShopping) {
    searchStatuses.push(skippedStatus("Google Shopping", "Google Shopping source not selected."));
    const quality = evaluateSearchQuality(listings, search);
    return { listings, statuses: withFastSkipped(searchStatuses, selected), quality, mode: "FAST", estimatedCalls: 0, callsUsed };
  }

  const google = await searchSerpApiGoogleShopping(query, limit);
  callsUsed += google.callsUsed;
  listings = [...listings, ...google.listings];
  let quality = evaluateSearchQuality(listings, search);

  if (!quality.shouldExpandSearch) {
    searchStatuses = [
      ...searchStatuses,
      { ...google.status, message: "Google Shopping produced strong results. Extra sources were not used." },
      skippedStatus("eBay via SerpAPI", "Fast Search stopped after strong Google Shopping results."),
      skippedStatus("Walmart via SerpAPI", "Fast Search stopped after strong Google Shopping results."),
      skippedStatus("Amazon via SerpAPI", "Fast Search stopped after strong Google Shopping results."),
      skippedStatus("Google Search via SerpAPI", "Fast Search stopped after strong Google Shopping results.")
    ];
    return { listings, statuses: searchStatuses, quality, mode: "FAST", estimatedCalls: 1, callsUsed };
  }

  const fallbackRunners = [
    selected.serpApiEbay ? { run: () => searchSerpApiEbay(query, limit) } : undefined,
    selected.serpApiWalmart ? { run: () => searchSerpApiWalmart(query, limit) } : undefined
  ].filter(Boolean) as { run: SerpRunner }[];
  const fallbackResults = await Promise.all(fallbackRunners.map((runner) => runner.run()));
  callsUsed += fallbackResults.reduce((sum, result) => sum + result.callsUsed, 0);
  listings = [...listings, ...fallbackResults.flatMap((result) => result.listings)];
  quality = evaluateSearchQuality(listings, search);
  searchStatuses = [...searchStatuses, google.status, ...fallbackResults.map((result) => result.status)];

  if (quality.level === "LOW") {
    const finalRunners = [
      selected.serpApiAmazon ? { run: () => searchSerpApiAmazon(query, limit) } : undefined,
      selected.serpApiGoogleSearch ? { run: () => searchSerpApiGoogleSearch(query, limit) } : undefined
    ].filter(Boolean) as { run: SerpRunner }[];
    const finalResults = await Promise.all(finalRunners.map((runner) => runner.run()));
    callsUsed += finalResults.reduce((sum, result) => sum + result.callsUsed, 0);
    listings = [...listings, ...finalResults.flatMap((result) => result.listings)];
    quality = evaluateSearchQuality(listings, search);
    searchStatuses = [...searchStatuses, ...finalResults.map((result) => result.status)];
  }

  return {
    listings,
    statuses: withFastSkipped(searchStatuses, selected),
    quality,
    mode: "FAST",
    estimatedCalls: estimateFastCalls(selected),
    callsUsed
  };
}

function deepRunners(selected: ReturnType<typeof selectedSources>, query: string, limit: number): { source: string; run: SerpRunner }[] {
  return [
    selected.googleShopping ? { source: "Google Shopping", run: () => searchSerpApiGoogleShopping(query, limit) } : undefined,
    selected.serpApiEbay ? { source: "eBay via SerpAPI", run: () => searchSerpApiEbay(query, limit) } : undefined,
    selected.serpApiWalmart ? { source: "Walmart via SerpAPI", run: () => searchSerpApiWalmart(query, limit) } : undefined,
    selected.serpApiAmazon ? { source: "Amazon via SerpAPI", run: () => searchSerpApiAmazon(query, limit) } : undefined,
    selected.serpApiGoogleSearch ? { source: "Google Search via SerpAPI", run: () => searchSerpApiGoogleSearch(query, limit) } : undefined
  ].filter(Boolean) as { source: string; run: SerpRunner }[];
}

function withFastSkipped(statuses: SourceStatus[], selected: ReturnType<typeof selectedSources>): SourceStatus[] {
  const existing = new Set(statuses.map((status) => status.source));
  const skipped: SourceStatus[] = [];
  for (const [key, label] of [
    ["serpApiEbay", "eBay via SerpAPI"],
    ["serpApiWalmart", "Walmart via SerpAPI"],
    ["serpApiAmazon", "Amazon via SerpAPI"],
    ["serpApiGoogleSearch", "Google Search via SerpAPI"]
  ] as const) {
    if (!existing.has(label)) {
      skipped.push(skippedStatus(label, selected[key] ? "Fast Search did not need this source." : "Source not selected."));
    }
  }
  return [...statuses, ...skipped];
}

function unsearchedDeepStatuses(selected: ReturnType<typeof selectedSources>): SourceStatus[] {
  return [
    selected.googleShopping ? undefined : skippedStatus("Google Shopping", "Source not selected."),
    selected.serpApiEbay ? undefined : skippedStatus("eBay via SerpAPI", "Source not selected."),
    selected.serpApiWalmart ? undefined : skippedStatus("Walmart via SerpAPI", "Source not selected."),
    selected.serpApiAmazon ? undefined : skippedStatus("Amazon via SerpAPI", "Source not selected."),
    selected.serpApiGoogleSearch ? undefined : skippedStatus("Google Search via SerpAPI", "Source not selected.")
  ].filter(Boolean) as SourceStatus[];
}

function estimateFastCalls(selected: ReturnType<typeof selectedSources>): number {
  return 1 + Number(selected.serpApiEbay) + Number(selected.serpApiWalmart) + Number(selected.serpApiAmazon) + Number(selected.serpApiGoogleSearch);
}

function manualQuality(listings: ComparableListing[]): SearchQuality {
  return {
    level: listings.length >= 3 ? "MEDIUM" : "LOW",
    usableResults: listings.length,
    strongCandidates: listings.length,
    reasons: listings.length >= 3 ? ["Manual comps are available."] : ["Manual Mode works, but confidence is lower with fewer than 3 comps."],
    shouldExpandSearch: false
  };
}

function skippedStatus(source: string, message: string): SourceStatus {
  return {
    source,
    enabled: false,
    searched: false,
    resultsFound: 0,
    usableResults: 0,
    message
  };
}
