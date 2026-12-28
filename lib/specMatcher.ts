/**
 * Spec matcher - checks if listings match must-have and nice-to-have specs
 */

export type SpecMatch = {
  matchedMustHaves: string[];
  missingMustHaves: string[];
  unknownMustHaves: string[];
  matchedNiceToHaves: string[];
  penaltyPoints: number;
  bonusPoints: number;
};

export function matchSpecs(
  listingTitle: string,
  listingNotes: string = "",
  mustHaveSpecs: string = "",
  niceToHaveSpecs: string = ""
): SpecMatch {
  const searchText = `${listingTitle} ${listingNotes}`.toLowerCase();

  const mustHaveItems = parseSpecs(mustHaveSpecs);
  const niceToHaveItems = parseSpecs(niceToHaveSpecs);

  const matchedMustHaves: string[] = [];
  const missingMustHaves: string[] = [];
  const unknownMustHaves: string[] = [];
  const matchedNiceToHaves: string[] = [];

  // Check must-haves
  for (const spec of mustHaveItems) {
    if (matchesSpec(searchText, spec)) {
      matchedMustHaves.push(spec);
    } else if (hasConflictingSpec(searchText, spec)) {
      missingMustHaves.push(spec);
    } else {
      unknownMustHaves.push(spec);
    }
  }

  // Check nice-to-haves
  for (const spec of niceToHaveItems) {
    if (matchesSpec(searchText, spec)) {
      matchedNiceToHaves.push(spec);
    }
  }

  // Confirmed mismatches stay severe; unknown specs are weaker evidence.
  const penaltyPoints = (missingMustHaves.length * 25) + (unknownMustHaves.length * 8);

  // Calculate bonus for matching nice-to-haves
  // Each matched nice-to-have = +8 points
  const bonusPoints = matchedNiceToHaves.length * 8;

  return {
    matchedMustHaves,
    missingMustHaves,
    unknownMustHaves,
    matchedNiceToHaves,
    penaltyPoints,
    bonusPoints
  };
}

/**
 * Parse comma or newline-separated specs into individual items
 */
export function parseSpecs(specs: string): string[] {
  if (!specs) return [];
  return specs
    .split(/[,\n]/)
    .map(s => s.trim())
    .filter(s => s.length > 0);
}

/**
 * Check if a spec string matches in the search text
 * Handles partial matches and common synonyms
 */
function matchesSpec(searchText: string, spec: string): boolean {
  return getSpecAlternatives(spec).some((alternative) => matchesSingleSpec(searchText, alternative));
}

function matchesSingleSpec(searchText: string, spec: string): boolean {
  const specLower = spec.toLowerCase();
  const normalizedSearchText = normalizeSpecText(searchText);
  const normalizedSpec = normalizeSpecText(specLower);

  // Exact phrase match
  if (normalizedSearchText.includes(normalizedSpec)) {
    return true;
  }

  // Handle common variations
  const variations = getSpecVariations(specLower);
  for (const variant of variations) {
    if (normalizedSearchText.includes(normalizeSpecText(variant))) {
      return true;
    }
  }

  return false;
}

