import { standardizeBrandName } from '../utils/brandName';

describe('standardizeBrandName', () => {
  it('trims leading and trailing whitespace', () => {
    expect(standardizeBrandName('  Apple  ')).toBe('Apple');
  });

  it('collapses multiple internal spaces to one', () => {
    expect(standardizeBrandName('Zara   Clothing')).toBe('Zara Clothing');
  });

  it('title-cases across hyphens', () => {
    expect(standardizeBrandName('tech-bites')).toBe('Tech-Bites');
    expect(standardizeBrandName('TECH-BITES')).toBe('Tech-Bites');
  });

  it('title-cases across ampersands with no spacing', () => {
    expect(standardizeBrandName('h&m')).toBe('H&M');
    expect(standardizeBrandName('H&M')).toBe('H&M');
    expect(standardizeBrandName('pull&bear')).toBe('Pull&Bear');
  });

  it('title-cases across slashes', () => {
    expect(standardizeBrandName('nike/adidas')).toBe('Nike/Adidas');
  });

  it('is case-insensitive on input before reformatting', () => {
    expect(standardizeBrandName('aPpLe')).toBe('Apple');
    expect(standardizeBrandName('tEcH-bItEs')).toBe('Tech-Bites');
  });

  it('maps known acronym brands regardless of input casing', () => {
    expect(standardizeBrandName('hp')).toBe('HP');
    expect(standardizeBrandName('HP')).toBe('HP');
    expect(standardizeBrandName('hewlett packard')).toBe('HP');
    expect(standardizeBrandName('ibm')).toBe('IBM');
    expect(standardizeBrandName('lg')).toBe('LG');
    expect(standardizeBrandName('asus')).toBe('ASUS');
    expect(standardizeBrandName('ASUS')).toBe('ASUS');
  });

  it('redirects known product-line names to their parent brand', () => {
    expect(standardizeBrandName('iphone')).toBe('Apple');
    expect(standardizeBrandName('iPhone')).toBe('Apple');
  });

  it('handles a plain single-word brand with ordinary title casing', () => {
    expect(standardizeBrandName('samsung')).toBe('Samsung');
    expect(standardizeBrandName('SONY')).toBe('Sony');
  });

  it('returns an empty string for empty, whitespace-only, or nullish input', () => {
    expect(standardizeBrandName('')).toBe('');
    expect(standardizeBrandName('   ')).toBe('');
    expect(standardizeBrandName(null)).toBe('');
    expect(standardizeBrandName(undefined)).toBe('');
  });

  it('trims and collapses whitespace before matching a known brand', () => {
    expect(standardizeBrandName('  hp  ')).toBe('HP');
    expect(standardizeBrandName('hewlett   packard')).toBe('HP');
  });
});
