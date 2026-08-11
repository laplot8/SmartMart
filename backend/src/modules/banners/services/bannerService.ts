import * as bannerRepository from '../repositories/bannerRepository';

export const getBanners = async () => {
  const banners = await bannerRepository.findAllBanners();
  return { banners };
};
