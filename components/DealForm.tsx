"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ComparableListings } from "@/components/ComparableListings";
import { RankedDeals } from "@/components/RankedDeals";
import { ReviewResult } from "@/components/ReviewResult";
import type {
  ComparableListing,
  DealInput,
  DealRankingResult,
  DealReview,
  DealSearchInput,
  MarketContext,
  RankedDeal,
  RankingWeights,
  SearchMode,
  SourceSelection,
  SourceStatus,
  StoredReview
} from "@/lib/types";

const historyKey = "deal_reviews";

const defaultSources: Required<SourceSelection> = {
  manual: true,
  googleShopping: true,
  serpApiEbay: true,
  serpApiWalmart: true,
  serpApiAmazon: false,
  serpApiGoogleSearch: false,
  ebay: false,
  serpapi: true,
  retail: false,
  demo: false
};

const initialSearch: DealSearchInput = {
  query: "",
  category: "",
  brand: "",
  model: "",
  mustHaveSpecs: "",
  niceToHaveSpecs: "",
  maxBudget: undefined,
  targetPrice: undefined,
  conditionPreference: "ANY",
  selectedSources: defaultSources,
  location: "",
  userPriorities: "cheapest, safest",
  searchMode: "FAST"
};

const initialDeal: DealInput = {
  title: "",
  brand: "",
  model: "",
  category: "",
  source: "Facebook Marketplace",
  listingUrl: "",
  askingPrice: 0,
  shippingCost: 0,
  taxOrFees: 0,
  condition: "Used",
  sellerRating: undefined,
  sellerFeedbackCount: undefined,
  returnPolicy: "",
  warranty: "",
  deliveryType: "UNKNOWN",
  sellerNotes: "",
  suspiciousDetails: "",
  userBudget: undefined,
  userPriorities: ""
};

type Mode = "find" | "review";
type SearchMeta = {
  query?: string;
  queryConfidence?: string;
  warnings?: string[];
  searchMode?: string;
  estimatedCalls?: number;
  callsUsed?: number;
  quality?: string;
};

type ReviewResponse = {
  review: DealReview;
  marketContext: MarketContext;
  sourceStatuses?: SourceStatus[];
  reviewerStatus?: string;
};

