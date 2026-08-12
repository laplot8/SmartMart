import { fromBuffer } from 'file-type';
import { AppError } from '../errors';

const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);

// multer's fileFilter (config/multer.ts) only checks the client-supplied
// Content-Type header, which is trivially spoofable — a renamed executable
// with a forged `Content-Type: image/png` part sails through it untouched.
// This re-verifies the actual file bytes via magic-byte sniffing before
// anything reaches Cloudinary, and builds the data URI from the *sniffed*
// mime type rather than the client-supplied one, so a mismatched or spoofed
// header can't smuggle a non-image payload through.
export const toImageDataUri = async (file: { buffer: Buffer }): Promise<string> => {
  const detected = await fromBuffer(file.buffer);
  if (!detected || !ALLOWED_IMAGE_MIME_TYPES.has(detected.mime)) {
    throw new AppError('The uploaded file is not a valid image', 400);
  }
  return `data:${detected.mime};base64,${file.buffer.toString('base64')}`;
};
