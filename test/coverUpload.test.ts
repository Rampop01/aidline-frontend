import { afterEach, describe, expect, it, vi } from 'vitest';

import { config } from '@/lib/config';
import { COVER_UPLOAD_FAILED, COVER_UPLOAD_UNAVAILABLE, uploadCoverImage } from '@/lib/coverUpload';

function respond(status: number, body: unknown, headers: Record<string, string> = {}) {
  const fetchMock = vi.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    statusText: `status ${status}`,
    headers: { get: (name: string) => headers[name] ?? null },
    json: async () => body,
  }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const photo = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'cover.png', {
  type: 'image/png',
});

afterEach(() => vi.unstubAllGlobals());

describe('uploadCoverImage', () => {
  it('posts the file to /covers and returns its URL', async () => {
    const fetchMock = respond(201, { url: 'https://cdn.example/covers/a.png' });

    await expect(uploadCoverImage(photo)).resolves.toEqual({
      status: 'uploaded',
      url: 'https://cdn.example/covers/a.png',
    });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${config.apiUrl}/covers`);
    expect(init.method).toBe('POST');
    expect((init.body as FormData).get('file')).toBeInstanceOf(File);
  });

  it('accepts the URL of the first stored file', async () => {
    respond(201, { files: [{ url: 'https://cdn.example/covers/b.png' }] });
    await expect(uploadCoverImage(photo)).resolves.toEqual({
      status: 'uploaded',
      url: 'https://cdn.example/covers/b.png',
    });
  });

  it('says plainly that upload is unavailable when the endpoint does not exist', async () => {
    respond(404, { message: 'Route POST:/covers not found', error: 'Not Found' });

    const result = await uploadCoverImage(photo);

    expect(result).toEqual({ status: 'failed', message: COVER_UPLOAD_UNAVAILABLE });
    expect(JSON.stringify(result)).not.toContain('Route POST:/covers');
  });

  it('keeps the wait time when uploads are rate limited', async () => {
    respond(429, {}, { 'Retry-After': '12' });
    await expect(uploadCoverImage(photo)).resolves.toEqual({
      status: 'failed',
      message: 'Too many requests. Try again in 12 seconds.',
      rateLimitSeconds: 12,
    });
  });

  it('gives a plain message for a server error, a network error or a missing URL', async () => {
    respond(500, { message: 'ENOSPC: no space left on device' });
    await expect(uploadCoverImage(photo)).resolves.toEqual({
      status: 'failed',
      message: COVER_UPLOAD_FAILED,
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('fetch failed');
      }),
    );
    await expect(uploadCoverImage(photo)).resolves.toEqual({
      status: 'failed',
      message: COVER_UPLOAD_FAILED,
    });

    respond(201, {});
    await expect(uploadCoverImage(photo)).resolves.toEqual({
      status: 'failed',
      message: COVER_UPLOAD_FAILED,
    });
  });
});
