import type { ComparableListing, DealSearchInput, SearchQuality } from "@/lib/types";
import { parseSpecs } from "@/lib/specMatcher";

export function evaluateSearchQuality(listings: ComparableListing[], search: DealSearchInput): SearchQuality {
  const usable = listings.filter((listing) => listing.title && priceOf(listing) > 0);
  const strongCandidates = usable.filter((listing) => candidateScore(listing, search) >= 75).length;
  const reasons: string[] = [];
  const maxBudget = Number(search.maxBudget || 0);
  const withinBudget = maxBudget > 0 ? usable.filter((listing) => priceOf(listing) <= maxBudget).length : usable.length;
  const matchingQuery = usable.filter((listing) => titleMatchesSearch(listing, search)).length;
  const matchingModel = search.model?.trim()
    ? usable.filter((listing) => includesNormalized(listingText(listing), search.model || "")).length
    : usable.length;
  const matchingSpecs = parseSpecs(search.mustHaveSpecs || "").length
    ? usable.filter((listing) => specsVisible(listing, search.mustHaveSpecs || "")).length
    : usable.length;

  if (usable.length < 4) reasons.push("Fewer than 4 usable priced listings.");
  if (withinBudget < Math.min(3, usable.length)) reasons.push("Not enough listings are within budget.");
  if (matchingQuery < Math.ceil(usable.length * 0.5)) reasons.push("Many results do not clearly match the request.");
  if (search.model?.trim() && matchingModel < 2) reasons.push("Exact model is not appearing enough.");
  if (parseSpecs(search.mustHaveSpecs || "").length && matchingSpecs < Math.ceil(usable.length * 0.35)) {
    reasons.push("Must-have specs are not visible in many result titles/snippets.");
  }
  if (strongCandidates < 3) reasons.push("Fewer than 3 strong candidates scored above the quality threshold.");

  if (usable.length >= 6 && strongCandidates >= 3 && matchingQuery >= Math.ceil(usable.length * 0.6) && withinBudget >= Math.min(4, usable.length)) {
    return {
      level: "HIGH",
      usableResults: usable.length,
      strongCandidates,
      reasons: reasons.length ? reasons : ["Enough priced, relevant results were found."],
      shouldExpandSearch: false
    };
  }

  if (usable.length >= 3 && strongCandidates >= 1) {
    return {
      level: "MEDIUM",
      usableResults: usable.length,
      strongCandidates,
      reasons,
      shouldExpandSearch: true
    };
  }

  return {
    level: "LOW",
    usableResults: usable.length,
    strongCandidates,
    reasons: reasons.length ? reasons : ["Results were sparse or weak."],
    shouldExpandSearch: true
  };
}

function candidateScore(listing: ComparableListing, search: DealSearchInput): number {
  let score = 40;
  const price = priceOf(listing);
  if (price > 0) score += 20;
  if (search.maxBudget && price > 0 && price <= search.maxBudget) score += 15;
  if (titleMatchesSearch(listing, search)) score += 15;
  if (search.model?.trim() && includesNormalized(listingText(listing), search.model)) score += 20;
  if (search.mustHaveSpecs && specsVisible(listing, search.mustHaveSpecs)) score += 15;
  if (/google shopping|walmart/i.test(listing.source)) score += 5;
  if (/google search/i.test(listing.source)) score -= 20;
  return score;
}

function titleMatchesSearch(listing: ComparableListing, search: DealSearchInput): boolean {
  const haystack = listingText(listing);
  const parts = [search.brand, search.category, ...importantQueryWords(search.query)].filter(Boolean);
  if (!parts.length) return true;
  return parts.some((part) => includesNormalized(haystack, part || ""));
}

function specsVisible(listing: ComparableListing, specs: string): boolean {
  const haystack = listingText(listing);
  const specItems = parseSpecs(specs);
  if (!specItems.length) return true;
  return specItems.some((spec) => spec.split(/\/|\bor\b/i).some((part) => includesNormalized(haystack, part)));
}

function importantQueryWords(query: string): string[] {
  return query
    .split(/\s+/)
    .map((word) => word.trim())
    .filter((word) => word.length >= 3 && !/^(the|and|for|with|want|need|inch|smart)$/i.test(word));
}

function listingText(listing: ComparableListing): string {
  return [listing.title, listing.snippet, listing.notes].filter(Boolean).join(" ");
}

function includesNormalized(haystack: string, needle: string): boolean {
  const normalizedNeedle = normalize(needle);
  if (!normalizedNeedle) return false;
  return normalize(haystack).includes(normalizedNeedle);
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
}

function priceOf(listing: ComparableListing): number {
  const price = Number(listing.totalPrice ?? listing.price ?? 0);
  return Number.isFinite(price) ? price : 0;
}
