import type { DealReview, MarketContext } from "@/lib/types";

type Props = {
  review: DealReview;
  marketContext: MarketContext;
};

const verdictClass = {
  BUY: "bg-emerald-100 text-emerald-800 border-emerald-200",
  MAYBE: "bg-yellow-100 text-yellow-900 border-yellow-200",
  SKIP: "bg-red-100 text-red-800 border-red-200",
  SCAM_RISK: "bg-red-950 text-white border-red-950"
};

export function ReviewResult({ review, marketContext }: Props) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-muted">Deal Review</p>
          <h2 className="mt-1 text-2xl font-bold text-ink">My call: {review.verdict.replace("_", " ")}</h2>
        </div>
        <span className={`rounded-full border px-4 py-2 text-sm font-bold ${verdictClass[review.verdict]}`}>
          {review.verdict.replace("_", " ")}
        </span>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-4">
        <Metric label="Score" value={`${review.score}/100`} />
        <Metric label="Risk level" value={review.riskLevel} />
        <Metric label="Confidence" value={review.confidence} />
        <Metric label="Median comp" value={marketContext.medianComparablePrice ? money(marketContext.medianComparablePrice) : "Need comps"} />
      </div>

      <Section title="Quick take" text={review.quickTake} />
      <Section title="Price judgment" text={review.priceJudgment} />

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <ListSection title="Good signs" items={review.goodSigns} />
        <ListSection title="Red flags" items={review.redFlags} />
        <ListSection title="Questions to ask the seller" items={review.questionsToAskSeller} />
        <ListSection title="What to check before buying" items={review.whatToCheckBeforeBuying} />
      </div>

      <Section title="Negotiation advice" text={review.negotiationAdvice} />
      <Section title="Final recommendation" text={review.finalRecommendation} />

      <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
        <h3 className="font-semibold text-ink">Price comparison</h3>
        <div className="mt-3 grid gap-3 text-sm md:grid-cols-5">
          <Metric label="Total price" value={money(marketContext.totalDealPrice)} compact />
          <Metric label="Lowest comp" value={marketContext.lowestComparablePrice ? money(marketContext.lowestComparablePrice) : "N/A"} compact />
          <Metric label="Highest comp" value={marketContext.highestComparablePrice ? money(marketContext.highestComparablePrice) : "N/A"} compact />
          <Metric label="Sample size" value={String(marketContext.sampleSize)} compact />
          <Metric label="Vs median" value={marketContext.percentVsMedian === undefined ? "N/A" : `${marketContext.percentVsMedian}%`} compact />
        </div>
      </div>
    </section>
  );
}

function Metric({ label, value, compact = false }: { label: string; value: string; compact?: boolean }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</div>
      <div className={compact ? "mt-1 font-bold text-ink" : "mt-1 text-xl font-bold text-ink"}>{value}</div>
    </div>
  );
}

function Section({ title, text }: { title: string; text: string }) {
  return (
    <section className="mt-5 border-t border-slate-200 pt-5">
      <h3 className="font-semibold text-ink">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-slate-700">{text}</p>
    </section>
  );
}

function ListSection({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="rounded-lg border border-slate-200 p-4">
      <h3 className="font-semibold text-ink">{title}</h3>
      <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-6 text-slate-700">
        {(items.length ? items : ["Not enough information provided."]).map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

function money(value: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}
