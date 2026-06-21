import type { ComparableListing, DealInput, DealReview, MarketContext, RiskLevel, Verdict } from "@/lib/types";

const majorScamPatterns = [
  /deposit|hold fee|prepay/i,
  /refus(?:e|es|ing).{0,20}test|won.?t.{0,20}test|cannot test/i,
  /stock photos? only/i,
  /mismatch|photos?.{0,20}do(?:es)? not match|different model/i,
  /outside (?:the )?platform|zelle|wire transfer|friends and family|cashapp/i,
  /urgent|today only|pressure|must sell now/i
];

export function reviewDealWithRules(
  deal: DealInput,
  comparableListings: ComparableListing[],
  marketContext: MarketContext
): DealReview {
  let score = 50;
  const goodSigns: string[] = [];
  const redFlags: string[] = [];
  const suspiciousText = `${deal.suspiciousDetails || ""} ${deal.sellerNotes || ""}`;
  const condition = deal.condition.toLowerCase();

  if (marketContext.percentVsMedian !== undefined) {
    if (marketContext.percentVsMedian <= -20) {
      score += 25;
      goodSigns.push("Price is at least 20% below the comparable median.");
    } else if (marketContext.percentVsMedian <= -10) {
      score += 15;
      goodSigns.push("Price is 10-20% below the comparable median.");
    } else if (marketContext.percentVsMedian >= 20) {
      score -= 30;
      redFlags.push("Price is at least 20% above the comparable median.");
    } else if (marketContext.percentVsMedian > 0) {
      score -= 15;
      redFlags.push("Price is above the comparable median.");
    }
  } else {
    redFlags.push("No usable comparable prices were provided, so value confidence is lower.");
  }

  if (deal.returnPolicy?.trim()) {
    score += 10;
    goodSigns.push("Return policy or buyer protection is listed.");
  } else if (deal.deliveryType === "SHIPPED") {
    score -= 15;
    redFlags.push("No return policy was provided for a shipped item.");
  }

  if ((deal.sellerRating || 0) >= 98) {
    score += 10;
    goodSigns.push("Seller rating is 98% or higher.");
  } else if (deal.sellerRating !== undefined && deal.sellerRating < 95) {
    score -= 15;
    redFlags.push("Seller rating is below 95%.");
  }

  if ((deal.sellerFeedbackCount || 0) >= 100) {
    score += 5;
    goodSigns.push("Seller has at least 100 feedback ratings.");
  } else if (deal.sellerFeedbackCount !== undefined && deal.sellerFeedbackCount < 10) {
    score -= 10;
    redFlags.push("Seller has fewer than 10 feedback ratings.");
  }

  if (deal.warranty?.trim()) {
    score += 5;
    goodSigns.push("Warranty coverage was mentioned.");
  }

  if (/new|sealed/.test(condition)) {
    score += 5;
    goodSigns.push("Condition is listed as new or sealed.");
  }

  if (deal.suspiciousDetails?.trim()) {
    score -= 20;
    redFlags.push("Suspicious details were provided by the buyer.");
  }

  for (const pattern of majorScamPatterns) {
    if (pattern.test(suspiciousText)) {
      redFlags.push(flagForPattern(pattern));
      score -= 15;
    }
  }

  if (!deal.model?.trim()) redFlags.push("Exact model number is missing.");
  if (!deal.listingUrl?.trim()) redFlags.push("Listing URL was not provided.");
  if (!comparableListings.length) redFlags.push("No manual or eBay comparable listings were included.");

  score = clamp(score, 0, 100);
  const hasMajorScamFlag = majorScamPatterns.some((pattern) => pattern.test(suspiciousText));
  const riskLevel = chooseRisk(score, redFlags, hasMajorScamFlag);
  const verdict = chooseVerdict(score, riskLevel, hasMajorScamFlag);
  const suggestedOffer = calculateOffer(deal, marketContext);

  return {
    verdict,
    score,
    riskLevel,
    quickTake: buildQuickTake(deal, marketContext, verdict),
    priceJudgment: buildPriceJudgment(marketContext),
    goodSigns: goodSigns.length ? unique(goodSigns) : ["No strong good signs were provided yet."],
    redFlags: redFlags.length ? unique(redFlags) : ["No obvious red flags from the submitted details."],
    questionsToAskSeller: [
      "Can you confirm the exact model number and serial number?",
      "Can you show it working and confirm what accessories are included?",
      "Why are you selling it, and are there any defects, repairs, locks, or missing parts?"
    ],
    whatToCheckBeforeBuying: deal.deliveryType === "LOCAL_PICKUP"
      ? [
          "Do not send a deposit before meeting.",
          "Meet in a safe public place when possible.",
          "Test the item before paying and verify the model number and serial number.",
          "Check for damage, missing accessories, locked accounts, or activation issues.",
          "Use a payment method you are comfortable with only after inspection."
        ]
      : [
          "Confirm the return policy, seller rating, feedback count, shipping cost, and buyer protection.",
          "Verify whether the item is new, open box, refurbished, or used.",
          "Check whether manufacturer warranty applies.",
          "Make sure listing photos and model details match the item being sold."
        ],
    negotiationAdvice: `Offer around $${suggestedOffer}. Pay asking only if the item tests cleanly, the model matches, and the seller protection/risk picture is solid.`,
    finalRecommendation: finalRecommendation(verdict),
    confidence: marketContext.sampleSize >= 5 && deal.model ? "HIGH" : marketContext.sampleSize >= 2 ? "MEDIUM" : "LOW"
  };
}

