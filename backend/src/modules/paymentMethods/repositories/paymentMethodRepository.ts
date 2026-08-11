import { PaymentMethod, IPaymentMethod } from '../../../models/PaymentMethod';

export const findByUserId = async (userId: string) => {
  return PaymentMethod.find({ userId }).sort({ createdAt: -1 }).lean();
};

export const findById = async (id: string) => {
  return PaymentMethod.findById(id).exec();
};

export const create = async (data: Partial<IPaymentMethod>) => {
  return PaymentMethod.create(data);
};

export const updateManyForUser = async (
  userId: string,
  update: Partial<IPaymentMethod>,
): Promise<void> => {
  await PaymentMethod.updateMany({ userId }, { $set: update }).exec();
};

export const deleteById = async (id: string): Promise<boolean> => {
  const result = await PaymentMethod.deleteOne({ _id: id }).exec();
  return result.deletedCount > 0;
};
