import Link from "next/link";

export default function HomePage() {
  return (
    <main className="min-h-screen px-4 py-8 md:px-8">
      <section className="mx-auto grid max-w-6xl gap-8 rounded-lg border border-slate-200 bg-white p-6 shadow-sm md:grid-cols-[1fr_360px] md:p-8">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-teal-700">Deal Reviewer AI</p>
          <h1 className="mt-3 text-4xl font-bold tracking-normal text-ink md:text-5xl">
            Judge marketplace deals before you pay.
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-8 text-slate-700">
            Enter a target product, add candidate listings, rank the best places to buy, and review any deal for buy/maybe/skip/scam risk.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/review" className="rounded-md bg-teal-700 px-5 py-3 font-semibold text-white hover:bg-teal-800">
              Review a Deal
            </Link>
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-5">
          <h2 className="font-semibold text-ink">MVP behavior</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-slate-700">
            <li>Works locally without paid services.</li>
            <li>Ranks candidate listings from 1-10 by price, safety, condition, and warranty signals.</li>
            <li>Uses local rule-based review when OpenAI is not configured.</li>
            <li>Enables eBay comps only when credentials are present.</li>
            <li>Saves completed reviews in browser localStorage.</li>
          </ul>
        </div>
      </section>
    </main>
  );
}
