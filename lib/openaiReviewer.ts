import type { ComparableListing, DealInput, DealReview, MarketContext, SourceStatus } from "@/lib/types";
import { reviewDealWithRules } from "@/lib/ruleBasedReviewer";

const systemPrompt = "You are an expert deal reviewer and marketplace buying advisor. Your job is to decide whether a deal is worth buying, questionable, overpriced, or a scam risk. Be practical, skeptical, and direct. Judge price, condition, seller trust, return policy, warranty, shipping, scam risk, and alternatives. Do not assume live internet access or invent facts. Use only the provided listing details and comparable listings. If information is missing, reduce confidence and list what is missing. Return only valid JSON matching the requested schema.";

export async function reviewDealWithOpenAI(
  deal: DealInput,
  comparableListings: ComparableListing[],
  marketContext: MarketContext,
  sourceStatuses: SourceStatus[] = []
): Promise<DealReview> {
  if (!process.env.OPENAI_API_KEY) {
    return reviewDealWithRules(deal, comparableListings, marketContext);
  }

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      input: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: JSON.stringify({
            schema: {
              verdict: "BUY | MAYBE | SKIP | SCAM_RISK",
              score: "number 0-100",
              riskLevel: "LOW | MEDIUM | HIGH",
              quickTake: "string",
              priceJudgment: "string",
              goodSigns: ["string"],
              redFlags: ["string"],
              questionsToAskSeller: ["string"],
              whatToCheckBeforeBuying: ["string"],
              negotiationAdvice: "string",
              finalRecommendation: "string",
              confidence: "LOW | MEDIUM | HIGH"
            },
            deal,
            comparableListings,
            marketContext,
            sourceContext: {
              sourcesUsed: sourceStatuses.filter((status) => status.searched).map((status) => ({
                source: status.source,
                resultsFound: status.resultsFound,
                usableResults: status.usableResults,
                message: status.message
              })),
              instructions: [
                "SerpAPI results are search-result context, not guaranteed final retailer prices.",
                "Recommend verifying final price, shipping, tax, availability, return policy, and exact model before buying.",
                "Do not invent current prices, seller policies, or availability."
              ]
            }
          })
        }
      ],
      text: { format: { type: "json_object" } }
    })
  });

  if (!response.ok) {
    throw new Error(`OpenAI review failed with ${response.status}: ${await response.text()}`);
  }

  const data = await response.json();
  const outputText = data.output_text || data.output?.flatMap((item: { content?: { text?: string }[] }) => item.content || []).map((item: { text?: string }) => item.text || "").join("");
  return sanitizeReview(JSON.parse(outputText));
}

function sanitizeReview(value: DealReview): DealReview {
  return {
    verdict: value.verdict,
    score: Math.max(0, Math.min(100, Number(value.score || 0))),
    riskLevel: value.riskLevel,
    quickTake: value.quickTake || "Not enough information provided.",
    priceJudgment: value.priceJudgment || "Not enough information provided.",
    goodSigns: arrayOfStrings(value.goodSigns),
    redFlags: arrayOfStrings(value.redFlags),
    questionsToAskSeller: arrayOfStrings(value.questionsToAskSeller),
    whatToCheckBeforeBuying: arrayOfStrings(value.whatToCheckBeforeBuying),
    negotiationAdvice: value.negotiationAdvice || "Negotiate only after verifying the item and seller details.",
    finalRecommendation: value.finalRecommendation || "Only proceed if the missing information checks out.",
    confidence: value.confidence
  };
}

function arrayOfStrings(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String).filter(Boolean) : [];
}
