/**
 * Reusable input filters used to prevent invalid characters from ever being
 * accepted into a text field. Each filter receives the raw `onChangeText`
 * value and returns a sanitized string, so validation happens at the point of
 * entry instead of after the fact.
 */

/** Keep digits only (used for quantity, postal code, OTP, expiry, etc.). */
export const filterDigits = (text: string): string => text.replace(/[^0-9]/g, '');

/**
 * Keep digits plus common phone characters (spaces, +, -, parentheses).
 * Capped to a sensible maximum length.
 */
export const filterPhone = (text: string): string =>
  text.replace(/[^0-9+\-()\s]/g, '').slice(0, 20);

/**
 * Keep letters, spaces and a few name-safe punctuation characters
 * (apostrophe, hyphen, dot). Strips digits.
 */
export const filterName = (text: string): string =>
  text.replace(/[^a-zA-Z\s.'-]/g, '').slice(0, 60);

/** Remove every whitespace character (for emails and passwords). */
export const filterNoWhitespace = (text: string): string =>
  text.replace(/\s/g, '');

/**
 * Keep digits and a single optional decimal point, limiting the fractional
 * part to two digits and the integer part to ten digits.
 */
export const filterDecimal = (text: string): string => {
  let cleaned = text.replace(/[^0-9.]/g, '');
  const firstDot = cleaned.indexOf('.');
  if (firstDot !== -1) {
    cleaned =
      cleaned.slice(0, firstDot + 1) +
      cleaned.slice(firstDot + 1).replace(/\./g, '');
  }
  const parts = cleaned.split('.');
  if (parts[0].length > 10) parts[0] = parts[0].slice(0, 10);
  if (parts[1]?.length > 2) parts[1] = parts[1].slice(0, 2);
  return parts.join('.');
};
