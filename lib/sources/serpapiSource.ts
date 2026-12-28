import type { ComparableListing, SourceStatus } from "@/lib/types";
import { hasSerpApiKey, serpApiMonthlyLimit } from "@/lib/sources/serpApiShared";
import { searchSerpApiGoogleShopping, serpApiGoogleShoppingStatus } from "@/lib/sources/serpApiGoogleShoppingSource";

export { hasSerpApiKey, serpApiMonthlyLimit };

export function serpApiSourceStatus(): Promise<SourceStatus> {
  return serpApiGoogleShoppingStatus();
}

export async function searchSerpApiShopping(query: string, limit = 10): Promise<{ listings: ComparableListing[]; status: SourceStatus }> {
  const result = await searchSerpApiGoogleShopping(query, limit);
  return { listings: result.listings, status: result.status };
}
