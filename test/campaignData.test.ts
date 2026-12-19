import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { api, ApiError, type CampaignDetail } from '@/lib/api';
import { getCampaign } from '@/lib/campaignData';

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, api: { ...actual.api, campaign: vi.fn() } };
});

const campaign: CampaignDetail = {
  id: '17',
  kind: 'emergency',
  status: 'active',
  creator: 'GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7',
  beneficiary: 'GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7',
  verifier: 'GDWUSKGGFDI4FRXK5EBTRECZSVQSSWJHHJOGH6JWG3AUMFFMQ435DIAG',
  goal: '10000000000',
  raised: '4000000000',
  released: '1000000000',
  milestones: [],
  milestonesReleased: 0,
  deadline: '2027-01-01T00:00:00Z',
  metadataUri: '',
  createdAt: '2026-12-01T00:00:00Z',
  donorCount: 4,
  metadata: {
    title: 'Water supply repairs',
    summary: 'Repair the community water supply.',
    location: 'Lagos',
    organizer: null,
    category: null,
    imageUrl: null,
  },
};

// Exercise the actual exported loader, keeping React's cache wrapper intact.
// Server-render cache deduplication belongs to React; these tests cover this
// module's request forwarding and propagation of failures to its callers.
describe('getCampaign', () => {
  beforeEach(() => {
    vi.mocked(api.campaign).mockReset();
    vi.stubGlobal(
      'fetch',
      vi.fn(() => {
        throw new Error('Unexpected fetch');
      }),
    );
  });

  afterEach(() => {
    expect(fetch).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('returns the exact API promise and campaign data', async () => {
    const response = Promise.resolve(campaign);
    vi.mocked(api.campaign).mockReturnValue(response);

    const result = getCampaign('17');

    expect(result).toBe(response);
    await expect(result).resolves.toBe(campaign);
    expect(api.campaign).toHaveBeenCalledExactlyOnceWith('17');
  });

  it.each(['1', '42', '9007199254740993'])('forwards campaign ID %s unchanged', async (id) => {
    const detail = { ...campaign, id };
    vi.mocked(api.campaign).mockResolvedValue(detail);

    await expect(getCampaign(id)).resolves.toBe(detail);

    expect(api.campaign).toHaveBeenCalledExactlyOnceWith(id);
  });

  it('keeps a pending read pending until the API resolves it', async () => {
    let resolve!: (value: CampaignDetail) => void;
    const pending = new Promise<CampaignDetail>((done) => {
      resolve = done;
    });
    vi.mocked(api.campaign).mockReturnValue(pending);

    const result = getCampaign('17');
    expect(result).toBe(pending);
    expect(api.campaign).toHaveBeenCalledExactlyOnceWith('17');

    resolve(campaign);
    await expect(result).resolves.toBe(campaign);
  });

  it.each([
    ['not found', new ApiError(404, 'Campaign not found')],
    ['server failure', new ApiError(503, 'API unavailable')],
    ['network failure', new TypeError('Failed to fetch')],
    ['timeout', new DOMException('Read timed out', 'TimeoutError')],
  ])('propagates a %s rejection unchanged', async (_, error) => {
    vi.mocked(api.campaign).mockRejectedValue(error);

    await expect(getCampaign('17')).rejects.toBe(error);

    expect(api.campaign).toHaveBeenCalledExactlyOnceWith('17');
  });

  it('propagates synchronous API exceptions instead of hiding them', () => {
    const error = new Error('API client failed before returning a promise');
    vi.mocked(api.campaign).mockImplementation(() => {
      throw error;
    });

    expect(() => getCampaign('17')).toThrow(error);
    expect(api.campaign).toHaveBeenCalledExactlyOnceWith('17');
  });
});
