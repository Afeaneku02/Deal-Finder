import type { ComparableListing, SourceStatus } from "@/lib/types";
import { fetchSerpApiSource, joinNotes, money, serpApiBaseStatus, total, type SerpApiSourceResult } from "@/lib/sources/serpApiShared";

type AmazonResult = {
  title?: string;
  link?: string;
  price?: unknown;
  extracted_price?: number;
  thumbnail?: string;
  image?: string;
  rating?: number;
  reviews?: number;
  delivery?: string;
  asin?: string;
  sponsored?: boolean;
  is_prime?: boolean;
};

type AmazonResponse = {
  organic_results?: AmazonResult[];
  featured_products?: { products?: AmazonResult[] }[];
};

const source = "Amazon via SerpAPI";

export function serpApiAmazonStatus(): Promise<SourceStatus> {
  return serpApiBaseStatus(source);
}

export function searchSerpApiAmazon(query: string, limit = 10): Promise<SerpApiSourceResult> {
  return fetchSerpApiSource({
    source,
    params: new URLSearchParams({
      engine: "amazon",
      amazon_domain: "amazon.com",
      k: query,
      language: "en_US",
      device: "desktop"
    }),
    normalize: (data) => normalizeAmazon(data as AmazonResponse).slice(0, limit)
  });
}

function normalizeAmazon(data: AmazonResponse): ComparableListing[] {
  const results = [
    ...(data.organic_results || []),
    ...((data.featured_products || []).flatMap((group) => group.products || []))
  ];

  return results
    .map((result) => {
      const price = money(result.extracted_price ?? result.price);
      if (!result.title) return null;
      const listing: ComparableListing = {
        source,
        sourceEngine: "amazon",
        title: result.title,
        price,
        shippingCost: 0,
        totalPrice: total(price),
        condition: "Retail listing",
        sellerName: "Amazon marketplace",
        rating: result.rating,
        reviewCount: result.reviews,
        url: result.link,
        imageUrl: result.thumbnail || result.image,
        notes: joinNotes([result.delivery, result.is_prime ? "Prime" : "", result.sponsored ? "Sponsored" : "", result.asin]),
        confidence: result.sponsored ? "LOW" : "MEDIUM"
      };
      return listing;
    })
    .filter((listing): listing is ComparableListing => Boolean(listing));
}
