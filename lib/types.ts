export type DeliveryType = "LOCAL_PICKUP" | "SHIPPED" | "UNKNOWN";
export type Verdict = "BUY" | "MAYBE" | "SKIP" | "SCAM_RISK";
export type RiskLevel = "LOW" | "MEDIUM" | "HIGH";
export type Confidence = "LOW" | "MEDIUM" | "HIGH";
export type SearchMode = "FAST" | "DEEP" | "MANUAL";

export type DealInput = {
  id?: string;
  title: string;
  brand?: string;
  model?: string;
  category?: string;
  source: string;
  listingUrl?: string;
  askingPrice: number;
  shippingCost?: number;
  taxOrFees?: number;
  condition: string;
  sellerRating?: number;
  sellerFeedbackCount?: number;
  returnPolicy?: string;
  warranty?: string;
  deliveryType: DeliveryType;
  sellerNotes?: string;
  suspiciousDetails?: string;
  userBudget?: number;
  userPriorities?: string;
};

export type SourceSelection = {
  manual?: boolean;
  googleShopping?: boolean;
  serpApiEbay?: boolean;
  serpApiWalmart?: boolean;
  serpApiAmazon?: boolean;
  serpApiGoogleSearch?: boolean;
  ebay?: boolean;
  serpapi?: boolean;
  retail?: boolean;
  demo?: boolean;
};

export type DealSearchInput = {
  query: string;
  category?: string;
  brand?: string;
  model?: string;
  mustHaveSpecs?: string;
  niceToHaveSpecs?: string;
  maxBudget?: number;
  targetPrice?: number;
  conditionPreference?: "NEW" | "OPEN_BOX" | "USED" | "REFURBISHED" | "ANY";
  selectedSources?: SourceSelection;
  location?: string;
  userPriorities?: string;
  searchMode?: SearchMode;
};

export type SpecificDealInput = {
  title: string;
  brand?: string;
  model?: string;
  askingPrice: number;
  condition: string;
  source: string;
  listingUrl?: string;
  shippingCost?: number;
  taxOrFees?: number;
  sellerInfo?: string;
  returnPolicy?: string;
  warranty?: string;
  suspiciousDetails?: string;
  userBudget?: number;
  userPriorities?: string;
};

export type ComparableListing = {
  source: string;
  sourceEngine?: string;
  title: string;
  price: number | null;
  shippingCost?: number | null;
  totalPrice: number | null;
  condition?: string;
  sellerName?: string;
  sellerRating?: number;
  rating?: number;
  reviewCount?: number;
  url?: string;
  imageUrl?: string;
  snippet?: string;
  notes?: string;
  confidence?: Confidence;
};

export type RankingWeights = {
  cheapest?: boolean;
  safest?: boolean;
  bestCondition?: boolean;
  warranty?: boolean;
};

export type RankedDeal = {
  rank: number;
  listing: ComparableListing;
  score: number;
  riskLevel: RiskLevel;
  priceVsMedian?: number;
  recommendation: string;
  reasons: string[];
  warnings: string[];
  badges: string[];
};

export type DealRankingResult = {
  rankedDeals: RankedDeal[];
  bestOverall?: RankedDeal;
  cheapest?: RankedDeal;
  safest?: RankedDeal;
  avoid: RankedDeal[];
  medianPrice?: number;
  sampleSize: number;
  notes: string[];
};

export type SourceStatus = {
  source: string;
  enabled: boolean;
  searched: boolean;
  resultsFound: number;
  usableResults: number;
  message: string;
  usage?: {
    used: number;
    limit: number;
    remaining: number;
    period: string;
  };
};

export type SearchQuality = {
  level: Confidence;
  usableResults: number;
  strongCandidates: number;
  reasons: string[];
  shouldExpandSearch: boolean;
};

export type SourceSearchResult = {
  listings: ComparableListing[];
  sourceStatuses: SourceStatus[];
  query: string;
  queryConfidence: Confidence;
  warnings: string[];
  searchMode?: SearchMode;
  searchQuality?: SearchQuality;
  estimatedCalls?: number;
  callsUsed?: number;
};

export type MarketContext = {
  totalDealPrice: number;
  medianComparablePrice?: number;
  lowestComparablePrice?: number;
  highestComparablePrice?: number;
  sampleSize: number;
  percentVsMedian?: number;
};

export type DealReview = {
  verdict: Verdict;
  score: number;
  riskLevel: RiskLevel;
  quickTake: string;
  priceJudgment: string;
  goodSigns: string[];
  redFlags: string[];
  questionsToAskSeller: string[];
  whatToCheckBeforeBuying: string[];
  negotiationAdvice: string;
  finalRecommendation: string;
  confidence: Confidence;
};

export type StoredReview = {
  id: string;
  createdAt: string;
  deal: DealInput;
  comparableListings: ComparableListing[];
  sourceStatuses?: SourceStatus[];
  marketContext: MarketContext;
  review: DealReview;
};
