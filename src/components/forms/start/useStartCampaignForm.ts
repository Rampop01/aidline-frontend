'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';

import { useWallet } from '@/components/wallet/WalletProvider';
import type { CachedUpload, CampaignKind, Verifier } from '@/lib/api';
import { clearCampaignDraft } from '@/lib/campaignDraft';
import { defaultDeadline, minimumDeadline } from '@/lib/deadline';
import { campaignMetadata, milestoneGoal, parsedMilestones } from '@/lib/startCampaignForm';
import { useTx } from '@/lib/useTx';

import type { StoryField } from './StoryFieldset';
import { submitCampaign } from './submitCampaign';
import { useCampaignDraft } from './useCampaignDraft';
import { useCoverUpload } from './useCoverUpload';

export function useStartCampaignForm({
  verifiers,
  categories = [],
  initialValues,
}: {
  verifiers: Verifier[];
  categories?: string[];
  initialValues?: { kind?: CampaignKind; title?: string; location?: string };
}) {
  const router = useRouter();
  const { address, state: wallet, connect, sign } = useWallet();
  const { state, run, busy } = useTx();

  const [kind, setKind] = useState<CampaignKind>(initialValues?.kind ?? 'emergency');
  const [title, setTitle] = useState(initialValues?.title ?? '');
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState(initialValues?.location ?? '');
  const [category, setCategory] = useState('');
  const [organizer, setOrganizer] = useState('');
  const [preview, setPreview] = useState(false);
  // null until edited, so it follows the connected wallet by default.
  const [beneficiaryInput, setBeneficiary] = useState<string | null>(null);
  const [verifier, setVerifier] = useState(verifiers[0]?.address ?? '');
  const [minDate] = useState(() => minimumDeadline());
  const [deadline, setDeadline] = useState(() => defaultDeadline());
  const [milestones, setMilestones] = useState(['', '']);
  const [milestoneDueDates, setMilestoneDueDates] = useState(['', '']);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const uploadedMetadata = useRef<CachedUpload<string, null> | null>(null);

  const clearMetadata = () => {
    uploadedMetadata.current = null;
  };

  const cover = useCoverUpload({ setErrors, clearMetadata });
  const { draftToRestore, setDraftToRestore, draftStatus, setDraftStatus } = useCampaignDraft({
    kind,
    title,
    summary,
    description,
    location,
    category,
    organizer,
    imageUrl: cover.imageUrl,
    beneficiaryInput,
    verifier,
    deadline,
    milestones,
    milestoneDueDates,
  });

  const beneficiary = beneficiaryInput ?? address ?? '';
  const metadata = campaignMetadata({
    title,
    summary,
    description,
    location,
    category,
    organizer,
    imageUrl: cover.imageUrl,
  });
  const metadataKey = JSON.stringify(metadata);
  const amounts = parsedMilestones(milestones);
  const goal = milestoneGoal(amounts);

  const restoreDraft = () => {
    if (!draftToRestore) return;
    const draft = draftToRestore;
    setKind(draft.kind);
    setTitle(draft.title);
    setSummary(draft.summary);
    setDescription(draft.description);
    setLocation(draft.location);
    setCategory(categories.includes(draft.category) ? draft.category : '');
    setOrganizer(draft.organizer);
    cover.setImageUrl(draft.imageUrl);
    setBeneficiary(draft.beneficiaryInput);
    setVerifier(
      verifiers.some((item) => item.address === draft.verifier)
        ? draft.verifier
        : (verifiers[0]?.address ?? ''),
    );
    setDeadline(draft.deadline);
    setMilestones(draft.milestones);
    setMilestoneDueDates(draft.milestoneDueDates);
    clearMetadata();
    setDraftToRestore(null);
    setDraftStatus('restored');
    setAnnouncement('Campaign draft restored.');
  };

  const discardDraft = () => {
    clearCampaignDraft();
    setDraftToRestore(null);
    setDraftStatus('idle');
    setAnnouncement('Saved campaign draft discarded.');
  };

  const changeStoryField = (field: StoryField, value: string) => {
    if (field === 'title') setTitle(value);
    else if (field === 'summary') setSummary(value);
    else if (field === 'location') setLocation(value);
    else if (field === 'category') setCategory(value);
    else if (field === 'organizer') setOrganizer(value);
    else setDescription(value);
    clearMetadata();
  };

  const changeMilestone = (index: number, value: string) =>
    setMilestones((ms) => ms.map((x, j) => (j === index ? value : x)));
  const changeDueDate = (index: number, value: string) =>
    setMilestoneDueDates((ds) => ds.map((x, j) => (j === index ? value : x)));
  const removeMilestone = (index: number) => {
    setMilestones((ms) => ms.filter((_, j) => j !== index));
    setMilestoneDueDates((ds) => ds.filter((_, j) => j !== index));
  };
  const addMilestone = () => {
    setMilestones((ms) => [...ms, '']);
    setMilestoneDueDates((ds) => [...ds, '']);
  };

  const submit = () =>
    submitCampaign({
      address,
      uploading: cover.uploading,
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
      coverFile: cover.coverFile,
      minDate,
      metadata,
      metadataKey,
      uploadedMetadata,
      startRateLimit: cover.startRateLimit,
      setErrors,
      setFormError,
      setAnnouncement,
      run,
      sign,
      router,
    });

  return {
    address,
    wallet,
    connect,
    txState: state,
    busy,
    kind,
    setKind,
    title,
    summary,
    description,
    location,
    category,
    organizer,
    preview,
    setPreview,
    beneficiary,
    setBeneficiary,
    verifier,
    setVerifier,
    minDate,
    deadline,
    setDeadline,
    milestones,
    milestoneDueDates,
    errors,
    formError,
    announcement,
    goal,
    cover,
    draftToRestore,
    draftStatus,
    restoreDraft,
    discardDraft,
    changeStoryField,
    changeMilestone,
    changeDueDate,
    removeMilestone,
    addMilestone,
    submit,
  };
}
