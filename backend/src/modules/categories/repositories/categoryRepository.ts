import { Category } from '../../../models/Category';

export const findActiveCategories = async (): Promise<any[]> => {
  return Category.find({ isActive: true }).sort({ sortOrder: 1 }).lean();
};

export const findCategories = async (
  filter: Record<string, any>,
  skip: number,
  limitNum: number,
): Promise<any[]> => {
  return Category.find(filter).sort({ sortOrder: 1 }).skip(skip).limit(limitNum).lean();
};

export const countCategories = async (filter: Record<string, any>): Promise<number> => {
  return Category.countDocuments(filter);
};

export const findCategoryById = async (id: string): Promise<any> => {
  return Category.findById(id).lean();
};

export const findCategoryBySlug = async (slug: string): Promise<any> => {
  return Category.findOne({ slug }).lean();
};

export const createCategory = async (data: any): Promise<any> => {
  return Category.create(data);
};

export const updateCategoryById = async (
  id: string,
  data: any,
): Promise<any> => {
  return Category.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).exec();
};

export const deleteCategoryById = async (id: string): Promise<any> => {
  return Category.findByIdAndDelete(id).exec();
};
