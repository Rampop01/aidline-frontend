'use client';

import { CampaignCover } from '@/components/campaign/CampaignCover';
import type { CampaignKind } from '@/lib/api';
import { fieldA11y } from '@/lib/formA11y';
import { formatFileSize } from '@/lib/proofUpload';
import { COVER_ACCEPT, COVER_MAX_BYTES, coverCampaign } from '@/lib/startCampaignForm';

import { FieldError } from './FieldError';

export function CoverUpload({
  kind,
  location,
  imageUrl,
  coverPreview,
  uploading,
  uploadError,
  showImageUrlOption,
  errors,
  onChooseCover,
  onImageUrlChange,
}: {
  kind: CampaignKind;
  location: string;
  imageUrl: string;
  coverPreview: string | null;
  uploading: boolean;
  uploadError: string | null;
  showImageUrlOption: boolean;
  errors: Record<string, string>;
  onChooseCover: (file: File | null) => void;
  onImageUrlChange: (value: string) => void;
}) {
  const coverUrl = imageUrl.trim();
  const coverImageUrl = coverPreview ?? coverUrl;
  const previewCampaign = coverCampaign({ kind, location, coverImageUrl });

  return (
    <div>
      <label className="label" htmlFor="cover">
        Cover photo <span className="font-normal text-ink-muted">(optional)</span>
      </label>
      <input
        id="cover"
        type="file"
        accept={COVER_ACCEPT}
        className="block w-full text-sm file:mr-3 file:border file:border-ink file:bg-transparent file:px-3 file:py-1.5 file:text-ink"
        {...fieldA11y('cover', errors, 'cover-hint')}
        onChange={(e) => onChooseCover(e.target.files?.[0] ?? null)}
        disabled={uploading}
      />
      <p className="hint" id="cover-hint">
        JPEG, PNG or WebP, up to {formatFileSize(COVER_MAX_BYTES)}. Without a photo, a cover is
        drawn from the location.
      </p>
      {uploading && (
        <p role="status" className="hint">
          Uploading cover image.
        </p>
      )}
      {uploadError && (
        <p role="alert" className="hint text-danger">
          {uploadError}
        </p>
      )}
      <FieldError field="cover" errors={errors} />
      <div className="mt-3">
        <CampaignCover
          campaign={previewCampaign}
          alt="Cover photo preview"
          className="h-20 w-32 border border-rule"
        />
      </div>
      <details className="mt-3" open={showImageUrlOption || undefined}>
        <summary className="link text-sm">Use an image URL instead</summary>
        <div className="mt-2">
          <label className="sr-only" htmlFor="imageUrl">
            Cover photo URL
          </label>
          <input
            id="imageUrl"
            type="url"
            className="field"
            {...fieldA11y('imageUrl', errors, 'image-hint')}
            value={imageUrl}
            onChange={(e) => onImageUrlChange(e.target.value)}
            placeholder="https://"
          />
          <p className="hint" id="image-hint">
            Use a direct link to an image on https://.
          </p>
          {/^http:/i.test(coverUrl) && (
            <p className="hint text-danger">
              http: links are blocked on secure sites. Use https:// so the image loads for donors.
            </p>
          )}
          <FieldError field="imageUrl" errors={errors} />
        </div>
      </details>
    </div>
  );
}
