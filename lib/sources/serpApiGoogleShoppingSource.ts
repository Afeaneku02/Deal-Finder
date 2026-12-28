import type { ComparableListing, SourceStatus } from "@/lib/types";
import { fetchSerpApiSource, joinNotes, money, serpApiBaseStatus, total, type SerpApiSourceResult } from "@/lib/sources/serpApiShared";

type ShoppingResult = {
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

type ShoppingResponse = {
  shopping_results?: ShoppingResult[];
  categorized_shopping_results?: { shopping_results?: ShoppingResult[] }[];
};

const source = "Google Shopping";

export function serpApiGoogleShoppingStatus(): Promise<SourceStatus> {
  return serpApiBaseStatus(source);
}

export function searchSerpApiGoogleShopping(query: string, limit = 10): Promise<SerpApiSourceResult> {
  const params = new URLSearchParams({
    engine: "google_shopping",
    q: query,
    gl: "us",
    hl: "en",
    num: String(Math.min(Math.max(limit, 1), 20))
  });

  if (process.env.SERPAPI_LOCATION) params.set("location", process.env.SERPAPI_LOCATION);

  return fetchSerpApiSource({
    source,
    params,
    normalize: (data) => normalizeShopping(data as ShoppingResponse).slice(0, limit)
  });
}

function normalizeShopping(data: ShoppingResponse): ComparableListing[] {
  const rawResults = [
    ...(data.shopping_results || []),
    ...((data.categorized_shopping_results || []).flatMap((group) => group.shopping_results || []))
  ];

  return rawResults
    .map((result) => {
      const price = money(result.extracted_price ?? result.price);
      if (!result.title) return null;
      const listing: ComparableListing = {
        source: result.source ? `Google Shopping - ${result.source}` : "Google Shopping",
        sourceEngine: "google_shopping",
        title: result.title,
        price,
        shippingCost: 0,
        totalPrice: total(price),
        condition: "Retail listing",
        rating: result.rating,
        reviewCount: result.reviews,
        url: result.product_link || result.link,
        imageUrl: result.thumbnail,
        snippet: result.snippet,
        notes: joinNotes([result.delivery, result.tag, result.snippet, result.rating ? `Product rating ${result.rating}` : "", result.extensions]),
        confidence: "MEDIUM"
      };
      return listing;
    })
    .filter((listing): listing is ComparableListing => Boolean(listing));
}
