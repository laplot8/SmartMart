import { Types } from 'mongoose';
import { AppError } from '../../../errors';
import * as paymentMethodRepository from '../repositories/paymentMethodRepository';

export interface PaymentMethodInput {
  cardType: string;
  cardHolderName: string;
  lastFourDigits: string;
  expiryMonth: string;
  expiryYear: string;
  isDefault?: boolean;
}

export const getPaymentMethods = async (userId: string) => {
  return paymentMethodRepository.findByUserId(userId);
};

export const addPaymentMethod = async (userId: string, dto: PaymentMethodInput) => {
  const makeDefault =
    dto.isDefault || (await paymentMethodRepository.findByUserId(userId)).length === 0;
  if (makeDefault) {
    await paymentMethodRepository.updateManyForUser(userId, { isDefault: false });
  }
  await paymentMethodRepository.create({
    userId: new Types.ObjectId(userId),
    cardType: dto.cardType,
    cardHolderName: dto.cardHolderName,
    lastFourDigits: dto.lastFourDigits,
    expiryMonth: dto.expiryMonth,
    expiryYear: dto.expiryYear,
    isDefault: makeDefault,
  });
  return getPaymentMethods(userId);
};

export const updatePaymentMethod = async (
  userId: string,
  id: string,
  dto: Partial<PaymentMethodInput>,
) => {
  const method = await paymentMethodRepository.findById(id);
  if (!method) throw new AppError('Payment method not found', 404);
  if (method.userId.toString() !== userId) throw new AppError('Unauthorized', 403);

  if (dto.cardType !== undefined) method.cardType = dto.cardType;
  if (dto.cardHolderName !== undefined) method.cardHolderName = dto.cardHolderName;
  if (dto.lastFourDigits !== undefined) method.lastFourDigits = dto.lastFourDigits;
  if (dto.expiryMonth !== undefined) method.expiryMonth = dto.expiryMonth;
  if (dto.expiryYear !== undefined) method.expiryYear = dto.expiryYear;

  if (dto.isDefault) {
    await paymentMethodRepository.updateManyForUser(userId, { isDefault: false });
    method.isDefault = true;
  }

  await method.save();
  return getPaymentMethods(userId);
};

export const deletePaymentMethod = async (userId: string, id: string) => {
  const method = await paymentMethodRepository.findById(id);
  if (!method) throw new AppError('Payment method not found', 404);
  if (method.userId.toString() !== userId) throw new AppError('Unauthorized', 403);

  const wasDefault = method.isDefault;
  await paymentMethodRepository.deleteById(id);

  if (wasDefault) {
    const remaining = await paymentMethodRepository.findByUserId(userId);
    if (remaining.length > 0) {
      await paymentMethodRepository.updateManyForUser(userId, { isDefault: false });
      const first = await paymentMethodRepository.findById(String(remaining[0]._id));
      if (first) {
        first.isDefault = true;
        await first.save();
      }
    }
  }

  return getPaymentMethods(userId);
};

export const setDefaultPaymentMethod = async (userId: string, id: string) => {
  const method = await paymentMethodRepository.findById(id);
  if (!method) throw new AppError('Payment method not found', 404);
  if (method.userId.toString() !== userId) throw new AppError('Unauthorized', 403);

  await paymentMethodRepository.updateManyForUser(userId, { isDefault: false });
  method.isDefault = true;
  await method.save();

  return getPaymentMethods(userId);
};
