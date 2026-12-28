import type { ComparableListing } from "@/lib/types";
import { roundMoney } from "@/lib/dealMath";

type EbaySearchResponse = {
  itemSummaries?: EbayItemSummary[];
};

type EbayItemSummary = {
  title?: string;
  itemWebUrl?: string;
  image?: { imageUrl?: string };
  condition?: string;
  price?: { value?: string };
  shippingOptions?: { shippingCost?: { value?: string } }[];
  seller?: {
    feedbackPercentage?: string;
  };
};

export function hasEbayCredentials(): boolean {
  return Boolean(process.env.EBAY_CLIENT_ID && process.env.EBAY_CLIENT_SECRET);
}

export async function getEbayAccessToken(): Promise<string> {
  if (!hasEbayCredentials()) {
    throw new Error("eBay credentials are not configured.");
  }

  const credentials = Buffer.from(`${process.env.EBAY_CLIENT_ID}:${process.env.EBAY_CLIENT_SECRET}`).toString("base64");
  const body = new URLSearchParams({
    grant_type: "client_credentials",
    scope: "https://api.ebay.com/oauth/api_scope"
  });

  const response = await fetch("https://api.ebay.com/identity/v1/oauth2/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body
  });

  if (!response.ok) {
    throw new Error(`eBay token request failed with ${response.status}.`);
  }

  const data = await response.json();
  return data.access_token;
}

export async function searchEbayListings(query: string, maxPrice?: number, limit = 10): Promise<ComparableListing[]> {
  if (!query.trim()) {
    throw new Error("Search query is required.");
  }

  const token = await getEbayAccessToken();
  const params = new URLSearchParams({
    q: query,
    limit: String(Math.min(Math.max(limit, 1), 50)),
    filter: buildFilter(maxPrice)
  });

  const response = await fetch(`https://api.ebay.com/buy/browse/v1/item_summary/search?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "X-EBAY-C-MARKETPLACE-ID": process.env.EBAY_MARKETPLACE_ID || "EBAY_US"
    }
  });

  if (!response.ok) {
    throw new Error(`eBay search failed with ${response.status}.`);
  }

  const data = await response.json() as EbaySearchResponse;
  return (data.itemSummaries || []).map(normalizeEbayListing).filter((item) => (item.price || 0) > 0);
}

function buildFilter(maxPrice?: number): string {
  const filters = ["buyingOptions:{FIXED_PRICE}"];
  if (maxPrice && maxPrice > 0) {
    filters.push(`price:[..${maxPrice}]`, "priceCurrency:USD");
  }
  return filters.join(",");
}

function normalizeEbayListing(item: EbayItemSummary): ComparableListing {
  const price = money(item.price?.value);
  const shippingCost = money(item.shippingOptions?.[0]?.shippingCost?.value);

  return {
    source: "eBay",
    sourceEngine: "direct_ebay",
    title: item.title || "Untitled eBay listing",
    price,
    shippingCost,
    totalPrice: roundMoney(price + shippingCost),
    condition: item.condition,
    sellerRating: item.seller?.feedbackPercentage ? Number(item.seller.feedbackPercentage) : undefined,
    url: item.itemWebUrl,
    imageUrl: item.image?.imageUrl,
    notes: "eBay Browse API result"
  };
}

function money(value?: string): number {
  const parsed = Number(value || 0);
  return Number.isFinite(parsed) ? parsed : 0;
}
