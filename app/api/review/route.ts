import { NextResponse } from "next/server";
import { calculateMarketContext } from "@/lib/dealMath";
import { reviewDealWithOpenAI } from "@/lib/openaiReviewer";
import { reviewDealWithRules } from "@/lib/ruleBasedReviewer";
import { normalizeManualListings } from "@/lib/sources/manualSource";
import type { ComparableListing, DealInput, DealReview, SourceStatus } from "@/lib/types";

type ReviewRequest = {
  deal?: DealInput;
  comparableListings?: ComparableListing[];
  sourceStatuses?: SourceStatus[];
};

export async function POST(request: Request) {
  try {
    const body = await request.json() as ReviewRequest;
    const deal = normalizeDeal(body.deal);
    const comparableListings = normalizeComparables(body.comparableListings || []);

    if (!deal.title.trim()) {
      return NextResponse.json({ error: "Product title is required." }, { status: 400 });
    }

    if (!Number.isFinite(deal.askingPrice) || deal.askingPrice <= 0) {
      return NextResponse.json({ error: "Asking price must be greater than zero." }, { status: 400 });
    }

    const marketContext = calculateMarketContext(deal, comparableListings);
    let reviewerStatus = process.env.OPENAI_API_KEY
      ? "OpenAI reviewer enabled"
      : "OpenAI key missing; using rule-based reviewer";
    let review: DealReview;

    if (process.env.OPENAI_API_KEY) {
      try {
        review = await reviewDealWithOpenAI(deal, comparableListings, marketContext, body.sourceStatuses || []);
      } catch (error) {
        reviewerStatus = `OpenAI reviewer failed; using rule-based fallback. ${error instanceof Error ? sanitizeOpenAIError(error.message) : ""}`.trim();
        review = reviewDealWithRules(deal, comparableListings, marketContext);
      }
    } else {
      review = reviewDealWithRules(deal, comparableListings, marketContext);
    }

    return NextResponse.json({ review, marketContext, sourceStatuses: body.sourceStatuses || [], reviewerStatus });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to review deal." },
      { status: 500 }
    );
  }
}

function normalizeDeal(value?: DealInput): DealInput {
  const deal = value || ({} as DealInput);
  return {
    ...deal,
    title: String(deal.title || ""),
    source: String(deal.source || "Other"),
    askingPrice: number(deal.askingPrice),
    shippingCost: number(deal.shippingCost),
    taxOrFees: number(deal.taxOrFees),
    condition: String(deal.condition || "Unknown"),
    sellerRating: optionalNumber(deal.sellerRating),
    sellerFeedbackCount: optionalNumber(deal.sellerFeedbackCount),
    userBudget: optionalNumber(deal.userBudget),
    deliveryType: deal.deliveryType || "UNKNOWN"
  };
}

function normalizeComparables(values: ComparableListing[]): ComparableListing[] {
  return normalizeManualListings(values).map((listing) => ({
    ...listing,
    sellerRating: optionalNumber(listing.sellerRating)
  }));
}

function number(value: unknown): number {
  const parsed = Number(value || 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function optionalNumber(value: unknown): number | undefined {
  if (value === "" || value === null || value === undefined) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function sanitizeOpenAIError(message: string): string {
  return message
    .replace(/Incorrect API key provided:[\s\S]*?(?=\. You can find|$)/, "Incorrect API key provided")
    .replace(/sk-[A-Za-z0-9_-]+/g, "[redacted]");
}
