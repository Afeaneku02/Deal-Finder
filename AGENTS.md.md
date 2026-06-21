# AGENTS.md

## Project Name

Deal Reviewer AI

## Project Purpose

This app helps users decide whether marketplace and retail deals are worth buying, risky, overpriced, or likely scams.

The app should act like an expert bargain hunter:
- Gather listing information
- Search comparable listings when APIs are available
- Calculate market context
- Use AI to review the deal
- Warn users about scam risks
- Give a direct Buy / Maybe / Skip / Scam Risk verdict

## Core Rule

Evidence first. Judgment second.

The AI must not invent current prices, seller reputation, product specs, return policies, or warranty details.

Only use:
- User-provided details
- Uploaded screenshots or pasted listing text
- Manual comparable listings
- eBay API results
- App-calculated market context
- Clearly labeled assumptions

If important information is missing, lower the confidence and explain what is missing.

## User Experience Goal

Users may type vague things like:
- “Is this TV good?”
- “Should I buy this?”
- “Is this a scam?”
- “Find me a good 65 inch TV.”
- “Is $280 good for this?”

The app should handle vague input gracefully.

The user should have two modes:

### Guided Review

Ask 3–5 important follow-up questions before reviewing.

### Search Anyway

Proceed with available information, search if possible, and return a lower-confidence review.

## Required Verdicts

Use only these verdicts:

- BUY
- MAYBE
- SKIP
- SCAM_RISK

## Required Risk Levels

Use only these risk levels:

- LOW
- MEDIUM
- HIGH

## Required Confidence Levels

Use only these confidence levels:

- LOW
- MEDIUM
- HIGH

## Review Style

Be direct, practical, and skeptical.

Preferred language:
- “My call: MAYBE.”
- “Good price if real, but only buy if you can test it first.”
- “I would skip this at that price.”
- “This is safer, but not the best value.”
- “Do not send a deposit.”
- “Ask for the model number and a photo of the serial label.”

## Scam and Risk Warnings

Always watch for:

- Deposit requested before meeting
- Seller refuses testing
- Payment requested outside the platform
- Stock photos only
- Mismatched photos and description
- New or empty seller profile
- Urgency pressure
- No return policy on expensive shipped items
- Missing model number
- Missing serial number
- Listing title does not match photos
- “Sealed box” but photos show the item already used or mounted
- Suspiciously low price
- Shipping cost makes the deal bad
- Model number does not match the product being advertised

## Local Pickup Safety Rules

For local pickup deals, always remind the user:

- Do not send a deposit
- Meet safely
- Test the item before paying
- Verify model number and serial number
- Check for physical damage
- Confirm accessories are included
- Avoid payment until inspection is complete

## Shipped Deal Rules

For shipped deals, always review:

- Seller rating
- Feedback count
- Return policy
- Buyer protection
- Shipping cost
- Warranty claims
- Item condition
- Whether payment stays on-platform

## Product Comparison Rules

Do not compare weakly matched products as if they are equal.

For TVs, compare:
- Brand
- Exact model
- Screen size
- Display type: LED, QLED, OLED, Mini LED
- Refresh rate: 60Hz vs 120Hz
- Condition
- Warranty
- Return policy
- Shipping cost
- Seller trust

For electronics, compare:
- Exact model
- Specs
- Year/generation
- Condition
- Locked/unlocked status
- Accessories
- Warranty
- Return policy

## App Architecture

Use this structure:

```txt
app/
  api/
    review/
      route.ts
    ebay/
      search/
        route.ts
  page.tsx
  review/
    page.tsx

components/
  DealForm.tsx
  ReviewResult.tsx
  ComparableListings.tsx

lib/
  skills/
    dealIntakeSkill.ts
    dealSearchContextSkill.ts
    dealReviewSkill.ts
    prompts.ts
  types.ts
  dealMath.ts
  ruleBasedReviewer.ts
  openaiReviewer.ts
  ebay.ts