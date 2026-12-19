import { Account, nativeToScVal, rpc, scValToNative, xdr } from '@stellar/stellar-sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/config', () => ({
  config: {
    rpcUrl: 'https://rpc.example',
    networkPassphrase: 'Test SDF Network ; September 2015',
    contractId: 'CAAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQC526',
    tokenId: 'CABAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAFNSZ',
    tokenDecimals: 7,
    tokenSymbol: 'XLM',
  },
}));

import { aidline, invoke, invokeContract, type Signer, type Status } from '@/lib/stellar/tx';

const account = 'GDWUSKGGFDI4FRXK5EBTRECZSVQSSWJHHJOGH6JWG3AUMFFMQ435DIAG';
const contractId = 'CAAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQC526';
const tokenId = 'CABAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAFNSZ';

const success = (value?: bigint) =>
  ({
    status: rpc.Api.GetTransactionStatus.SUCCESS,
    returnValue: value === undefined ? undefined : nativeToScVal(value, { type: 'i128' }),
  }) as never;

interface BuiltTx {
  operations: {
    func: {
      invokeContract: {
        functionName: { toString(): string };
        args: xdr.ScVal[];
      };
    };
  }[];
}

function setup() {
  vi.spyOn(globalThis, 'setTimeout').mockImplementation(((fn: () => void) => {
    fn();
    return 0 as unknown as ReturnType<typeof setTimeout>;
  }) as typeof setTimeout);
  const getAccount = vi
    .spyOn(rpc.Server.prototype, 'getAccount')
    .mockResolvedValue(new Account(account, '1') as never);
  const prepareTransaction = vi
    .spyOn(rpc.Server.prototype, 'prepareTransaction')
    .mockImplementation(
      async (tx: { toXDR(): string }) => ({ fee: '100', toXDR: () => tx.toXDR() }) as never,
    );
  const sendTransaction = vi
    .spyOn(rpc.Server.prototype, 'sendTransaction')
    .mockResolvedValue({ status: 'SUCCESS', hash: 'abc123' } as never);
  const getTransaction = vi
    .spyOn(rpc.Server.prototype, 'getTransaction')
    .mockResolvedValue(success(42n));
  const getLatestLedger = vi
    .spyOn(rpc.Server.prototype, 'getLatestLedger')
    .mockResolvedValue({ sequence: 1000 } as never);
  return { getAccount, prepareTransaction, sendTransaction, getTransaction, getLatestLedger };
}

let mocks: ReturnType<typeof setup>;

