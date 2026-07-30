import * as categoryRepository from '../repositories/categoryRepository';

export const getCategories = async () => {
  const categories = await categoryRepository.findActiveCategories();
  return { categories };
};
