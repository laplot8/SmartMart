export interface FilterableProduct {
  name: string;
  brand: string;
  category: string;
  priceNum: number;
  rating: number;
  stock: number;
}

export interface SearchFilters {
  brands: string[];
  priceRanges: string[];
  minRating: number;
  inStockOnly: boolean;
  sort: string;
}

export const EMPTY_FILTERS: SearchFilters = {
  brands: [],
  priceRanges: [],
  minRating: 0,
  inStockOnly: false,
  sort: 'relevance',
};

export const PRICE_RANGES = [
  { key: 'under_25', label: 'Under $25', min: 0, max: 25 },
  { key: '25_50', label: '$25 – $50', min: 25, max: 50 },
  { key: '50_100', label: '$50 – $100', min: 50, max: 100 },
  { key: '100_500', label: '$100 – $500', min: 100, max: 500 },
  { key: 'over_500', label: 'Over $500', min: 500, max: Infinity },
];

export const SORT_OPTIONS = [
  { key: 'relevance', label: 'Relevance' },
  { key: 'price_asc', label: 'Price: Low to High' },
  { key: 'price_desc', label: 'Price: High to Low' },
  { key: 'rating', label: 'Top Rated' },
  { key: 'name', label: 'Name: A–Z' },
];

export const RATING_OPTIONS = [
  { value: 0, label: 'Any' },
  { value: 3, label: '3★ & up' },
  { value: 4, label: '4★ & up' },
  { value: 4.5, label: '4.5★ & up' },
];

export const countActive = (f: SearchFilters): number =>
  f.brands.length +
  f.priceRanges.length +
  (f.minRating > 0 ? 1 : 0) +
  (f.inStockOnly ? 1 : 0) +
  (f.sort !== 'relevance' ? 1 : 0);

export const applyFilters = <T extends FilterableProduct>(
  products: T[],
  filters: SearchFilters,
  query = '',
): T[] => {
  let list = products.filter(p => {
    if (filters.brands.length && !filters.brands.includes(p.brand))
      return false;
    if (filters.priceRanges.length) {
      const ok = filters.priceRanges.some(key => {
        const r = PRICE_RANGES.find(x => x.key === key);
        return r ? p.priceNum >= r.min && p.priceNum < r.max : false;
      });
      if (!ok) return false;
    }
    if (filters.minRating > 0 && p.rating < filters.minRating) return false;
    if (filters.inStockOnly && p.stock <= 0) return false;
    return true;
  });

  const q = query.trim().toLowerCase();
  if (q) {
    list = list.filter(
      p =>
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q),
    );
  }

  switch (filters.sort) {
    case 'price_asc':
      list.sort((a, b) => a.priceNum - b.priceNum);
      break;
    case 'price_desc':
      list.sort((a, b) => b.priceNum - a.priceNum);
      break;
    case 'rating':
      list.sort((a, b) => b.rating - a.rating);
      break;
    case 'name':
      list.sort((a, b) => a.name.localeCompare(b.name));
      break;
    default:
      break;
  }
  return list;
};
