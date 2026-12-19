'use client';

import { useEffect, useRef, useState } from 'react';

import { uploadCoverImage } from '@/lib/coverUpload';
import { coverFileError } from '@/lib/startCampaignForm';

export function useCoverUpload({
  setErrors,
  clearMetadata,
}: {
  setErrors: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  clearMetadata: () => void;
}) {
  const [imageUrl, setImageUrl] = useState('');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  // Once an upload fails, the image link option stays open as the way forward.
  const [showImageUrlOption, setShowImageUrlOption] = useState(false);
  const [rateLimitedUntil, setRateLimitedUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const rateLimited = now < rateLimitedUntil;
  const [uploading, setUploading] = useState(false);
  const coverPreviewRef = useRef<string | null>(null);

  useEffect(
    () => () => {
      if (coverPreviewRef.current) URL.revokeObjectURL(coverPreviewRef.current);
    },
    [],
  );

  useEffect(() => {
    if (!rateLimited) return;
    const delay = Math.max(0, rateLimitedUntil - Date.now()) + 50;
    const timer = window.setTimeout(() => setNow(Date.now()), delay);
    return () => window.clearTimeout(timer);
  }, [rateLimited, rateLimitedUntil]);

  const clearCoverPreview = () => {
    if (coverPreviewRef.current) URL.revokeObjectURL(coverPreviewRef.current);
    coverPreviewRef.current = null;
    setCoverPreview(null);
  };

  const startRateLimit = (seconds: number) => {
    setRateLimitedUntil(Date.now() + seconds * 1000);
  };

  const chooseCover = async (file: File | null) => {
    setUploadError(null);
    clearCoverPreview();
    if (!file) return;
    setCoverFile(file);

    const fileError = coverFileError(file);
    if (fileError) {
      setErrors((current) => ({ ...current, cover: fileError }));
      return;
    }
    setErrors((current) => {
      const next = { ...current };
      delete next.cover;
      return next;
    });

    const previewUrl = URL.createObjectURL(file);
    coverPreviewRef.current = previewUrl;
    setCoverPreview(previewUrl);
    setUploading(true);
    const result = await uploadCoverImage(file);
    setUploading(false);
    if (result.status === 'uploaded') {
      setImageUrl(result.url);
      clearMetadata();
      return;
    }
    // Drop the file that did not upload, so the campaign can still be created
    // with an image link or the drawn cover.
    setCoverFile(null);
    clearCoverPreview();
    if (result.rateLimitSeconds !== undefined) startRateLimit(result.rateLimitSeconds);
    setUploadError(result.message);
    setShowImageUrlOption(true);
  };

  const changeImageUrl = (value: string) => {
    setImageUrl(value);
    setCoverFile(null);
    clearCoverPreview();
    setUploadError(null);
    clearMetadata();
  };

  return {
    imageUrl,
    setImageUrl,
    coverFile,
    coverPreview,
    uploadError,
    showImageUrlOption,
    rateLimited,
    uploading,
    chooseCover,
    changeImageUrl,
    clearCoverPreview,
    startRateLimit,
  };
}
