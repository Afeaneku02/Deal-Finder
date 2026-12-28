import type { ComparableListing, SourceStatus } from "@/lib/types";
import { roundMoney } from "@/lib/dealMath";
import { getUsageCounter, incrementUsageCounter } from "@/lib/usageCounter";

export type SerpApiSourceResult = {
  listings: ComparableListing[];
  status: SourceStatus;
  callsUsed: number;
};

type CacheEntry = {
  listings: ComparableListing[];
  period: string;
};

const usageName = "serpapi";
const cache = new Map<string, CacheEntry>();

export function hasSerpApiKey(): boolean {
  return Boolean(process.env.SERPAPI_API_KEY);
}

export function serpApiMonthlyLimit(): number {
  const parsed = Number(process.env.SERPAPI_MONTHLY_LIMIT || 100);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 100;
}

export async function serpApiBaseStatus(source: string): Promise<SourceStatus> {
  const usage = await getUsageCounter(usageName, serpApiMonthlyLimit());

  if (!hasSerpApiKey()) {
    return {
      source,
      enabled: false,
      searched: false,
      resultsFound: 0,
      usableResults: 0,
      message: "SerpAPI not configured. Add SERPAPI_API_KEY or use Manual Only.",
      usage
    };
  }

  if (usage.remaining <= 0) {
    return {
      source,
      enabled: false,
      searched: false,
      resultsFound: 0,
      usableResults: 0,
      message: "SerpAPI monthly local limit reached.",
      usage
    };
  }

  return {
    source,
    enabled: true,
    searched: false,
    resultsFound: 0,
    usableResults: 0,
    message: `SerpAPI ready. ${usage.remaining}/${usage.limit} local tracked searches remaining for ${usage.period}.`,
    usage
  };
}

export async function fetchSerpApiSource({
  source,
  params,
  normalize
}: {
  source: string;
  params: URLSearchParams;
  normalize: (data: unknown) => ComparableListing[];
}): Promise<SerpApiSourceResult> {
  const before = await serpApiBaseStatus(source);
  if (!before.enabled) return { listings: [], status: before, callsUsed: 0 };

  params.set("api_key", process.env.SERPAPI_API_KEY || "");
  const cacheKey = `${source}|${params.toString()}`;
  const cached = cache.get(cacheKey);
  if (cached && cached.period === before.usage?.period) {
    return {
      listings: cached.listings,
      status: {
        ...before,
        searched: true,
        resultsFound: cached.listings.length,
        usableResults: countUsable(cached.listings),
        message: `${source} reused cached results for this session.`
      },
      callsUsed: 0
    };
  }

  const response = await fetch(`https://serpapi.com/search.json?${params.toString()}`);
  const usage = await incrementUsageCounter(usageName, serpApiMonthlyLimit());

  if (!response.ok) {
    return {
      listings: [],
      status: {
        source,
        enabled: false,
        searched: true,
        resultsFound: 0,
        usableResults: 0,
        message: `${source} request failed with ${response.status}. Local tracked usage: ${usage.used}/${usage.limit}.`,
        usage
      },
      callsUsed: 1
    };
  }

  const data = await response.json();
  const error = typeof data === "object" && data && "error" in data ? String((data as { error?: unknown }).error || "") : "";
  if (error) {
    return {
      listings: [],
      status: {
        source,
        enabled: false,
        searched: true,
        resultsFound: 0,
        usableResults: 0,
        message: `${source} error: ${error}. Local tracked usage: ${usage.used}/${usage.limit}.`,
        usage
      },
      callsUsed: 1
    };
  }

  const listings = normalize(data);
  cache.set(cacheKey, { listings, period: usage.period });

  return {
    listings,
    status: {
      source,
      enabled: true,
      searched: true,
      resultsFound: listings.length,
      usableResults: countUsable(listings),
      message: `${listings.length} result${listings.length === 1 ? "" : "s"} found via ${source}. Local tracked usage: ${usage.used}/${usage.limit}.`,
      usage
    },
    callsUsed: 1
  };
}

export function money(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) && value > 0 ? value : null;
  if (typeof value === "object" && value) {
    const maybePrice = value as { value?: unknown; extracted?: unknown; raw?: unknown };
    return money(maybePrice.value ?? maybePrice.extracted ?? maybePrice.raw);
  }
  const parsed = Number(String(value || "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function total(price: number | null, shippingCost: number | null = 0): number | null {
  if (!price) return null;
  return roundMoney(price + (shippingCost || 0));
}

export function countUsable(listings: ComparableListing[]): number {
  return listings.filter((listing) => listing.title && money(listing.totalPrice ?? listing.price)).length;
}

export function joinNotes(parts: unknown[]): string | undefined {
  const notes = parts
    .flatMap((part) => Array.isArray(part) ? part : [part])
    .map((part) => String(part || "").trim())
    .filter(Boolean);
  return notes.length ? notes.join(" | ") : undefined;
}
