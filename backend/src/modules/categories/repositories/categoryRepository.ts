import { FilterQuery } from 'mongoose';
import { Category, ICategory } from '../../../models/Category';

export const findActiveCategories = async () => {
  return Category.find({ isActive: true }).sort({ sortOrder: 1 }).lean();
};

export const findCategories = async (
  filter: FilterQuery<ICategory>,
  skip: number,
  limitNum: number,
) => {
  return Category.find(filter).sort({ sortOrder: 1 }).skip(skip).limit(limitNum).lean();
};

export const countCategories = async (filter: FilterQuery<ICategory>): Promise<number> => {
  return Category.countDocuments(filter);
};

export const findCategoryById = async (id: string) => {
  return Category.findById(id).lean();
};

export const findCategoryBySlug = async (slug: string) => {
  return Category.findOne({ slug }).lean();
};

export const createCategory = async (data: Partial<ICategory>) => {
  return Category.create(data);
};

export const updateCategoryById = async (id: string, data: Partial<ICategory>) => {
  return Category.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).exec();
};

export const deleteCategoryById = async (id: string) => {
  return Category.findByIdAndDelete(id).exec();
};
