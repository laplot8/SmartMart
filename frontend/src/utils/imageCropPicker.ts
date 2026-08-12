import ImagePicker, { Image as CroppedImage } from 'react-native-image-crop-picker';
import { showToast } from './toast';
import { logger } from './logger';

/** Matches the `{ uri, name, type }` shape every upload call site already builds FormData from. */
export interface SelectedImage {
  uri: string;
  name: string;
  type: string;
}

export interface CropTargetOptions {
  /** Crop output width in px — also the target for compression's max-width. */
  width: number;
  /** Crop output height in px — also the target for compression's max-height. */
  height: number;
  /** Circular crop mask (avatars). */
  circular?: boolean;
  /** JPEG quality 0-1. 0.85 is a strong compression/quality balance — visually lossless at normal viewing sizes. */
  quality?: number;
  toolbarTitle?: string;
  /** Pass the current theme's primary color to make the native cropper match the app. */
  accentColor?: string;
}

const isCancelled = (err: unknown): boolean =>
  !!err && typeof err === 'object' && (err as { code?: string }).code === 'E_PICKER_CANCELLED';

const isPermissionDenied = (err: unknown): boolean =>
  !!err &&
  typeof err === 'object' &&
  ((err as { code?: string }).code === 'E_NO_LIBRARY_PERMISSION' ||
    (err as { code?: string }).code === 'E_NO_CAMERA_PERMISSION');

const handlePickerError = (err: unknown): void => {
  if (isPermissionDenied(err)) {
    showToast.error('Please allow photo library access in Settings to upload images.');
    return;
  }
  logger.error('imageCropPicker: unexpected picker/cropper error', err);
  showToast.error('Could not process that image. Please try a different photo.');
};

const toSelectedImage = (img: CroppedImage): SelectedImage => {
  const mime = img.mime || 'image/jpeg';
  const ext = mime.split('/')[1]?.split('+')[0] || 'jpg';
  const name = img.filename || `photo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  return { uri: img.path, name, type: mime };
};

// `freeStyleCropEnabled: false` + a fixed width/height locks the crop box to
// the same aspect ratio the image will actually render at (product card,
// avatar circle, banner strip, ...) — so what the seller/admin sees framed
// in the cropper is exactly what shows up on the card, not an approximation
// they have to guess at. compressImageQuality/MaxWidth/MaxHeight run in the
// same native pass as the crop, so the file that leaves the device is
// already resized+compressed — no separate re-encode step needed.
const buildCropOptions = (opts: CropTargetOptions) => ({
  width: opts.width,
  height: opts.height,
  cropping: true as const,
  mediaType: 'photo' as const,
  cropperCircleOverlay: !!opts.circular,
  freeStyleCropEnabled: false,
  avoidEmptySpaceAroundImage: true,
  forceJpg: true,
  compressImageQuality: opts.quality ?? 0.85,
  compressImageMaxWidth: opts.width,
  compressImageMaxHeight: opts.height,
  cropperToolbarTitle: opts.toolbarTitle ?? 'Adjust Photo',
  ...(opts.accentColor
    ? {
        cropperActiveWidgetColor: opts.accentColor,
        cropperToolbarColor: opts.accentColor,
        cropperToolbarWidgetColor: '#ffffff',
      }
    : {}),
});

/**
 * Single photo: pick → crop/zoom/pan to the target ratio → compress, all in
 * one native flow. Returns null if the user cancels at any step (not an
 * error — callers should just no-op).
 */
export const pickAndCropImage = async (opts: CropTargetOptions): Promise<SelectedImage | null> => {
  try {
    const result = await ImagePicker.openPicker(buildCropOptions(opts));
    return toSelectedImage(result as CroppedImage);
  } catch (err) {
    if (isCancelled(err)) return null;
    handlePickerError(err);
    return null;
  }
};

/**
 * Multiple photos: the underlying library can't run its native crop UI on a
 * multi-select batch in one pass, so this picks the batch uncropped first,
 * then opens the same crop/zoom/adjust step one photo at a time — every
 * image still gets the identical "preview exactly how it'll look" control as
 * the single-image flow, just sequentially. A photo the user cancels
 * cropping on is simply left out of the result rather than aborting the
 * whole batch.
 */
export const pickAndCropImages = async (
  opts: CropTargetOptions & { maxImages?: number },
): Promise<SelectedImage[]> => {
  let picked: CroppedImage[];
  try {
    const result = await ImagePicker.openPicker({
      mediaType: 'photo',
      multiple: true,
      maxFiles: opts.maxImages,
      cropping: false,
    });
    picked = Array.isArray(result) ? (result as CroppedImage[]) : [result as CroppedImage];
  } catch (err) {
    if (isCancelled(err)) return [];
    handlePickerError(err);
    return [];
  }

  const cropped: SelectedImage[] = [];
  for (const item of picked) {
    try {
      const result = await ImagePicker.openCropper({ ...buildCropOptions(opts), path: item.path });
      cropped.push(toSelectedImage(result));
    } catch (err) {
      if (isCancelled(err)) continue;
      handlePickerError(err);
    }
  }
  return cropped;
};
