import type { useRouter } from 'next/navigation';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';

import {
  api,
  ApiError,
  rateLimitWaitMessage,
  reuseUpload,
  type CachedUpload,
  type CampaignKind,
} from '@/lib/api';
import { clearCampaignDraft } from '@/lib/campaignDraft';
import { errorFieldId, errorSummary } from '@/lib/formA11y';
import { describeError } from '@/lib/stellar/errors';
import { aidline, type Signer } from '@/lib/stellar/tx';
import { collectCampaignErrors } from '@/lib/startCampaignForm';
import type { useTx } from '@/lib/useTx';

type Router = ReturnType<typeof useRouter>;
type RunTx = ReturnType<typeof useTx>['run'];

export interface SubmitCampaignOptions {
  address: string | null;
  uploading: boolean;
  title: string;
  summary: string;
  description: string;
  location: string;
  beneficiary: string;
  verifier: string;
  kind: CampaignKind;
  deadline: string;
  amounts: (bigint | null)[];
  milestoneDueDates: string[];
  coverFile: File | null;
  minDate: string;
  metadata: {
    title: string;
    summary: string;
    description: string;
    location: string;
    category?: string;
    organizer?: string;
    imageUrl?: string;
  };
  metadataKey: string;
  uploadedMetadata: MutableRefObject<CachedUpload<string, null> | null>;
  startRateLimit: (seconds: number) => void;
  setErrors: Dispatch<SetStateAction<Record<string, string>>>;
  setFormError: Dispatch<SetStateAction<string | null>>;
  setAnnouncement: Dispatch<SetStateAction<string>>;
  run: RunTx;
  sign: Signer;
  router: Router;
}

export async function submitCampaign({
  address,
  uploading,
  title,
  summary,
  description,
  location,
  beneficiary,
  verifier,
  kind,
  deadline,
  amounts,
  milestoneDueDates,
  coverFile,
  minDate,
  metadata,
  metadataKey,
  uploadedMetadata,
  startRateLimit,
  setErrors,
  setFormError,
  setAnnouncement,
  run,
  sign,
  router,
}: SubmitCampaignOptions): Promise<void> {
  setFormError(null);
  if (!address || uploading) return;

  const validationErrors = collectCampaignErrors({
    title,
    summary,
    description,
    location,
    beneficiary,
    verifier,
    deadline,
    amounts,
    milestoneDueDates,
    coverFile,
    minDate,
  });
  setErrors(validationErrors);

  const invalidKeys = Object.keys(validationErrors);
  if (invalidKeys.length > 0) {
    setAnnouncement(errorSummary(invalidKeys.length));
    const firstInvalidId = errorFieldId(invalidKeys[0]!);
    requestAnimationFrame(() => document.getElementById(firstInvalidId)?.focus());
    return;
  }

  let metadataUri = reuseUpload(uploadedMetadata.current, metadataKey, null);
  if (!metadataUri) {
    try {
      metadataUri = (await api.createMetadata(metadata)).uri;
      uploadedMetadata.current = { key: metadataKey, input: null, uri: metadataUri };
    } catch (err) {
      if (err instanceof ApiError && err.issues.length) {
        setErrors(Object.fromEntries(err.issues.map((i) => [i.path, i.message])));
      } else if (err instanceof ApiError && err.status === 429) {
        const seconds = err.retryAfterSeconds ?? 60;
        startRateLimit(seconds);
        setFormError(rateLimitWaitMessage(seconds));
      } else {
        setFormError(describeError(err));
      }
      return;
    }
  }

  const hasDueDates = milestoneDueDates.some((d) => d.trim() !== '');
  let createdId: string | null = null;
  const result = await run(
    async (on) => {
      const baseParams = {
        creator: address,
        beneficiary: beneficiary.trim(),
        verifier,
        kind,
        metadataUri,
        // End of the chosen day in UTC.
        deadline: new Date(`${deadline}T23:59:59Z`),
        milestones: amounts as bigint[],
      };
      const r = hasDueDates
        ? await aidline.createCampaignWithDueDates(
            {
              ...baseParams,
              milestoneDueDates: milestoneDueDates.map((d) => new Date(`${d}T23:59:59Z`)),
            },
            sign,
            on,
          )
        : await aidline.createCampaign(baseParams, sign, on);
      createdId = String(r.value);
      return r;
    },
    async () => {
      if (!createdId) return false;
      await api.campaign(createdId);
      return true;
    },
  );
  if (result) {
    clearCampaignDraft();
    router.push(`/campaigns/${String(result.value)}`);
  }
}
