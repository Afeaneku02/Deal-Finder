import type { ComparableListing, SourceStatus } from "@/lib/types";
import { fetchSerpApiSource, joinNotes, money, serpApiBaseStatus, total, type SerpApiSourceResult } from "@/lib/sources/serpApiShared";

type WalmartResult = {
  title?: string;
  name?: string;
  price?: unknown;
  extracted_price?: number;
  primary_offer?: { offer_price?: number; min_price?: number };
  product_page_url?: string;
  link?: string;
  thumbnail?: string;
  image?: string;
  rating?: number;
  reviews?: number;
  seller?: string;
  seller_name?: string;
  shipping?: string;
  extensions?: string[];
  description?: string;
  snippet?: string;
};

type WalmartResponse = {
  organic_results?: WalmartResult[];
  featured_item?: WalmartResult;
};

const source = "Walmart via SerpAPI";

export function serpApiWalmartStatus(): Promise<SourceStatus> {
  return serpApiBaseStatus(source);
}

export function searchSerpApiWalmart(query: string, limit = 10): Promise<SerpApiSourceResult> {
  return fetchSerpApiSource({
    source,
    params: new URLSearchParams({
      engine: "walmart",
      query,
      device: "desktop"
    }),
    normalize: (data) => normalizeWalmart(data as WalmartResponse).slice(0, limit)
  });
}

function normalizeWalmart(data: WalmartResponse): ComparableListing[] {
  const results = [data.featured_item, ...(data.organic_results || [])].filter(Boolean) as WalmartResult[];
  return results
    .map((result) => {
      const price = money(result.extracted_price ?? result.primary_offer?.offer_price ?? result.primary_offer?.min_price ?? result.price);
      const title = result.title || result.name;
      if (!title) return null;
      const listing: ComparableListing = {
        source,
        sourceEngine: "walmart",
        title,
        price,
        shippingCost: 0,
        totalPrice: total(price),
        condition: "Retail listing",
        sellerName: result.seller_name || result.seller || "Walmart",
        rating: result.rating,
        reviewCount: result.reviews,
        url: result.product_page_url || result.link,
        imageUrl: result.thumbnail || result.image,
        snippet: result.snippet || result.description,
        notes: joinNotes([result.shipping, result.snippet, result.description, result.extensions]),
        confidence: "HIGH"
      };
      return listing;
    })
    .filter((listing): listing is ComparableListing => Boolean(listing));
}
