import type { ComparableListing, SourceStatus } from "@/lib/types";
import { roundMoney } from "@/lib/dealMath";
import { getUsageCounter, incrementUsageCounter } from "@/lib/usageCounter";

type SerpApiShoppingResult = {
  title?: string;
  source?: string;
  price?: string;
  extracted_price?: number;
  product_link?: string;
  link?: string;
  thumbnail?: string;
  rating?: number;
  reviews?: number;
  delivery?: string;
  tag?: string;
  extensions?: string[];
  snippet?: string;
};

type SerpApiResponse = {
  error?: string;
  shopping_results?: SerpApiShoppingResult[];
  categorized_shopping_results?: { shopping_results?: SerpApiShoppingResult[] }[];
};

const usageName = "serpapi";

export function hasSerpApiKey(): boolean {
  return Boolean(process.env.SERPAPI_API_KEY);
}

export function serpApiMonthlyLimit(): number {
  const parsed = Number(process.env.SERPAPI_MONTHLY_LIMIT || 100);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 100;
}

export async function serpApiSourceStatus(): Promise<SourceStatus> {
  const usage = await getUsageCounter(usageName, serpApiMonthlyLimit());

  if (!hasSerpApiKey()) {
    return {
      source: "serpapi",
      enabled: false,
      message: "SerpAPI key missing. Add SERPAPI_API_KEY to enable Google Shopping search.",
      usage
    };
  }

  if (usage.remaining <= 0) {
    return {
      source: "serpapi",
      enabled: false,
      message: "SerpAPI monthly local limit reached. Increase SERPAPI_MONTHLY_LIMIT or wait for next month.",
      usage
    };
  }

  return {
    source: "serpapi",
    enabled: true,
    message: `SerpAPI ready. ${usage.remaining}/${usage.limit} local tracked searches remaining for ${usage.period}.`,
    usage
  };
}

export async function searchSerpApiShopping(query: string, limit = 10): Promise<{ listings: ComparableListing[]; status: SourceStatus }> {
  const before = await serpApiSourceStatus();
  if (!before.enabled) return { listings: [], status: before };

  const params = new URLSearchParams({
    engine: "google_shopping",
    q: query,
    api_key: process.env.SERPAPI_API_KEY || "",
    gl: "us",
    hl: "en",
    num: String(Math.min(Math.max(limit, 1), 20))
  });

  if (process.env.SERPAPI_LOCATION) {
    params.set("location", process.env.SERPAPI_LOCATION);
  }

  const response = await fetch(`https://serpapi.com/search.json?${params.toString()}`);
  const usage = await incrementUsageCounter(usageName, serpApiMonthlyLimit());

  if (!response.ok) {
    return {
      listings: [],
      status: {
        source: "serpapi",
        enabled: false,
        message: `SerpAPI request failed with ${response.status}. Local tracked usage: ${usage.used}/${usage.limit}.`,
        usage
      }
    };
  }

  const data = await response.json() as SerpApiResponse;
  if (data.error) {
    return {
      listings: [],
      status: {
        source: "serpapi",
        enabled: false,
        message: `SerpAPI error: ${data.error}. Local tracked usage: ${usage.used}/${usage.limit}.`,
        usage
      }
    };
  }

  const rawResults = [
    ...(data.shopping_results || []),
    ...((data.categorized_shopping_results || []).flatMap((group) => group.shopping_results || []))
  ];

  const listings = rawResults
    .map(normalizeSerpApiResult)
    .filter((listing): listing is ComparableListing => Boolean(listing))
    .slice(0, limit);

  return {
    listings,
    status: {
      source: "serpapi",
      enabled: true,
      message: `${listings.length} Google Shopping result${listings.length === 1 ? "" : "s"} found via SerpAPI. Local tracked usage: ${usage.used}/${usage.limit}.`,
      usage
    }
  };
}

function normalizeSerpApiResult(result: SerpApiShoppingResult): ComparableListing | null {
  const price = money(result.extracted_price ?? result.price);
  if (!result.title || price <= 0) return null;

  const notes = [
    result.delivery,
    result.tag,
    result.snippet,
    result.rating ? `Rating ${result.rating}${result.reviews ? ` from ${result.reviews} reviews` : ""}` : "",
    ...(result.extensions || [])
  ].filter(Boolean).join(" | ");

  return {
    source: result.source ? `SerpAPI - ${result.source}` : "SerpAPI - Google Shopping",
    title: result.title,
    price,
    shippingCost: 0,
    totalPrice: roundMoney(price),
    condition: "Retail listing",
    sellerRating: result.rating,
    url: result.product_link || result.link,
    imageUrl: result.thumbnail,
    notes
  };
}

function money(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const parsed = Number(String(value || "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}