function getSpecAlternatives(spec: string): string[] {
  const alternatives = spec
    .split(/\/|\bor\b/i)
    .map((part) => part.trim())
    .filter(Boolean);

  if (alternatives.length <= 1) return [spec];

  const sharedUnit = alternatives
    .map((part) => part.match(/\b(inch|in|gb|tb|hz|k)\b|"\s*$/i)?.[0]?.trim())
    .find(Boolean);

  return alternatives.map((part) => {
    if (!sharedUnit || /\b(inch|in|gb|tb|hz|k)\b|"\s*$/i.test(part)) return part;
    if (!/\d/.test(part)) return part;
    return `${part} ${sharedUnit}`;
  });
}

function hasConflictingSpec(searchText: string, spec: string): boolean {
  return hasConflictingNumericSpec(searchText, spec) || hasConflictingDisplaySpec(searchText, spec);
}

function hasConflictingNumericSpec(searchText: string, spec: string): boolean {
  const specAlternatives = getSpecAlternatives(spec).map(normalizeSpecText);
  const normalizedSearchText = normalizeSpecText(searchText);
  const patterns = [
    /\b\d{2,3}\s?(?:inch|in|")\b/,
    /\b\d{2,3}\s?hz\b/,
    /\b\d+(?:\.\d+)?\s?(?:gb|tb)\b/,
    /\b[48]k\b/
  ];

  return patterns.some((pattern) => {
    const specHasUnit = specAlternatives.some((alternative) => pattern.test(alternative));
    if (!specHasUnit) return false;

    const listingValues = normalizedSearchText.match(new RegExp(pattern.source, "g")) || [];
    return listingValues.length > 0 && listingValues.every((value) => !specAlternatives.includes(normalizeSpecText(value)));
  });
}

function hasConflictingDisplaySpec(searchText: string, spec: string): boolean {
  const requested = displayTechsFor(spec);
  if (!requested.length) return false;

  const listed = displayTechsFor(searchText);
  return listed.length > 0 && listed.every((tech) => !requested.includes(tech));
}

function displayTechsFor(value: string): string[] {
  const normalized = normalizeSpecText(value);
  const techs: string[] = [];
  if (/\bq\s?led\b|\bquantum dot\b/.test(normalized)) techs.push("qled");
  if (/\bmini\s?led\b/.test(normalized)) techs.push("mini led");
  if (/\bo\s?led\b/.test(normalized)) techs.push("oled");
  return techs;
}

/**
 * Get common variations/synonyms for a spec
 */
function getSpecVariations(spec: string): string[] {
  const variations = [spec];

  // QLED / Mini LED / OLED variations
  if (spec.includes("qled") || spec.includes("quantum dot")) {
    variations.push("quantum", "quantum dot", "qled", "q-led");
  }
  if (spec.includes("mini led") || spec.includes("miniled")) {
    variations.push("mini led", "miniled", "mini-led");
  }
  if (spec.includes("oled")) {
    variations.push("oled", "o-led");
  }

  // Refresh rate variations
  if (spec.includes("120hz") || spec.includes("120 hz")) {
    variations.push("120hz", "120 hz", "120-hz");
  }
  if (spec.includes("144hz") || spec.includes("144 hz")) {
    variations.push("144hz", "144 hz", "144-hz");
  }

  // VRR variations
  if (
    spec.includes("vrr") ||
    spec.includes("variable refresh") ||
    spec.includes("freesync") ||
    spec.includes("free sync") ||
    spec.includes("gsync") ||
    spec.includes("g sync") ||
    spec.includes("g-sync")
  ) {
    variations.push("vrr", "variable refresh", "freesync", "free sync", "gsync", "g sync", "g-sync");
  }

  // PS5/Gaming variations
  if (spec.includes("ps5") || spec.includes("playstation 5") || spec.includes("gaming")) {
    variations.push("ps5", "playstation 5", "ps5 ready", "playstation 5 ready", "hdmi 2.1", "game mode", "gaming");
  }
  if (spec.includes("xbox series")) {
    variations.push("xbox series", "series x", "series s");
  }

  // Common keywords that might have variations
  if (spec.includes("4k") || spec.includes("uhd")) {
    variations.push("4k", "4k uhd", "ultrahd", "ultra hd", "uhd", "2160p");
  }
  if (spec.includes("8k")) {
    variations.push("8k", "8k uhd", "8k hdr");
  }
  if (spec.includes("hdr")) {
    variations.push("hdr", "hdr10", "hdr10+", "dolby vision");
  }

  // Size variations
  if (spec.includes("inch")) {
    variations.push(spec, spec.replace(" inch", '"'), spec.replace("inch", "in"));
  }

  return variations;
}

function normalizeSpecText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Generate user-friendly explanation of spec matching
 */
export function explainSpecMatch(match: SpecMatch): string[] {
  const explanations: string[] = [];

  if (match.missingMustHaves.length > 0) {
    explanations.push(
      `Conflicting required specs: ${match.missingMustHaves.join(", ")}. ` +
      `(-${match.penaltyPoints} points)`
    );
  }

  if (match.unknownMustHaves.length > 0) {
    explanations.push(
      `Required specs not shown in listing text: ${match.unknownMustHaves.join(", ")}. Verify before buying.`
    );
  }

  if (match.matchedMustHaves.length > 0) {
    explanations.push(
      `Has required specs: ${match.matchedMustHaves.join(", ")}.`
    );
  }

  if (match.matchedNiceToHaves.length > 0) {
    explanations.push(
      `Bonus: also has nice-to-have specs: ${match.matchedNiceToHaves.join(", ")}. ` +
      `(+${match.bonusPoints} points)`
    );
  }

  return explanations;
}
