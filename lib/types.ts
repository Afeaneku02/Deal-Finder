export type DeliveryType = "LOCAL_PICKUP" | "SHIPPED" | "UNKNOWN";
export type Verdict = "BUY" | "MAYBE" | "SKIP" | "SCAM_RISK";
export type RiskLevel = "LOW" | "MEDIUM" | "HIGH";
export type Confidence = "LOW" | "MEDIUM" | "HIGH";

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
  title: string;
  price: number;
  shippingCost?: number;
  totalPrice: number;
  condition?: string;
  sellerRating?: number;
  url?: string;
  imageUrl?: string;
  notes?: string;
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
  message: string;
  usage?: {
    used: number;
    limit: number;
    remaining: number;
    period: string;
  };
};

export type SourceSearchResult = {
  listings: ComparableListing[];
  sourceStatuses: SourceStatus[];
  query: string;
  queryConfidence: Confidence;
  warnings: string[];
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