export function DealForm() {
  const [mode, setMode] = useState<Mode>("find");
  const [search, setSearch] = useState<DealSearchInput>(initialSearch);
  const [deal, setDeal] = useState<DealInput>(initialDeal);
  const [candidateListings, setCandidateListings] = useState<ComparableListing[]>([]);
  const [manualComps, setManualComps] = useState<ComparableListing[]>([]);
  const [reviewResult, setReviewResult] = useState<ReviewResponse | null>(null);
  const [rankingResult, setRankingResult] = useState<DealRankingResult | null>(null);
  const [history, setHistory] = useState<StoredReview[]>([]);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [loadingRankings, setLoadingRankings] = useState(false);
  const [loadingReview, setLoadingReview] = useState(false);
  const [error, setError] = useState("");
  const [sourceStatuses, setSourceStatuses] = useState<SourceStatus[]>(initialStatuses);
  const [lastSearchMeta, setLastSearchMeta] = useState<SearchMeta>({});
  const [maxRankings, setMaxRankings] = useState(5);
  const [rankingWeights, setRankingWeights] = useState<RankingWeights>({
    cheapest: true,
    safest: true,
    bestCondition: false,
    warranty: false
  });

  useEffect(() => {
    const raw = localStorage.getItem(historyKey);
    if (raw) setHistory(JSON.parse(raw));
  }, []);

  const canReview = useMemo(() => deal.title.trim().length > 0 && Number(deal.askingPrice) > 0, [deal]);
  const vagueSearch = useMemo(() => isSearchVague(search), [search]);
  const sources = search.selectedSources || defaultSources;

  function updateSearch<K extends keyof DealSearchInput>(key: K, value: DealSearchInput[K]) {
    setSearch((current) => ({ ...current, [key]: value }));
  }

  function updateDeal<K extends keyof DealInput>(key: K, value: DealInput[K]) {
    setDeal((current) => ({ ...current, [key]: value }));
  }

  function updateSource(key: keyof SourceSelection, value: boolean) {
    setSearch((current) => ({
      ...current,
      selectedSources: { ...defaultSources, ...current.selectedSources, [key]: value }
    }));
  }

  async function findDeals(searchMode: SearchMode = search.searchMode || "FAST", searchAnyway = false) {
    if (searchMode !== "MANUAL" && !search.query.trim() && !search.model?.trim()) {
      setError("Enter what you want before searching.");
      return;
    }

    setError("");
    setLoadingSearch(true);

    try {
      const requestSearch = { ...search, searchMode };
      const response = await fetch("/api/sources/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          search: requestSearch,
          manualListings: candidateListings,
          sources,
          searchAnyway
        })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Unable to find deals.");

      setCandidateListings(payload.listings);
      setSourceStatuses(payload.sourceStatuses || []);
      setLastSearchMeta({
        query: payload.query,
        queryConfidence: payload.queryConfidence,
        warnings: payload.warnings || [],
        searchMode: payload.searchMode,
        estimatedCalls: payload.estimatedCalls,
        callsUsed: payload.callsUsed,
        quality: payload.searchQuality?.level
      });

      if (payload.listings?.length) {
        await rankCandidateDeals(payload.listings);
      }
    } catch (event) {
      setError(event instanceof Error ? event.message : "Unable to find deals.");
    } finally {
      setLoadingSearch(false);
    }
  }

  async function rankCandidateDeals(listings = buildRankingCandidates()) {
    setError("");
    setLoadingRankings(true);

    try {
      if (!listings.length) throw new Error("Add candidate listings or run Find Deals before ranking.");
      const response = await fetch("/api/rank", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listings,
          maxResults: maxRankings,
          weights: rankingWeights,
          mustHaveSpecs: search.mustHaveSpecs || "",
          niceToHaveSpecs: search.niceToHaveSpecs || ""
        })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Unable to rank deals.");
      setRankingResult(payload);
    } catch (event) {
      setError(event instanceof Error ? event.message : "Unable to rank deals.");
    } finally {
      setLoadingRankings(false);
    }
  }

  async function reviewDeal() {
    if (!canReview) {
      setError("Specific deal review needs a title and asking price.");
      return;
    }

    setError("");
    setLoadingReview(true);

    try {
      const response = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deal, comparableListings: manualComps.length ? manualComps : candidateListings, sourceStatuses })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Unable to review deal.");

      setReviewResult(payload);
      const saved: StoredReview = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        deal,
        comparableListings: manualComps.length ? manualComps : candidateListings,
        sourceStatuses,
        marketContext: payload.marketContext,
        review: payload.review
      };
      const nextHistory = [saved, ...history].slice(0, 25);
      setHistory(nextHistory);
      localStorage.setItem(historyKey, JSON.stringify(nextHistory));
    } catch (event) {
      setError(event instanceof Error ? event.message : "Unable to review deal.");
    } finally {
      setLoadingReview(false);
    }
  }

  function reviewSelectedDeal(rankedDeal: RankedDeal) {
    const listing = rankedDeal.listing;
    setDeal({
      ...initialDeal,
      title: listing.title,
      brand: search.brand || "",
      model: search.model || "",
      category: search.category || "",
      source: listing.source,
      listingUrl: listing.url || "",
      askingPrice: listing.price || 0,
      shippingCost: listing.shippingCost || 0,
      taxOrFees: 0,
      condition: listing.condition || "Unknown",
      sellerRating: listing.sellerRating,
      sellerNotes: listing.notes || "",
      userBudget: search.maxBudget,
      userPriorities: search.userPriorities || ""
    });
    setManualComps(candidateListings.filter((candidate) => candidate !== listing));
    setMode("review");
    setReviewResult(null);
  }

  function buildRankingCandidates(): ComparableListing[] {
    const candidates = [...candidateListings];
    if (mode === "review" && deal.title.trim() && Number(deal.askingPrice) > 0) {
      candidates.unshift({
        source: deal.source || "Current deal",
        title: deal.title,
        price: Number(deal.askingPrice || 0),
        shippingCost: Number(deal.shippingCost || 0),
        totalPrice: Number(deal.askingPrice || 0) + Number(deal.shippingCost || 0) + Number(deal.taxOrFees || 0),
        condition: deal.condition,
        sellerRating: deal.sellerRating,
        url: deal.listingUrl,
        notes: [deal.returnPolicy, deal.warranty, deal.sellerNotes, deal.suspiciousDetails].filter(Boolean).join(" | ")
      });
    }
    return candidates;
  }

  function clearHistory() {
    localStorage.removeItem(historyKey);
    setHistory([]);
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(420px,0.95fr)]">
      <section className="space-y-5">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <ModeSelector mode={mode} onChange={setMode} />

          {error ? <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div> : null}

          {mode === "find" ? (
            <FindDealForm
              search={search}
              sources={sources}
              sourceStatuses={sourceStatuses}
              lastSearchMeta={lastSearchMeta}
              vagueSearch={vagueSearch}
              loadingSearch={loadingSearch}
              updateSearch={updateSearch}
              updateSource={updateSource}
              onFindDeals={() => findDeals(search.searchMode || "FAST", false)}
              onDeepSearch={() => findDeals("DEEP", true)}
            />
          ) : (
            <SpecificDealForm
              deal={deal}
              manualComps={manualComps}
              loadingReview={loadingReview}
              canReview={canReview}
              updateDeal={updateDeal}
              setManualComps={setManualComps}
              onReview={reviewDeal}
            />
          )}

          <RankingControls
            maxRankings={maxRankings}
            rankingWeights={rankingWeights}
            loadingRankings={loadingRankings}
            disabled={buildRankingCandidates().length === 0}
            setMaxRankings={setMaxRankings}
            setRankingWeights={setRankingWeights}
            onRank={() => rankCandidateDeals()}
          />
        </div>

        {mode === "find" ? (
          <ComparableListings listings={candidateListings} onChange={setCandidateListings} />
        ) : null}
      </section>

      <aside className="space-y-5">
        {rankingResult ? <RankedDeals result={rankingResult} onReviewListing={reviewSelectedDeal} /> : null}

        {reviewResult ? (
          <div className="space-y-3">
            {reviewResult.reviewerStatus ? (
              <div className="rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700 shadow-sm">
                Reviewer: <span className="font-semibold">{reviewResult.reviewerStatus}</span>
              </div>
            ) : null}
            <ReviewResult review={reviewResult.review} marketContext={reviewResult.marketContext} />
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-muted">
            Find deals to rank, or review a selected/specific deal.
          </div>
        )}

        <HistoryPanel history={history} clearHistory={clearHistory} restore={(item) => {
          setDeal(item.deal);
          setManualComps(item.comparableListings);
          setSourceStatuses(item.sourceStatuses || initialStatuses);
          setReviewResult({ review: item.review, marketContext: item.marketContext, sourceStatuses: item.sourceStatuses });
          setMode("review");
        }} />
      </aside>
    </div>
  );
}

