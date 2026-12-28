import { calculateMedian, roundMoney } from "@/lib/dealMath";
import { matchSpecs, explainSpecMatch } from "@/lib/specMatcher";
import type { ComparableListing, DealRankingResult, RankedDeal, RankingWeights, RiskLevel } from "@/lib/types";

export function rankDeals({
  listings,
  maxResults = 10,
  weights = {},
  mustHaveSpecs = "",
  niceToHaveSpecs = ""
}: {
  listings: ComparableListing[];
  maxResults?: number;
  weights?: RankingWeights;
  mustHaveSpecs?: string;
  niceToHaveSpecs?: string;
}): DealRankingResult {
  const candidates = normalizeCandidates(listings);
  const medianPrice = calculateMedian(candidates.map((listing) => money(listing.totalPrice)));
  const rankedDeals = candidates
    .map((listing) => scoreListing(listing, medianPrice, weights, mustHaveSpecs, niceToHaveSpecs))
    .sort((a, b) => b.score - a.score)
    .map((deal, index) => ({ ...deal, rank: index + 1 }))
    .slice(0, clamp(Math.round(maxResults), 1, 10));

  const cheapest = [...rankedDeals].sort((a, b) => money(a.listing.totalPrice) - money(b.listing.totalPrice))[0];
  const safest = [...rankedDeals].sort((a, b) => riskSortValue(a.riskLevel) - riskSortValue(b.riskLevel) || b.score - a.score)[0];

  return {
    rankedDeals,
    bestOverall: rankedDeals[0],
    cheapest,
    safest,
    avoid: rankedDeals.filter((deal) => deal.score < 45 || deal.riskLevel === "HIGH"),
    medianPrice,
    sampleSize: candidates.length,
    notes: buildNotes(candidates.length, medianPrice)
  };
}

function scoreListing(
  listing: ComparableListing,
  medianPrice: number | undefined,
  weights: RankingWeights,
  mustHaveSpecs: string = "",
  niceToHaveSpecs: string = ""
): RankedDeal {
  let score = 50;
  const reasons: string[] = [];
  const warnings: string[] = [];
  const badges: string[] = [];
  const condition = `${listing.condition || ""} ${listing.notes || ""}`.toLowerCase();
  const source = listing.source.toLowerCase();
  const listingTotal = money(listing.totalPrice);
  const priceVsMedian = medianPrice ? Math.round(((listingTotal - medianPrice) / medianPrice) * 100) : undefined;

  // Check spec matching early: confirmed conflicts are severe, unknown specs lower confidence.
  const specMatch = matchSpecs(listing.title, listing.notes, mustHaveSpecs, niceToHaveSpecs);
  const specExplanations = explainSpecMatch(specMatch);

  if (specMatch.missingMustHaves.length > 0 || specMatch.unknownMustHaves.length > 0) {
    score -= specMatch.penaltyPoints;
    warnings.push(
      ...specExplanations.filter((explanation) =>
        explanation.includes("Conflicting") || explanation.includes("not shown")
      )
    );
  }

  // Apply bonus for matched must-haves (gives confidence)
  if (specMatch.matchedMustHaves.length > 0) {
    score += 12;
    reasons.push(...specExplanations.filter(e => e.includes("Has required")));
  }

  // Apply bonus for nice-to-haves
  if (specMatch.matchedNiceToHaves.length > 0) {
    score += specMatch.bonusPoints;
    badges.push("Matches extra specs");
    reasons.push(...specExplanations.filter(e => e.includes("Bonus")));
  }

  if (priceVsMedian !== undefined) {
    if (priceVsMedian <= -20) {
      score += weights.cheapest ? 35 : 30;
      reasons.push("Priced at least 20% below the group median.");
      badges.push("Best price zone");
    } else if (priceVsMedian <= -10) {
      score += weights.cheapest ? 24 : 18;
      reasons.push("Priced 10-20% below the group median.");
    } else if (priceVsMedian > 20) {
      score -= 28;
      warnings.push("Priced more than 20% above the group median.");
    } else if (priceVsMedian > 0) {
      score -= 12;
      warnings.push("Priced above the group median.");
    } else {
      score += 8;
      reasons.push("Priced near or below the group median.");
    }
  } else {
    warnings.push("No median price available; value confidence is lower.");
  }

  if (/new|sealed/.test(condition)) {
    score += weights.bestCondition ? 18 : 12;
    reasons.push("Condition appears new or sealed.");
    badges.push("Best condition");
  } else if (/open box/.test(condition)) {
    score += weights.bestCondition ? 13 : 9;
    reasons.push("Open-box condition can be a good middle ground.");
  } else if (/refurb/.test(condition)) {
    score -= 4;
    warnings.push("Refurbished item depends heavily on warranty and seller quality.");
  } else if (/damaged|parts|cracked|broken|missing/.test(condition)) {
    score -= 35;
    warnings.push("Damage, missing parts, or for-parts wording makes this risky.");
  }

  if (/best buy|amazon|walmart|target|costco|retail/.test(source)) {
    score += weights.safest ? 16 : 10;
    reasons.push("Retail/platform source is generally safer than an unknown local seller.");
    badges.push("Safer source");
  } else if (/facebook|craigslist|offerup|local/.test(source)) {
    score -= 8;
    warnings.push("Local marketplace deal needs in-person testing and no deposit.");
  }

  const sellerRating = sellerRatingPercent(listing.sellerRating);
  if ((sellerRating || 0) >= 98) {
    score += weights.safest ? 10 : 6;
    reasons.push("Seller rating is strong.");
  } else if (sellerRating !== undefined && sellerRating < 95) {
    score -= 14;
    warnings.push("Seller rating is below 95%.");
  }

  if (/warranty|return|30 day|returns/.test(`${listing.notes || ""}`.toLowerCase())) {
    score += weights.warranty ? 14 : 8;
    reasons.push("Notes mention warranty or returns.");
    badges.push("Return/warranty");
  }

  if (/(^|\b)(deposit requested|asks? for deposit|send deposit|prepay|wire|zelle|cashapp|urgent|stock photo|refuse|cannot test|locked|blacklist)(\b|$)/.test(`${listing.notes || ""}`.toLowerCase())) {
    score -= 35;
    warnings.push("Notes contain scam-risk language.");
  }

  score = clamp(Math.round(score), 0, 100);
  const riskLevel = chooseRisk(score, warnings);

  return {
    rank: 0,
    listing,
    score,
    riskLevel,
    priceVsMedian,
    recommendation: recommendationFor(score, riskLevel),
    reasons: reasons.length ? reasons : ["Usable candidate, but not enough strong positive signals were provided."],
    warnings: warnings.length ? warnings : ["No obvious warning signs from the provided candidate details."],
    badges
  };
}

