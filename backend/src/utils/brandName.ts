// Standardizes a seller-entered brand/company name before it's saved, so
// the same brand never ends up stored under multiple spellings (" apple ",
// "APPLE", "apple") and fragments the Search screen's brand filter.
//
// Pipeline:
//   1. Whitespace cleanup — trim + collapse internal runs to a single space.
//   2. Known-brand lookup (case-insensitive) — catches names that don't
//      follow ordinary title casing at all (acronyms like "HP"/"IBM", or a
//      product line that should redirect to its parent brand like
//      "iPhone" -> "Apple").
//   3. Smart title casing — capitalizes the first letter of every word,
//      where a "word" boundary is a space, hyphen, slash, or ampersand
//      (plain JS title-case only recognizes spaces, so "tech-bites" would
//      otherwise come out "Tech-bites" instead of "Tech-Bites").

// Keyed by the fully-lowercased, whitespace-collapsed input. Extend this as
// new acronym-style or redirect-style brands come up — anything that
// already reads correctly under ordinary title casing (e.g. "Samsung",
// "Sony") doesn't need an entry here.
const KNOWN_BRAND_MAP: Record<string, string> = {
  hp: 'HP',
  'hewlett packard': 'HP',
  ibm: 'IBM',
  lg: 'LG',
  asus: 'ASUS',
  iphone: 'Apple',
  bmw: 'BMW',
  asos: 'ASOS',
};

const collapseWhitespace = (input: string): string => input.trim().replace(/\s+/g, ' ');

const smartTitleCase = (input: string): string =>
  input.replace(
    /(^|[\s\-/&])([a-z])/g,
    (_match, sep: string, char: string) => sep + char.toUpperCase(),
  );

export const standardizeBrandName = (raw: string | null | undefined): string => {
  if (!raw) return '';

  const collapsed = collapseWhitespace(raw);
  if (!collapsed) return '';

  const lower = collapsed.toLowerCase();
  const known = KNOWN_BRAND_MAP[lower];
  if (known) return known;

  return smartTitleCase(lower);
};