function buildQuickTake(deal: DealInput, marketContext: MarketContext, verdict: Verdict): string {
  const total = `$${marketContext.totalDealPrice.toFixed(2)}`;
  if (marketContext.medianComparablePrice) {
    return `${deal.title} totals ${total}, which is ${Math.abs(marketContext.percentVsMedian || 0)}% ${(marketContext.percentVsMedian || 0) <= 0 ? "below" : "above"} the comparable median. My rule-based call is ${verdict.replace("_", " ")} after seller and listing risk checks.`;
  }
  return `${deal.title} totals ${total}. I need more market comps before judging value strongly, so this call leans on seller trust, condition, and scam-risk details.`;
}

function buildPriceJudgment(marketContext: MarketContext): string {
  if (!marketContext.medianComparablePrice || marketContext.percentVsMedian === undefined) {
    return "Price judgment is incomplete because no usable comparable prices were supplied or found.";
  }

  return `Total deal price is $${marketContext.totalDealPrice.toFixed(2)} versus a median comparable price of $${marketContext.medianComparablePrice.toFixed(2)} from ${marketContext.sampleSize} comp${marketContext.sampleSize === 1 ? "" : "s"}. That is ${marketContext.percentVsMedian}% versus median.`;
}

function chooseRisk(score: number, redFlags: string[], hasMajorScamFlag: boolean): RiskLevel {
  if (hasMajorScamFlag || score < 40 || redFlags.length >= 5) return "HIGH";
  if (score < 75 || redFlags.length >= 2) return "MEDIUM";
  return "LOW";
}

function chooseVerdict(score: number, riskLevel: RiskLevel, hasMajorScamFlag: boolean): Verdict {
  if (hasMajorScamFlag) return "SCAM_RISK";
  if (score >= 85 && riskLevel === "LOW") return "BUY";
  if (score >= 65) return "MAYBE";
  if (score >= 40 && riskLevel !== "HIGH") return "MAYBE";
  return "SKIP";
}

function calculateOffer(deal: DealInput, marketContext: MarketContext): number {
  const basis = marketContext.medianComparablePrice || marketContext.totalDealPrice || deal.askingPrice;
  return Math.max(1, Math.round(Math.min(deal.askingPrice, basis * 0.85)));
}

function finalRecommendation(verdict: Verdict): string {
  if (verdict === "BUY") return "Buy it if final inspection and payment protection match the listing.";
  if (verdict === "SCAM_RISK") return "Skip unless the seller removes the scam-risk behavior and lets you verify everything safely before payment.";
  if (verdict === "SKIP") return "Skip or negotiate hard; the price/risk mix is not attractive as listed.";
  return "Only buy if the seller answers the verification questions clearly and the item passes inspection.";
}

function flagForPattern(pattern: RegExp): string {
  const text = String(pattern);
  if (text.includes("deposit")) return "Deposit or prepayment language is a serious local-pickup warning sign.";
  if (text.includes("test")) return "Seller may be refusing testing before payment.";
  if (text.includes("stock")) return "Stock photos only reduce trust in the actual item.";
  if (text.includes("mismatch")) return "Photos or model details may not match the listing.";
  if (text.includes("outside")) return "Seller may be pushing payment outside platform protection.";
  return "Urgency or pressure language is a scam-risk signal.";
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}
