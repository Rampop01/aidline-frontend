import { api, ApiError, rateLimitWaitMessage } from './api';

export type CoverUploadResult =
  | { status: 'uploaded'; url: string }
  | { status: 'failed'; message: string; rateLimitSeconds?: number };

/** Statuses that mean the API has no cover upload route yet. */
const UNAVAILABLE_STATUSES = new Set([404, 405, 501]);

export const COVER_UPLOAD_UNAVAILABLE =
  'Photo upload is not available yet. Paste a link to an image below, or continue without a photo and a cover will be drawn from the location.';

export const COVER_UPLOAD_FAILED =
  'The photo could not be uploaded. Try again, paste a link to an image below, or continue without a photo.';

/**
 * Uploads a cover photo and turns every failure into a plain message the form
 * can show next to the image link option, instead of the raw API error.
 */
export async function uploadCoverImage(file: File): Promise<CoverUploadResult> {
  const form = new FormData();
  form.append('file', file);
  try {
    const result = await api.uploadCover(form);
    const url = result.url ?? result.files?.[0]?.url;
    if (!url) return { status: 'failed', message: COVER_UPLOAD_FAILED };
    return { status: 'uploaded', url };
  } catch (err) {
    if (err instanceof ApiError && err.status === 429) {
      const seconds = err.retryAfterSeconds ?? 60;
      return {
        status: 'failed',
        message: rateLimitWaitMessage(seconds),
        rateLimitSeconds: seconds,
      };
    }
    if (err instanceof ApiError && UNAVAILABLE_STATUSES.has(err.status)) {
      return { status: 'failed', message: COVER_UPLOAD_UNAVAILABLE };
    }
    return { status: 'failed', message: COVER_UPLOAD_FAILED };
  }
}
