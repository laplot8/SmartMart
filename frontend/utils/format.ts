
export const formatPrice = (value: number | string): string => {
  const n =
    typeof value === 'string'
      ? parseFloat(String(value).replace(/[^0-9.-]/g, ''))
      : value;
  if (!isFinite(n)) return '$0.00';
  return `$${n.toFixed(2)}`;
};
