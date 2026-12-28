import type { DealRankingResult, RankedDeal } from "@/lib/types";

type Props = {
  result: DealRankingResult;
  onReviewListing?: (deal: RankedDeal) => void;
};

export function RankedDeals({ result, onReviewListing }: Props) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-muted">Deal Rankings</p>
          <h2 className="mt-1 text-2xl font-bold text-ink">Top {result.rankedDeals.length} candidates</h2>
        </div>
        <span className="rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-bold text-slate-700">
          {result.sampleSize} candidates
        </span>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-3">
        <SummaryCard title="Best overall" deal={result.bestOverall} />
        <SummaryCard title="Cheapest" deal={result.cheapest} />
        <SummaryCard title="Safest" deal={result.safest} />
      </div>

      {result.notes.length ? (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <ul className="list-disc space-y-1 pl-5">
            {result.notes.map((note) => <li key={note}>{note}</li>)}
          </ul>
        </div>
      ) : null}

      <div className="mt-5 overflow-hidden rounded-lg border border-slate-200">
        <div className="grid grid-cols-[56px_1fr_92px_90px] gap-3 bg-slate-50 px-3 py-2 text-xs font-bold uppercase tracking-wide text-muted md:grid-cols-[56px_1.5fr_100px_90px_90px_1fr]">
          <div>Rank</div>
          <div>Listing</div>
          <div>Price</div>
          <div>Score</div>
          <div className="hidden md:block">Risk</div>
          <div className="hidden md:block">Call</div>
        </div>
        {result.rankedDeals.map((deal) => (
          <article key={`${deal.rank}-${deal.listing.source}-${deal.listing.title}`} className="grid grid-cols-[56px_1fr_92px_90px] gap-3 border-t border-slate-200 px-3 py-3 text-sm md:grid-cols-[56px_1.5fr_100px_90px_90px_1fr]">
            <div className="font-bold text-ink">#{deal.rank}</div>
            <div>
              <div className="font-semibold text-ink">{deal.listing.title}</div>
              <div className="mt-1 text-xs text-muted">{deal.listing.source}{deal.listing.condition ? ` - ${deal.listing.condition}` : ""}</div>
              {deal.listing.url ? (
                <a
                  href={deal.listing.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex rounded-md border border-slate-300 px-2 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-50"
                >
                  Open listing
                </a>
              ) : (
                <div className="mt-2 text-xs text-muted">No URL provided</div>
              )}
              {deal.badges.length ? (
                <div className="mt-2 flex flex-wrap gap-1">
                  {deal.badges.map((badge) => <span key={badge} className="rounded-full bg-teal-50 px-2 py-1 text-xs font-semibold text-teal-800">{badge}</span>)}
                </div>
              ) : null}
            </div>
            <div className="font-semibold">{money(deal.listing.totalPrice)}</div>
            <div>
              <span className={`rounded-full px-2 py-1 text-xs font-bold ${scoreClass(deal.score)}`}>{deal.score}/100</span>
              <div className="mt-1 text-xs text-muted">{deal.priceVsMedian === undefined ? "vs med N/A" : `${deal.priceVsMedian}% vs med`}</div>
            </div>
            <div className="hidden md:block">
              <span className={`rounded-full px-2 py-1 text-xs font-bold ${riskClass(deal.riskLevel)}`}>{deal.riskLevel}</span>
            </div>
            <div className="hidden text-sm text-slate-700 md:block">{deal.recommendation}</div>
            <div className="col-span-4 rounded-md bg-slate-50 p-3 md:col-span-6">
              {onReviewListing ? (
                <button
                  type="button"
                  onClick={() => onReviewListing(deal)}
                  className="mb-3 rounded-md bg-teal-700 px-3 py-2 text-xs font-bold text-white hover:bg-teal-800"
                >
                  Review Selected Deal
                </button>
              ) : null}
              <div className="grid gap-3 md:grid-cols-2">
                <List title="Why it ranks here" items={deal.reasons} />
                <List title="Watch-outs" items={deal.warnings} />
              </div>
            </div>
          </article>
        ))}
      </div>

      {result.avoid.length ? (
        <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4">
          <h3 className="font-semibold text-red-900">Avoid or inspect hard</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-red-900">
            {result.avoid.map((deal) => <li key={`${deal.rank}-${deal.listing.title}`}>#{deal.rank} {deal.listing.title} - {deal.recommendation}</li>)}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function SummaryCard({ title, deal }: { title: string; deal?: RankedDeal }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
      <h3 className="text-sm font-bold uppercase tracking-wide text-muted">{title}</h3>
      {deal ? (
        <>
          <div className="mt-2 font-semibold text-ink">{deal.listing.title}</div>
          <div className="mt-1 text-sm text-slate-700">{money(deal.listing.totalPrice)} - {deal.score}/100 - {deal.riskLevel}</div>
          {deal.listing.url ? (
            <a href={deal.listing.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex text-sm font-semibold text-teal-800 hover:text-teal-950">
              Open listing
            </a>
          ) : null}
        </>
      ) : (
        <div className="mt-2 text-sm text-muted">No candidate yet</div>
      )}
    </div>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <div className="text-xs font-bold uppercase tracking-wide text-muted">{title}</div>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-xs leading-5 text-slate-700">
        {items.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </div>
  );
}

function scoreClass(score: number): string {
  if (score >= 80) return "bg-emerald-100 text-emerald-800";
  if (score >= 60) return "bg-yellow-100 text-yellow-900";
  return "bg-red-100 text-red-800";
}

function riskClass(risk: string): string {
  if (risk === "LOW") return "bg-emerald-100 text-emerald-800";
  if (risk === "MEDIUM") return "bg-yellow-100 text-yellow-900";
  return "bg-red-100 text-red-800";
}

function money(value: number | null) {
  return value ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value) : "Price N/A";
}