function ModeSelector({ mode, onChange }: { mode: Mode; onChange: (mode: Mode) => void }) {
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">Deal Reviewer AI</h1>
          <p className="mt-1 text-sm text-muted">Search for options first, or review a specific listing you already found.</p>
        </div>
        <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-slate-300 bg-slate-50 text-sm font-bold">
          <button type="button" onClick={() => onChange("find")} className={mode === "find" ? activeModeClass : inactiveModeClass}>Find Me a Deal</button>
          <button type="button" onClick={() => onChange("review")} className={mode === "review" ? activeModeClass : inactiveModeClass}>Review a Specific Deal</button>
        </div>
      </div>
    </div>
  );
}

function FindDealForm({
  search,
  sources,
  sourceStatuses,
  lastSearchMeta,
  vagueSearch,
  loadingSearch,
  updateSearch,
  updateSource,
  onFindDeals,
  onDeepSearch
}: {
  search: DealSearchInput;
  sources: SourceSelection;
  sourceStatuses: SourceStatus[];
  lastSearchMeta: SearchMeta;
  vagueSearch: boolean;
  loadingSearch: boolean;
  updateSearch: <K extends keyof DealSearchInput>(key: K, value: DealSearchInput[K]) => void;
  updateSource: (key: keyof SourceSelection, value: boolean) => void;
  onFindDeals: () => void;
  onDeepSearch: () => void;
}) {
  const searchMode = search.searchMode || "FAST";

  return (
    <>
      <Field label="Search Mode">
        <select value={searchMode} onChange={(event) => updateSearch("searchMode", event.target.value as SearchMode)} className={inputClass}>
          <option value="FAST">Fast Search, recommended</option>
          <option value="DEEP">Deep Search, uses more searches</option>
          <option value="MANUAL">Manual Only</option>
        </select>
      </Field>
      <div className="mt-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
        {searchMode === "FAST" ? "Fast Search starts with Google Shopping and only expands if results are weak. Usually 1 SerpAPI call." : null}
        {searchMode === "DEEP" ? "Deep Search uses more SerpAPI searches, usually 3-5 calls depending on selected sources." : null}
        {searchMode === "MANUAL" ? "Manual Only does not call SerpAPI and ranks user-entered comps." : null}
      </div>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <Field label="Search request / what you want *">
          <input value={search.query} onChange={(event) => updateSearch("query", event.target.value)} className={inputClass} placeholder="I want a 65 inch TV" />
        </Field>
        <Field label="Category">
          <input value={search.category || ""} onChange={(event) => updateSearch("category", event.target.value)} className={inputClass} placeholder="TV, headphones, laptop..." />
        </Field>
        <Field label="Brand preference">
          <input value={search.brand || ""} onChange={(event) => updateSearch("brand", event.target.value)} className={inputClass} placeholder="Sony, Samsung, Apple..." />
        </Field>
        <Field label="Model number">
          <input value={search.model || ""} onChange={(event) => updateSearch("model", event.target.value)} className={inputClass} placeholder="QN65Q80C, WH-1000XM5..." />
        </Field>
        <Field label="Must-have specs">
          <input value={search.mustHaveSpecs || ""} onChange={(event) => updateSearch("mustHaveSpecs", event.target.value)} className={inputClass} placeholder="65 inch, OLED, 120Hz, unlocked..." />
        </Field>
        <Field label="Nice-to-have specs">
          <input value={search.niceToHaveSpecs || ""} onChange={(event) => updateSearch("niceToHaveSpecs", event.target.value)} className={inputClass} />
        </Field>
        <NumberField label="Max budget" value={search.maxBudget || 0} onChange={(value) => updateSearch("maxBudget", value || undefined)} />
        <NumberField label="Target price" value={search.targetPrice || 0} onChange={(value) => updateSearch("targetPrice", value || undefined)} />
        <Field label="Condition preference">
          <select value={search.conditionPreference || "ANY"} onChange={(event) => updateSearch("conditionPreference", event.target.value as DealSearchInput["conditionPreference"])} className={inputClass}>
            <option value="ANY">Any</option>
            <option value="NEW">New</option>
            <option value="OPEN_BOX">Open box</option>
            <option value="USED">Used</option>
            <option value="REFURBISHED">Refurbished</option>
          </select>
        </Field>
        <Field label="Location / distance">
          <input value={search.location || ""} onChange={(event) => updateSearch("location", event.target.value)} className={inputClass} placeholder="Future local marketplace support" />
        </Field>
      </div>

      <Field label="User priorities">
        <input value={search.userPriorities || ""} onChange={(event) => updateSearch("userPriorities", event.target.value)} className={inputClass} placeholder="cheapest, safest, best quality, gaming, warranty, resale value..." />
      </Field>

      <SourcePanel sources={sources} statuses={sourceStatuses} updateSource={updateSource} lastSearchMeta={lastSearchMeta} />

      {vagueSearch ? <FollowUpBox /> : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={onFindDeals} disabled={loadingSearch || (searchMode !== "MANUAL" && !search.query.trim())} className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60">
          {loadingSearch ? "Searching..." : "Search Deals"}
        </button>
        <button type="button" onClick={onDeepSearch} disabled={loadingSearch || !search.query.trim()} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60">
          Deep Search
        </button>
      </div>
    </>
  );
}

function SpecificDealForm({
  deal,
  manualComps,
  loadingReview,
  canReview,
  updateDeal,
  setManualComps,
  onReview
}: {
  deal: DealInput;
  manualComps: ComparableListing[];
  loadingReview: boolean;
  canReview: boolean;
  updateDeal: <K extends keyof DealInput>(key: K, value: DealInput[K]) => void;
  setManualComps: (listings: ComparableListing[]) => void;
  onReview: () => void;
}) {
  return (
    <>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <Field label="Product title *">
          <input value={deal.title} onChange={(event) => updateDeal("title", event.target.value)} className={inputClass} />
        </Field>
        <Field label="Source / marketplace">
          <select value={deal.source} onChange={(event) => updateDeal("source", event.target.value)} className={inputClass}>
            {["Facebook Marketplace", "eBay", "Amazon", "Walmart", "Best Buy", "Craigslist", "Other"].map((source) => <option key={source}>{source}</option>)}
          </select>
        </Field>
        <Field label="Brand">
          <input value={deal.brand || ""} onChange={(event) => updateDeal("brand", event.target.value)} className={inputClass} />
        </Field>
        <Field label="Model number">
          <input value={deal.model || ""} onChange={(event) => updateDeal("model", event.target.value)} className={inputClass} />
        </Field>
        <NumberField label="Asking price *" value={deal.askingPrice} onChange={(value) => updateDeal("askingPrice", value)} />
        <NumberField label="User budget" value={deal.userBudget || 0} onChange={(value) => updateDeal("userBudget", value || undefined)} />
        <Field label="Condition">
          <select value={deal.condition} onChange={(event) => updateDeal("condition", event.target.value)} className={inputClass}>
            {["New sealed", "Open box", "Used", "Refurbished", "Damaged / for parts", "Unknown"].map((condition) => <option key={condition}>{condition}</option>)}
          </select>
        </Field>
        <Field label="Shipping / pickup">
          <select value={deal.deliveryType} onChange={(event) => updateDeal("deliveryType", event.target.value as DealInput["deliveryType"])} className={inputClass}>
            <option value="UNKNOWN">Unknown</option>
            <option value="LOCAL_PICKUP">Local pickup</option>
            <option value="SHIPPED">Shipped</option>
          </select>
        </Field>
        <Field label="Listing URL">
          <input value={deal.listingUrl || ""} onChange={(event) => updateDeal("listingUrl", event.target.value)} className={inputClass} placeholder="https://..." />
        </Field>
        <NumberField label="Shipping cost" value={deal.shippingCost || 0} onChange={(value) => updateDeal("shippingCost", value)} />
        <NumberField label="Tax/fees" value={deal.taxOrFees || 0} onChange={(value) => updateDeal("taxOrFees", value)} />
        <NumberField label="Seller rating %" value={deal.sellerRating || 0} onChange={(value) => updateDeal("sellerRating", value || undefined)} />
        <Field label="Return policy">
          <input value={deal.returnPolicy || ""} onChange={(event) => updateDeal("returnPolicy", event.target.value)} className={inputClass} />
        </Field>
        <Field label="Warranty">
          <input value={deal.warranty || ""} onChange={(event) => updateDeal("warranty", event.target.value)} className={inputClass} />
        </Field>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Field label="Seller info">
          <textarea value={deal.sellerNotes || ""} onChange={(event) => updateDeal("sellerNotes", event.target.value)} className={textareaClass} />
        </Field>
        <Field label="Notes / suspicious details">
          <textarea value={deal.suspiciousDetails || ""} onChange={(event) => updateDeal("suspiciousDetails", event.target.value)} className={textareaClass} />
        </Field>
      </div>
      <Field label="User priorities">
        <input value={deal.userPriorities || ""} onChange={(event) => updateDeal("userPriorities", event.target.value)} className={inputClass} />
      </Field>
      <div className="mt-4">
        <ComparableListings listings={manualComps} onChange={setManualComps} />
      </div>
      <div className="mt-4">
        <button type="button" onClick={onReview} disabled={loadingReview || !canReview} className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60">
          {loadingReview ? "Reviewing..." : "Review Deal"}
        </button>
      </div>
    </>
  );
}

function SourcePanel({ sources, statuses, updateSource, lastSearchMeta }: {
  sources: SourceSelection;
  statuses: SourceStatus[];
  updateSource: (key: keyof SourceSelection, value: boolean) => void;
  lastSearchMeta: SearchMeta;
}) {
  return (
    <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <h2 className="font-semibold text-ink">Sources to search</h2>
      <div className="mt-3 grid gap-2 text-sm md:grid-cols-3">
        <SourceToggle label="Manual" checked={Boolean(sources.manual)} onChange={(checked) => updateSource("manual", checked)} />
        <SourceToggle label="Google Shopping" checked={sources.googleShopping !== false} onChange={(checked) => updateSource("googleShopping", checked)} />
        <SourceToggle label="eBay via SerpAPI" checked={sources.serpApiEbay !== false} onChange={(checked) => updateSource("serpApiEbay", checked)} />
        <SourceToggle label="Walmart via SerpAPI" checked={sources.serpApiWalmart !== false} onChange={(checked) => updateSource("serpApiWalmart", checked)} />
        <SourceToggle label="Amazon via SerpAPI" checked={Boolean(sources.serpApiAmazon)} onChange={(checked) => updateSource("serpApiAmazon", checked)} />
        <SourceToggle label="Google Search via SerpAPI" checked={Boolean(sources.serpApiGoogleSearch)} onChange={(checked) => updateSource("serpApiGoogleSearch", checked)} />
      </div>
      <SourceStatuses statuses={statuses} />
      {lastSearchMeta.query ? (
        <div className="mt-3 rounded-md border border-slate-200 bg-white p-3 text-sm text-slate-700">
          Query: <span className="font-semibold">{lastSearchMeta.query}</span>
          <span className="ml-2 rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold">Confidence: {lastSearchMeta.queryConfidence}</span>
          {lastSearchMeta.searchMode ? <span className="ml-2 rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold">Mode: {lastSearchMeta.searchMode}</span> : null}
          {lastSearchMeta.quality ? <span className="ml-2 rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold">Quality: {lastSearchMeta.quality}</span> : null}
          {lastSearchMeta.callsUsed !== undefined ? (
            <div className="mt-2 text-xs text-muted">
              SerpAPI calls used: <span className="font-semibold">{lastSearchMeta.callsUsed}</span>
              {lastSearchMeta.estimatedCalls !== undefined ? ` / estimated max ${lastSearchMeta.estimatedCalls}` : ""}
            </div>
          ) : null}
          {lastSearchMeta.warnings?.length ? (
            <ul className="mt-2 list-disc pl-5 text-amber-800">
              {lastSearchMeta.warnings.map((warning) => <li key={warning}>{warning}</li>)}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function RankingControls({ maxRankings, rankingWeights, loadingRankings, disabled, setMaxRankings, setRankingWeights, onRank }: {
  maxRankings: number;
  rankingWeights: RankingWeights;
  loadingRankings: boolean;
  disabled: boolean;
  setMaxRankings: (value: number) => void;
  setRankingWeights: React.Dispatch<React.SetStateAction<RankingWeights>>;
  onRank: () => void;
}) {
  return (
    <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-ink">Ranking mode</h2>
          <p className="mt-1 text-sm text-muted">Rank found/manual listings from best to worst.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            Show
            <select value={maxRankings} onChange={(event) => setMaxRankings(Number(event.target.value))} className="rounded-md border border-slate-300 bg-white px-2 py-1">
              {Array.from({ length: 10 }, (_, index) => index + 1).map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <button type="button" onClick={onRank} disabled={loadingRankings || disabled} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60">
            {loadingRankings ? "Ranking..." : "Rank Deals"}
          </button>
        </div>
      </div>
      <div className="mt-3 grid gap-2 text-sm md:grid-cols-4">
        <SourceToggle label="Prefer cheapest" checked={Boolean(rankingWeights.cheapest)} onChange={(checked) => setRankingWeights((current) => ({ ...current, cheapest: checked }))} />
        <SourceToggle label="Prefer safest" checked={Boolean(rankingWeights.safest)} onChange={(checked) => setRankingWeights((current) => ({ ...current, safest: checked }))} />
        <SourceToggle label="Prefer condition" checked={Boolean(rankingWeights.bestCondition)} onChange={(checked) => setRankingWeights((current) => ({ ...current, bestCondition: checked }))} />
        <SourceToggle label="Prefer warranty" checked={Boolean(rankingWeights.warranty)} onChange={(checked) => setRankingWeights((current) => ({ ...current, warranty: checked }))} />
      </div>
    </div>
  );
}

function HistoryPanel({ history, clearHistory, restore }: { history: StoredReview[]; clearHistory: () => void; restore: (item: StoredReview) => void }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-ink">History</h2>
        <button type="button" onClick={clearHistory} className="rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50">Clear</button>
      </div>
      <div className="mt-4 space-y-3">
        {history.length === 0 ? (
          <p className="text-sm text-muted">No saved reviews yet.</p>
        ) : history.map((item) => (
          <button type="button" key={item.id} onClick={() => restore(item)} className="block w-full rounded-md border border-slate-200 p-3 text-left hover:bg-slate-50">
            <div className="flex items-center justify-between gap-3">
              <span className="font-semibold text-ink">{item.deal.title}</span>
              <span className="text-sm font-bold">{item.review.score}</span>
            </div>
            <div className="mt-1 text-xs text-muted">{item.review.verdict.replace("_", " ")} - {new Date(item.createdAt).toLocaleString()}</div>
          </button>
        ))}
      </div>
    </section>
  );
}

function FollowUpBox() {
  return (
    <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <div className="font-semibold">This search is vague. Better results need a little more detail.</div>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>What size/spec do you need?</li>
        <li>Any preferred brand or model?</li>
        <li>New, open-box, used, or refurbished?</li>
        <li>What is your max budget?</li>
        <li>What matters most: cheapest, safest, warranty, or best quality?</li>
      </ul>
    </div>
  );
}

const initialStatuses: SourceStatus[] = [
  { source: "Manual", enabled: true, searched: false, resultsFound: 0, usableResults: 0, message: "Manual comps available" },
  { source: "Google Shopping", enabled: false, searched: false, resultsFound: 0, usableResults: 0, message: "SerpAPI status appears after Search Deals." },
  { source: "eBay via SerpAPI", enabled: false, searched: false, resultsFound: 0, usableResults: 0, message: "Fast Search uses this only if Google Shopping is weak." },
  { source: "Walmart via SerpAPI", enabled: false, searched: false, resultsFound: 0, usableResults: 0, message: "Fast Search uses this only if Google Shopping is weak." },
  { source: "Amazon via SerpAPI", enabled: false, searched: false, resultsFound: 0, usableResults: 0, message: "Optional for Deep Search." },
  { source: "Google Search via SerpAPI", enabled: false, searched: false, resultsFound: 0, usableResults: 0, message: "Optional context source for Deep Search." }
];

const inputClass = "w-full rounded-md border border-slate-300 px-3 py-2 outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100";
const textareaClass = `${inputClass} min-h-28 resize-y`;
const activeModeClass = "bg-teal-700 px-4 py-2 text-white";
const inactiveModeClass = "px-4 py-2 text-slate-700 hover:bg-white";

function SourceToggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-700">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

function SourceStatuses({ statuses }: { statuses: SourceStatus[] }) {
  return (
    <div className="mt-3 grid gap-2">
      {statuses.map((status) => (
        <div key={`${status.source}-${status.message}`} className="flex items-start justify-between gap-3 rounded-md border border-slate-200 bg-white p-3 text-sm">
          <span className="font-semibold capitalize text-ink">{status.source}</span>
          <span className={status.enabled ? "text-emerald-700" : "text-slate-600"}>
            {status.searched ? "searched" : "not searched"} / {status.enabled ? "active" : "not active"} - {status.message}
            {status.searched ? ` (${status.resultsFound} found, ${status.usableResults} usable)` : ""}
            {status.usage ? ` (${status.usage.remaining}/${status.usage.limit} remaining)` : ""}
          </span>
        </div>
      ))}
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1 text-sm font-semibold text-slate-700">
      <span>{label}</span>
      {children}
    </label>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <Field label={label}>
      <input value={value || ""} onChange={(event) => onChange(Number(event.target.value))} type="number" min="0" step="0.01" className={inputClass} />
    </Field>
  );
}

function isSearchVague(search: DealSearchInput): boolean {
  const text = [search.query, search.brand, search.model, search.category, search.mustHaveSpecs].filter(Boolean).join(" ");
  if (search.model?.trim()) return false;
  if (/\d+\s?(inch|in|gb|tb|hz|k)\b/i.test(text)) return false;
  return search.query.trim().split(/\s+/).length < 4;
}
