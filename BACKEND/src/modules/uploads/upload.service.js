import sharp from 'sharp';
import { createClient } from '@supabase/supabase-js';
import { config } from '../../config/env.config.js';
import { BadRequestException, AppError } from '../../shared/exceptions/index.js';

const supabase = createClient(config.supabase.url, config.supabase.serviceKey);

const BUCKET_NAME = 'indriyax-assets';
const PUBLIC_PATH_MARKER = `/storage/v1/object/public/${BUCKET_NAME}/`;

// Per-folder compression profiles. Screenshots only need to be READABLE (an
// admin reading a UTR), so they're compressed hard. Hero images keep more
// quality. Tune these if output looks poor.
const COMPRESSION_PROFILES = {
  payments: { maxWidth: 1200, quality: 70 }, // UTR must stay legible, nothing more
  avatars: { maxWidth: 400, quality: 80 },
  events: { maxWidth: 1600, quality: 82 },
  posts: { maxWidth: 1600, quality: 82 },
  misc: { maxWidth: 1600, quality: 80 },
};
const DEFAULT_PROFILE = COMPRESSION_PROFILES.misc;

/**
 * Compress + convert an image buffer to WebP.
 * - GIFs pass through untouched (avoid destroying animation).
 * - Only downsizes; never upscales a small image.
 * - If sharp fails for any reason, falls back to the ORIGINAL buffer rather
 *   than failing the upload — a large file beats a broken feature.
 */
const compressImage = async (buffer, mimetype, folder) => {
  // Never touch GIFs — conversion would drop animation.
  if (mimetype === 'image/gif') {
    return { buffer, contentType: 'image/gif', ext: 'gif' };
  }

  const profile = COMPRESSION_PROFILES[folder] || DEFAULT_PROFILE;

  try {
    const output = await sharp(buffer)
      .rotate() // honor EXIF orientation (phone photos are often sideways)
      .resize({
        width: profile.maxWidth,
        withoutEnlargement: true, // don't upscale small images
        fit: 'inside',
      })
      .webp({ quality: profile.quality })
      .toBuffer();

    // Only keep the compressed version if it's actually smaller.
    if (output.length < buffer.length) {
      return { buffer: output, contentType: 'image/webp', ext: 'webp' };
    }
    // Already small/efficient — keep the original.
    return { buffer, contentType: mimetype, ext: EXT_BY_MIME[mimetype] || 'bin' };
  } catch (err) {
    // Corrupt or unusual image — don't fail the user's upload over compression.
    console.error('Image compression failed, uploading original:', err.message);
    return { buffer, contentType: mimetype, ext: EXT_BY_MIME[mimetype] || 'bin' };
  }
};

const EXT_BY_MIME = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export const uploadService = {
  uploadImage: async (file, folder = 'misc') => {
    if (!file || !file.buffer) {
      throw new BadRequestException('No file provided');
    }

    // Compress BEFORE upload — this is what keeps storage costs down.
    const { buffer, contentType, ext } = await compressImage(
      file.buffer,
      file.mimetype,
      folder
    );

    const uniqueFilename = `${folder}/${Date.now()}-${Math.round(
      Math.random() * 1e9
    )}.${ext}`;

    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(uniqueFilename, buffer, {
        contentType,
        upsert: false,
        cacheControl: '3600',
      });

    if (error) {
      throw new AppError('Failed to upload file to storage. Please try again.', 502);
    }

    const { data: publicUrlData } = supabase.storage
      .from(BUCKET_NAME)
      .getPublicUrl(data.path);

    if (!publicUrlData?.publicUrl) {
      throw new AppError('Upload succeeded but no public URL was returned.', 502);
    }

    return publicUrlData.publicUrl;
  },

  /**
   * Best-effort delete of a previously uploaded image, given its public URL.
   * Never throws — cleanup must not break the action that triggered it.
   */
  deleteImageByUrl: async (url) => {
    try {
      if (!url || typeof url !== 'string') return false;

      const markerIndex = url.indexOf(PUBLIC_PATH_MARKER);
      if (markerIndex === -1) return false;

      const objectPath = url.slice(markerIndex + PUBLIC_PATH_MARKER.length);
      if (!objectPath) return false;

      const { error } = await supabase.storage.from(BUCKET_NAME).remove([objectPath]);

      if (error) {
        console.error('Storage cleanup failed for', objectPath, '-', error.message);
        return false;
      }
      return true;
    } catch (err) {
      console.error('Storage cleanup threw unexpectedly:', err);
      return false;
    }
  },
};