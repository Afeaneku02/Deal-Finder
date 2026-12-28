import type { ComparableListing, SourceStatus } from "@/lib/types";
import { fetchSerpApiSource, joinNotes, money, serpApiBaseStatus, total, type SerpApiSourceResult } from "@/lib/sources/serpApiShared";

type EbayResult = {
  title?: string;
  link?: string;
  url?: string;
  price?: unknown;
  extracted_price?: number;
  shipping?: unknown;
  condition?: string;
  seller?: { name?: string; rating?: number; positive_feedback_percent?: number };
  thumbnail?: string;
  image?: string;
  extensions?: string[];
  snippet?: string;
};

type EbayResponse = {
  organic_results?: EbayResult[];
  inline_results?: EbayResult[];
};

const source = "eBay via SerpAPI";

export function serpApiEbayStatus(): Promise<SourceStatus> {
  return serpApiBaseStatus(source);
}

export function searchSerpApiEbay(query: string, limit = 10): Promise<SerpApiSourceResult> {
  return fetchSerpApiSource({
    source,
    params: new URLSearchParams({
      engine: "ebay",
      _nkw: query,
      ebay_domain: "ebay.com",
      _ipg: "25"
    }),
    normalize: (data) => normalizeEbay(data as EbayResponse).slice(0, limit)
  });
}

function normalizeEbay(data: EbayResponse): ComparableListing[] {
  const results = [...(data.organic_results || []), ...(data.inline_results || [])];
  return results
    .map((result) => {
      const price = money(result.extracted_price ?? result.price);
      const shippingCost = money(result.shipping) || 0;
      if (!result.title) return null;
      const listing: ComparableListing = {
        source,
        sourceEngine: "ebay",
        title: result.title,
        price,
        shippingCost,
        totalPrice: total(price, shippingCost),
        condition: result.condition,
        sellerName: result.seller?.name,
        sellerRating: result.seller?.positive_feedback_percent ?? result.seller?.rating,
        url: result.link || result.url,
        imageUrl: result.thumbnail || result.image,
        snippet: result.snippet,
        notes: joinNotes([result.condition, result.snippet, result.extensions]),
        confidence: "MEDIUM"
      };
      return listing;
    })
    .filter((listing): listing is ComparableListing => Boolean(listing));
}
