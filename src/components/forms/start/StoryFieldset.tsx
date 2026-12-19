'use client';

import { useI18n } from '@/components/i18n/I18nProvider';
import type { CampaignKind } from '@/lib/api';
import { fieldA11y } from '@/lib/formA11y';
import { formatCategory } from '@/lib/format';

import { CharacterCount } from './CharacterCount';
import { CoverUpload } from './CoverUpload';
import { FieldError } from './FieldError';
import { StoryPreview } from './StoryPreview';

export type StoryField =
  'title' | 'summary' | 'location' | 'category' | 'organizer' | 'description';

export function StoryFieldset({
  kind,
  preview,
  onTogglePreview,
  title,
  summary,
  description,
  location,
  category,
  categories,
  organizer,
  imageUrl,
  coverPreview,
  uploading,
  uploadError,
  showImageUrlOption,
  errors,
  onFieldChange,
  onChooseCover,
  onImageUrlChange,
}: {
  kind: CampaignKind;
  preview: boolean;
  onTogglePreview: () => void;
  title: string;
  summary: string;
  description: string;
  location: string;
  category: string;
  categories: string[];
  organizer: string;
  imageUrl: string;
  coverPreview: string | null;
  uploading: boolean;
  uploadError: string | null;
  showImageUrlOption: boolean;
  errors: Record<string, string>;
  onFieldChange: (field: StoryField, value: string) => void;
  onChooseCover: (file: File | null) => void;
  onImageUrlChange: (value: string) => void;
}) {
  const { t } = useI18n();

  return (
    <fieldset className="space-y-5">
      <legend className="kicker">2. The story donors will read</legend>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button type="button" className="btn btn-secondary text-xs" onClick={onTogglePreview}>
          {preview ? 'Edit story' : 'Preview'}
        </button>
      </div>
      <div>
        <label className="label" htmlFor="title">
          Title
        </label>
        <input
          id="title"
          className="field"
          {...fieldA11y('title', errors)}
          value={title}
          onChange={(e) => onFieldChange('title', e.target.value)}
          maxLength={120}
          placeholder="Clean water after flooding in Les Cayes"
        />
        <CharacterCount value={title} max={120} min={5} />
        <FieldError field="title" errors={errors} />
      </div>
      <div>
        <label className="label" htmlFor="summary">
          One line summary
        </label>
        <input
          id="summary"
          className="field"
          {...fieldA11y('summary', errors)}
          value={summary}
          onChange={(e) => onFieldChange('summary', e.target.value)}
          maxLength={280}
        />
        <CharacterCount value={summary} max={280} min={10} />
        <FieldError field="summary" errors={errors} />
      </div>
      <div>
        <label className="label" htmlFor="location">
          Location
        </label>
        <input
          id="location"
          className="field"
          {...fieldA11y('location', errors)}
          value={location}
          onChange={(e) => onFieldChange('location', e.target.value)}
          placeholder="Les Cayes, Haiti"
          maxLength={120}
        />
        <CharacterCount value={location} max={120} min={2} />
        <FieldError field="location" errors={errors} />
      </div>
      {categories.length > 0 && (
        <div>
          <label className="label" htmlFor="category">
            {t('campaign.category')}
          </label>
          <select
            id="category"
            className="field"
            value={category}
            onChange={(e) => onFieldChange('category', e.target.value)}
          >
            <option value="">{t('campaign.categoryNone')}</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {formatCategory(c)}
              </option>
            ))}
          </select>
          <p className="hint">{t('campaign.categoryHint')}</p>
        </div>
      )}
      <div>
        <label className="label" htmlFor="organizer">
          Raised by <span className="font-normal text-ink-muted">(optional)</span>
        </label>
        <input
          id="organizer"
          className="field"
          {...fieldA11y('organizer', errors, 'organizer-hint')}
          value={organizer}
          onChange={(e) => onFieldChange('organizer', e.target.value)}
          placeholder="Haitian community association, Montreal"
          maxLength={120}
        />
        <p className="hint" id="organizer-hint">
          Your group or community abroad. Donors trust campaigns they can place.
        </p>
        <CharacterCount value={organizer} max={120} />
        <FieldError field="organizer" errors={errors} />
      </div>
      <div>
        <label className="label" htmlFor="description">
          What is happening and what the money will do
        </label>
        <textarea
          id="description"
          className="field min-h-40"
          {...fieldA11y('description', errors, 'description-hint')}
          value={description}
          onChange={(e) => onFieldChange('description', e.target.value)}
          maxLength={10000}
        />
        <p className="hint" id="description-hint">
          Leave a blank line between paragraphs.
        </p>
        <FieldError field="description" errors={errors} />
      </div>
      <CoverUpload
        kind={kind}
        location={location}
        imageUrl={imageUrl}
        coverPreview={coverPreview}
        uploading={uploading}
        uploadError={uploadError}
        showImageUrlOption={showImageUrlOption}
        errors={errors}
        onChooseCover={onChooseCover}
        onImageUrlChange={onImageUrlChange}
      />

      {preview ? (
        <StoryPreview
          kind={kind}
          title={title}
          summary={summary}
          description={description}
          location={location}
          organizer={organizer}
          imageUrl={imageUrl}
        />
      ) : null}
    </fieldset>
  );
}