function normalizeCandidates(listings: ComparableListing[]): ComparableListing[] {
  return listings
    .map((listing) => {
      const price = money(listing.price);
      const shippingCost = money(listing.shippingCost);
      const totalPrice = roundMoney(money(listing.totalPrice) || price + shippingCost);
      return {
        ...listing,
        source: listing.source || "Manual",
        title: listing.title || "Untitled candidate",
        price,
        shippingCost,
        totalPrice
      };
    })
    .filter((listing) => listing.totalPrice > 0);
}

function chooseRisk(score: number, warnings: string[]): RiskLevel {
  if (score < 45 || warnings.some((warning) => /scam-risk|damage|locked/i.test(warning))) return "HIGH";
  if (score < 72 || warnings.length >= 2) return "MEDIUM";
  return "LOW";
}

function recommendationFor(score: number, riskLevel: RiskLevel): string {
  if (riskLevel === "HIGH") return "Avoid unless the risk details are resolved.";
  if (score >= 85 && riskLevel === "LOW") return "Best buy candidate if details are accurate.";
  if (score >= 72) return "Good candidate; verify condition, seller, and return terms.";
  if (score >= 55) return "Maybe, but negotiate or choose a safer listing.";
  return "Weak candidate compared with the group.";
}

function buildNotes(sampleSize: number, medianPrice?: number): string[] {
  const notes = [];
  if (!sampleSize) notes.push("Add at least two candidate listings before ranking.");
  if (sampleSize === 1) notes.push("Only one candidate is ranked. Add more listings with URLs to compare different places to buy.");
  if (sampleSize > 0 && sampleSize < 3) notes.push("Ranking works, but confidence is better with at least 3-5 candidates.");
  if (!medianPrice) notes.push("No median was calculated because no valid candidate prices were available.");
  return notes;
}

function riskSortValue(riskLevel: RiskLevel): number {
  if (riskLevel === "LOW") return 0;
  if (riskLevel === "MEDIUM") return 1;
  return 2;
}

function money(value: unknown): number {
  const parsed = Number(value || 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function sellerRatingPercent(value: unknown): number | undefined {
  const rating = Number(value);
  if (!Number.isFinite(rating) || rating <= 0 || rating <= 5) return undefined;
  return rating;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