beforeEach(() => {
  mocks = setup();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function lastCall() {
  const call = mocks.prepareTransaction.mock.calls.at(-1);
  if (!call) throw new Error('prepareTransaction was not called');
  const built = call[0] as unknown as BuiltTx;
  const operation = built.operations[0]!.func.invokeContract;
  return {
    method: operation.functionName.toString(),
    args: operation.args.map((arg) => scValToNative(arg)),
  };
}

const sign: Signer = vi.fn(async (txXdr: string) => txXdr);

describe('invokeContract', () => {
  it('builds, signs, submits and returns the decoded value', async () => {
    const statuses: Status[] = [];
    const result = await invokeContract(contractId, account, 'balance', [], sign, (s) =>
      statuses.push(s),
    );

    expect(result).toEqual({ hash: 'abc123', value: 42n });
    expect(mocks.getAccount).toHaveBeenCalledWith(account);
    expect(statuses).toEqual([
      { phase: 'prepared', fee: '0.00001' },
      'signing',
      'submitting',
      'confirming',
    ]);
    expect(mocks.sendTransaction).toHaveBeenCalledTimes(1);
    expect(mocks.getTransaction).toHaveBeenCalledWith('abc123');
  });

  it('returns undefined when the transaction has no return value', async () => {
    mocks.getTransaction.mockResolvedValue(success());
    await expect(invokeContract(contractId, account, 'noop', [], sign)).resolves.toEqual({
      hash: 'abc123',
      value: undefined,
    });
  });

  it('works without a status callback', async () => {
    await expect(invoke(account, 'noop', [], sign)).resolves.toEqual({
      hash: 'abc123',
      value: 42n,
    });
  });

  it('throws when the network rejects the transaction', async () => {
    mocks.sendTransaction.mockResolvedValue({ status: 'ERROR', hash: 'bad-hash' } as never);
    await expect(invokeContract(contractId, account, 'noop', [], sign)).rejects.toThrow(
      'The network rejected transaction bad-hash. Please try again.',
    );
    expect(mocks.getTransaction).not.toHaveBeenCalled();
  });

  it('throws when the confirmed transaction failed', async () => {
    mocks.getTransaction.mockResolvedValue({
      status: rpc.Api.GetTransactionStatus.FAILED,
    } as never);
    await expect(invokeContract(contractId, account, 'noop', [], sign)).rejects.toThrow(
      `Transaction abc123 failed with status ${rpc.Api.GetTransactionStatus.FAILED}`,
    );
  });

  it('retries while the transaction is not found yet', async () => {
    mocks.getTransaction
      .mockResolvedValueOnce({ status: rpc.Api.GetTransactionStatus.NOT_FOUND } as never)
      .mockResolvedValueOnce(success(7n));
    await expect(invokeContract(contractId, account, 'noop', [], sign)).resolves.toEqual({
      hash: 'abc123',
      value: 7n,
    });
    expect(mocks.getTransaction).toHaveBeenCalledTimes(2);
  });

  it('retries after a dropped status request', async () => {
    mocks.getTransaction
      .mockRejectedValueOnce(new Error('connection dropped'))
      .mockResolvedValueOnce(success(9n));
    await expect(invokeContract(contractId, account, 'noop', [], sign)).resolves.toEqual({
      hash: 'abc123',
      value: 9n,
    });
    expect(mocks.getTransaction).toHaveBeenCalledTimes(2);
  });

  it('throws after the confirmation attempts run out without an error', async () => {
    mocks.getTransaction.mockResolvedValue({
      status: rpc.Api.GetTransactionStatus.NOT_FOUND,
    } as never);
    await expect(invokeContract(contractId, account, 'noop', [], sign)).rejects.toThrow(
      'Transaction abc123 was submitted but not confirmed yet. Check the explorer before retrying.',
    );
    expect(mocks.getTransaction).toHaveBeenCalledTimes(40);
  });

  it('includes the last network error when confirmation attempts run out', async () => {
    mocks.getTransaction.mockRejectedValue(new Error('rpc down'));
    await expect(invokeContract(contractId, account, 'noop', [], sign)).rejects.toThrow(
      'Transaction abc123 was submitted but not confirmed yet. Check the explorer before retrying. (Error: rpc down)',
    );
  });
});

describe('aidline wrappers', () => {
  const deadline = new Date(1_700_000_000 * 1000);
  const dueDates = [new Date(1_700_000_100 * 1000), new Date(1_700_000_200 * 1000)];
  const campaign = {
    creator: account,
    beneficiary: account,
    verifier: account,
    kind: 'emergency' as const,
    metadataUri: 'ipfs://meta',
    deadline,
    milestones: [100n, 200n],
  };

  it('calls donate with the campaign id and amount', async () => {
    await aidline.donate(account, '7', 500n, sign);
    expect(lastCall()).toEqual({ method: 'donate', args: [account, 7n, 500n] });
  });

  it('approves the token allowance with a ledger expiry', async () => {
    await aidline.approveToken(account, 500n, sign);
    expect(mocks.getLatestLedger).toHaveBeenCalled();
    expect(lastCall()).toEqual({
      method: 'approve',
      args: [account, contractId, 500n, 519400],
    });
  });

  it('runs the pledge wrappers', async () => {
    await aidline.createPledge(account, '7', 900n, sign);
    expect(lastCall()).toEqual({ method: 'create_pledge', args: [account, 7n, 900n] });

    await aidline.cancelPledge(account, '3', sign);
    expect(lastCall()).toEqual({ method: 'cancel_pledge', args: [account, 3n] });
  });

  it('runs refund, milestone and cancel wrappers', async () => {
    await aidline.refund(account, '7', sign);
    expect(lastCall()).toEqual({ method: 'refund', args: [account, 7n] });

    await aidline.approveMilestone(account, '7', 'ipfs://proof', sign);
    expect(lastCall()).toEqual({ method: 'approve_milestone', args: [7n, 'ipfs://proof'] });

    await aidline.cancelCampaign(account, '7', sign);
    expect(lastCall()).toEqual({ method: 'cancel_campaign', args: [account, 7n] });
  });

  it('creates campaigns with and without a minimum donation', async () => {
    await aidline.createCampaign(campaign, sign);
    expect(lastCall()).toEqual({
      method: 'create_campaign',
      args: [account, account, account, ['Emergency'], 'ipfs://meta', 1_700_000_000n, [100n, 200n]],
    });

    await aidline.createCampaignMinDonation({ ...campaign, minDonation: 50n }, sign);
    expect(lastCall()).toEqual({
      method: 'create_campaign_min_donation',
      args: [
        account,
        account,
        account,
        tokenId,
        ['Emergency'],
        'ipfs://meta',
        1_700_000_000n,
        [100n, 200n],
        50n,
      ],
    });
  });

  it('creates a campaign with per-milestone due dates', async () => {
    await aidline.createCampaignWithDueDates(
      { ...campaign, kind: 'climate', milestoneDueDates: dueDates },
      sign,
    );
    expect(lastCall()).toEqual({
      method: 'create_campaign_with_due_dates',
      args: [
        account,
        account,
        account,
        tokenId,
        ['Climate'],
        'ipfs://meta',
        1_700_000_000n,
        [100n, 200n],
        [1_700_000_100n, 1_700_000_200n],
      ],
    });
  });

  it('runs the verifier administration wrappers', async () => {
    await aidline.addVerifier(account, account, sign);
    expect(lastCall()).toEqual({ method: 'add_verifier', args: [account] });

    await aidline.removeVerifier(account, account, sign);
    expect(lastCall()).toEqual({ method: 'remove_verifier', args: [account] });

    await aidline.reassignVerifier(account, '7', account, sign);
    expect(lastCall()).toEqual({ method: 'reassign_verifier', args: [7n, account] });
  });

  it('runs the verifier bond wrappers', async () => {
    await aidline.registerWithBond(account, 1000n, sign);
    expect(lastCall()).toEqual({
      method: 'register_with_bond',
      args: [account, 1000n],
    });

    await aidline.deregisterVerifier(account, account, sign);
    expect(lastCall()).toEqual({
      method: 'deregister_verifier',
      args: [account, account],
    });

    await aidline.withdrawBond(account, sign);
    expect(lastCall()).toEqual({ method: 'withdraw_bond', args: [account] });
  });

  it('runs the sponsor pool wrappers', async () => {
    await aidline.depositSponsorPool(
      { sponsor: account, campaignId: '7', ratioBps: 500, cap: 10_000n, amount: 2000n },
      sign,
    );
    expect(lastCall()).toEqual({
      method: 'deposit_sponsor_pool',
      args: [account, 7n, 500, 10_000n, 2000n],
    });

    await aidline.returnSponsorPool(account, '7', sign);
    expect(lastCall()).toEqual({
      method: 'return_sponsor_pool',
      args: [account, 7n],
    });
  });
});
