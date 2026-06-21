# Deal Reviewer AI

A Next.js marketplace deal-review MVP. It helps decide whether a listing is a good deal, overpriced, risky, or a scam risk.

## What it does

- Accepts marketplace listing details, seller info, budget, condition, shipping, notes, and suspicious details.
- Lets you add/remove manual comparable listings.
- Searches all available comparison sources through one source manager.
- Ranks candidate listings from best to worst with a 0-100 score.
- Lets the user choose how many rankings to show, from 1 to 10.
- Supports ranking priorities: cheapest, safest, best condition, and warranty/returns.
- Keeps eBay optional and ready for later when eBay credentials are configured.
- Supports optional SerpAPI Google Shopping search with a local monthly usage counter.
- Shows source status messages for manual comps, eBay, future retail APIs, and demo mode.
- Calculates total price, median comp, lowest/highest comp, sample size, and percent versus median.
- Uses OpenAI for the expert review when `OPENAI_API_KEY` is set.
- Falls back to a practical rule-based reviewer when OpenAI is not configured.
- Saves completed reviews to browser localStorage under `deal_reviews`.

## Install

```powershell
npm install
```

## Run locally

```powershell
npm run dev
```

Open `http://localhost:3000`.

## Manual mode for free

No API keys are required. Add the deal details and manual comparable listings, then click `Search All Available Sources` or `Review Deal`.

Manual comps are the free fallback. Each manual comp can include:

- Source name
- Title
- Price
- Shipping
- Condition
- URL
- Notes

The app calculates market context from whatever comparable listings are available.

## Ranking mode

Use the candidate/comparable listing table as the deal pool. Add multiple listings from any source you found manually, then click `Rank Deals`.

The ranking engine scores each candidate using:

- Price versus median
- Source/platform safety
- Condition
- Seller rating when provided
- Warranty/return notes
- Scam-risk language in notes

The result shows:

- Best overall
- Cheapest
- Safest
- Ranked table from 1-10
- Listings to avoid or inspect hard

## Add OpenAI

Copy `.env.example` to `.env` or set variables in your shell:

```powershell
$env:OPENAI_API_KEY="..."
```

When set, `/api/review` uses OpenAI and asks for strict JSON matching the app's review schema. The prompt tells the model not to invent current prices.

## Add eBay API keys

```powershell
$env:EBAY_CLIENT_ID="..."
$env:EBAY_CLIENT_SECRET="..."
npm run dev
```

Optional:

```powershell
$env:EBAY_MARKETPLACE_ID="EBAY_US"
```

Then use `Search All Available Sources` on the review page.

If eBay keys are missing, the app does not break. It shows:

`eBay search is not configured yet. You can still use manual comps and other search sources.`

## Other search sources

The app now has a flexible source system in `lib/sources/`:

- `manualSource.ts`: always available, user-entered comps.
- `ebaySource.ts`: optional eBay Browse API.
- `serpapiSource.ts`: optional Google Shopping results through SerpAPI.
- `mockRetailSource.ts`: future retail structure with demo mode only.
- `sourceManager.ts`: combines enabled sources, normalizes listings, removes bad results, and reports source statuses.

Retail sources are placeholders for now. The app does not scrape Best Buy, Walmart, Amazon, Facebook, Craigslist, or other websites directly.

Future retail/API integrations can be added behind official APIs:

- Best Buy API
- Walmart or another retail API
- Amazon/Keepa price history
- Google Custom Search or SerpAPI, if configured

## Why OpenAI is not the price source

OpenAI reviews the deal; it is not used as a live market-price database. The reviewer only sees:

- Your listing details
- Manual comparable listings
- Official API results when configured
- Calculated market context

The app intentionally does not invent current prices. If there are no comps, it lowers confidence and tells you what information is missing.

## Add SerpAPI

SerpAPI is the first practical broad search option while eBay approval is pending.

```powershell
$env:SERPAPI_API_KEY="..."
$env:SERPAPI_MONTHLY_LIMIT="100"
npm run dev -- -p 3002
```

Or add these to `.env`:

```env
SERPAPI_API_KEY=
SERPAPI_MONTHLY_LIMIT=100
SERPAPI_LOCATION=
```

The app tracks SerpAPI searches locally in `.usage/api-usage.json`. This is only a local counter so you can see how many searches this app has made during the current month. Your real SerpAPI dashboard remains the source of truth.

To check local usage without spending a search:

```txt
GET /api/usage/serpapi
```

The `Search All Available Sources` button can spend one SerpAPI search when SerpAPI is selected, configured, and the query is specific enough.

## Useful commands

```powershell
npm run typecheck
npm run build
```

## Future upgrades

- Supabase auth/database
- Best Buy API
- Keepa API
- Image/screenshot OCR
- Browser extension
- Saved watchlists
- Price alerts
