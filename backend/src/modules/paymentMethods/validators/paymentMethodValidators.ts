import { z } from 'zod';

export const paymentMethodSchema = z.object({
  cardType: z.string().min(1, 'Card type is required').max(30),
  cardHolderName: z.string().min(1, 'Cardholder name is required').max(150),
  lastFourDigits: z.string().regex(/^\d{4}$/, 'Must be exactly 4 digits'),
  expiryMonth: z.string().regex(/^(0[1-9]|1[0-2])$/, 'Use 01-12'),
  expiryYear: z.string().regex(/^\d{2}$/, 'Use 2 digits'),
  isDefault: z.boolean().optional(),
});

export const updatePaymentMethodSchema = paymentMethodSchema.partial();
