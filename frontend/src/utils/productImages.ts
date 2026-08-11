import { ImageSourcePropType } from 'react-native';

export interface ApiProductImage {
  url: string;
  publicId: string;
}

const PLACEHOLDER: ImageSourcePropType = require('../../assets/images/placeholder.png');

export const toImageSources = (images?: ApiProductImage[]): ImageSourcePropType[] =>
  images?.length ? images.map(img => ({ uri: img.url })) : [PLACEHOLDER];

export const toFirstImageSource = (images?: ApiProductImage[]): ImageSourcePropType =>
  images?.[0] ? { uri: images[0].url } : PLACEHOLDER;
