import type { ComparableListing, DealInput, MarketContext } from "@/lib/types";

export function calculateTotalPrice(deal: DealInput): number {
  return roundMoney((deal.askingPrice || 0) + (deal.shippingCost || 0) + (deal.taxOrFees || 0));
}

export function calculateMedian(prices: number[]): number | undefined {
  const validPrices = prices.filter((price) => Number.isFinite(price) && price > 0).sort((a, b) => a - b);
  if (!validPrices.length) return undefined;

  const middle = Math.floor(validPrices.length / 2);
  const median = validPrices.length % 2 === 0
    ? (validPrices[middle - 1] + validPrices[middle]) / 2
    : validPrices[middle];

  return roundMoney(median);
}

export function calculatePercentVsMedian(dealTotal: number, median?: number): number | undefined {
  if (!median || median <= 0) return undefined;
  return Math.round(((dealTotal - median) / median) * 100);
}

export function calculateMarketContext(deal: DealInput, comparableListings: ComparableListing[]): MarketContext {
  const totalDealPrice = calculateTotalPrice(deal);
  const totals = comparableListings
    .map((listing) => listing.totalPrice || (listing.price || 0) + (listing.shippingCost || 0))
    .filter((price) => Number.isFinite(price) && price > 0);
  const medianComparablePrice = calculateMedian(totals);

  return {
    totalDealPrice,
    medianComparablePrice,
    lowestComparablePrice: totals.length ? roundMoney(Math.min(...totals)) : undefined,
    highestComparablePrice: totals.length ? roundMoney(Math.max(...totals)) : undefined,
    sampleSize: totals.length,
    percentVsMedian: calculatePercentVsMedian(totalDealPrice, medianComparablePrice)
  };
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
