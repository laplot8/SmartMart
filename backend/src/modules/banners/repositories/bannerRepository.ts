import { Banner, IBanner } from '../../../models/Banner';

export const findAllBanners = async () => {
  return Banner.find({}).sort({ createdAt: -1 }).lean();
};

export const createBanner = async (data: Partial<IBanner>) => {
  return Banner.create(data);
};

export const findBannerById = async (id: string) => {
  return Banner.findById(id).exec();
};

export const deleteBannerById = async (id: string) => {
  return Banner.findByIdAndDelete(id).exec();
};
