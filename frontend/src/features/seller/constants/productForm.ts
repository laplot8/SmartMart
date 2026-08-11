import * as YUP from 'yup';

export const UNIT_OPTIONS = [
  { label: 'Pieces (pcs)', value: 'pcs' },
  { label: 'Kilogram (kg)', value: 'kg' },
  { label: 'Gram (g)', value: 'g' },
  { label: 'Litre', value: 'litre' },
  { label: 'Millilitre (ml)', value: 'ml' },
  { label: 'Dozen', value: 'dozen' },
  { label: 'Pack', value: 'pack' },
  { label: 'Box', value: 'box' },
  { label: 'Meter', value: 'meter' },
  { label: 'Pair', value: 'pair' },
];

// `.transform` normalizes blank/non-numeric text input (`''`, `'undefined'`, etc.)
// to `undefined` *before* Yup's number type-check runs — without it, Yup's
// own type-cast error ("must be a `number` type... cast from the value ``")
// fires instead of our `.required()`/`.min()` messages below.
const toNumberOrUndefined = (v: number, orig: unknown) =>
  orig === '' || orig === undefined || orig === null || Number.isNaN(v) ? undefined : v;

export const productFormSchema = YUP.object().shape({
  name: YUP.string().required('Product name is required'),
  brand: YUP.string().required('Brand / company name is required'),
  costPrice: YUP.number()
    .transform(toNumberOrUndefined)
    .typeError('Cost price must be a number')
    .min(0, 'Cost price cannot be negative')
    .required('Cost price is required'),
  retailPrice: YUP.number()
    .transform(toNumberOrUndefined)
    .typeError('Retail price must be a number')
    .positive('Retail price must be positive')
    .required('Retail price is required'),
  discountPercent: YUP.number()
    .transform(toNumberOrUndefined)
    .typeError('Discount must be a number')
    .min(0, 'Discount cannot be negative')
    .max(100, 'Discount cannot exceed 100%')
    .optional(),
  unit: YUP.string().required('Unit is required'),
  stock: YUP.number()
    .transform(toNumberOrUndefined)
    .typeError('Stock must be a number')
    .integer('Must be a whole number')
    .min(0, 'Must be 0 or more')
    .required('Stock is required'),
  category: YUP.string().required('Category is required'),
  description: YUP.string().required('Description is required').max(2000, 'Description must be under 2000 characters'),
});

export const computeFinalPrice = (retailPrice: string, discountPercent: string): number | null => {
  const retail = parseFloat(retailPrice);
  if (isNaN(retail) || retail < 0) return null;
  const discount = parseFloat(discountPercent);
  if (!discount || discount <= 0 || isNaN(discount)) return retail;
  return Math.round((retail - (retail * discount) / 100) * 100) / 100;
};
