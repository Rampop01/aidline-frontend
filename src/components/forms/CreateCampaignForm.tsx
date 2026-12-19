'use client';

import Link from 'next/link';

import { useI18n } from '@/components/i18n/I18nProvider';
import type { CampaignKind, Verifier } from '@/lib/api';

import { DraftNotice } from './start/DraftNotice';
import { KindFieldset } from './start/KindFieldset';
import { MilestonesFieldset } from './start/MilestonesFieldset';
import { PeopleFieldset } from './start/PeopleFieldset';
import { StoryFieldset } from './start/StoryFieldset';
import { SubmitBar } from './start/SubmitBar';
import { useStartCampaignForm } from './start/useStartCampaignForm';

export function CreateCampaignForm({
  verifiers,
  verifiersUnavailable = false,
  categories = [],
  initialValues,
}: {
  verifiers: Verifier[];
  verifiersUnavailable?: boolean;
  categories?: string[];
  initialValues?: { kind?: CampaignKind; title?: string; location?: string };
}) {
  const { t } = useI18n();
  const form = useStartCampaignForm({ verifiers, categories, initialValues });

  if (verifiersUnavailable) {
    return (
      <div role="alert" className="border-y border-rule py-6">
        <p className="font-medium">{t('startForm.verifiersErrorTitle')}</p>
        <p className="mt-1.5 text-[0.9375rem] text-ink-muted">
          {t('startForm.verifiersErrorBody')}
        </p>
      </div>
    );
  }

  if (verifiers.length === 0) {
    return (
      <p className="border-y border-rule py-6">
        {t('startForm.noVerifiers')}{' '}
        <Link href="/verifiers" className="link">
          {t('startForm.applyVerifier')}
        </Link>
        .
      </p>
    );
  }

  return (
    <form
      noValidate
      className="space-y-10"
      onSubmit={(e) => {
        e.preventDefault();
        void form.submit();
      }}
    >
      <p role="status" aria-live="polite" className="sr-only">
        {form.announcement}
      </p>

      <DraftNotice
        draftToRestore={form.draftToRestore}
        draftStatus={form.draftStatus}
        onRestore={form.restoreDraft}
        onDiscard={form.discardDraft}
      />

      <KindFieldset kind={form.kind} onKindChange={form.setKind} />

      <StoryFieldset
        kind={form.kind}
        preview={form.preview}
        onTogglePreview={() => form.setPreview((p) => !p)}
        title={form.title}
        summary={form.summary}
        description={form.description}
        location={form.location}
        category={form.category}
        categories={categories}
        organizer={form.organizer}
        imageUrl={form.cover.imageUrl}
        coverPreview={form.cover.coverPreview}
        uploading={form.cover.uploading}
        uploadError={form.cover.uploadError}
        showImageUrlOption={form.cover.showImageUrlOption}
        errors={form.errors}
        onFieldChange={form.changeStoryField}
        onChooseCover={form.cover.chooseCover}
        onImageUrlChange={form.cover.changeImageUrl}
      />

      <MilestonesFieldset
        milestones={form.milestones}
        milestoneDueDates={form.milestoneDueDates}
        errors={form.errors}
        minDate={form.minDate}
        deadline={form.deadline}
        goal={form.goal}
        onMilestoneChange={form.changeMilestone}
        onDueDateChange={form.changeDueDate}
        onRemoveMilestone={form.removeMilestone}
        onAddMilestone={form.addMilestone}
        onDeadlineChange={form.setDeadline}
      />

      <PeopleFieldset
        beneficiary={form.beneficiary}
        onBeneficiaryChange={form.setBeneficiary}
        verifier={form.verifier}
        onVerifierChange={form.setVerifier}
        verifiers={verifiers}
        errors={form.errors}
        address={form.address}
      />

      <SubmitBar
        walletConnected={form.wallet.status === 'connected'}
        busy={form.busy}
        uploading={form.cover.uploading}
        rateLimited={form.cover.rateLimited}
        goal={form.goal}
        formError={form.formError}
        txState={form.txState}
        onConnect={form.connect}
      />
    </form>
  );
}
