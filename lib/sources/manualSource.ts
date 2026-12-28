import type { ComparableListing, SourceStatus } from "@/lib/types";
import { roundMoney } from "@/lib/dealMath";

export function normalizeManualListings(listings: ComparableListing[]): ComparableListing[] {
  return listings
    .map((listing) => {
      const price = money(listing.price);
      const shippingCost = money(listing.shippingCost);
      return {
        ...listing,
        source: listing.source?.trim() || "Manual",
        title: listing.title?.trim() || "Manual comparable",
        price,
        shippingCost,
        totalPrice: roundMoney(price + shippingCost),
        condition: listing.condition?.trim() || undefined,
        url: listing.url?.trim() || undefined,
        imageUrl: listing.imageUrl?.trim() || undefined,
        notes: listing.notes?.trim() || undefined
      };
    })
    .filter((listing) => listing.totalPrice > 0);
}

export function manualSourceStatus(count: number): SourceStatus {
  return {
    source: "manual",
    enabled: true,
    searched: true,
    resultsFound: count,
    usableResults: count,
    message: count > 0 ? `${count} manual comp${count === 1 ? "" : "s"} available` : "Manual comps available; none entered yet"
  };
}

function money(value: unknown): number {
  const parsed = Number(value || 0);
  return Number.isFinite(parsed) ? parsed : 0;
}
