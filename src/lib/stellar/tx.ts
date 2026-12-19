import {
  Address,
  BASE_FEE,
  Contract,
  nativeToScVal,
  rpc,
  scValToNative,
  TransactionBuilder,
  xdr,
} from '@stellar/stellar-sdk';

import { config } from '../config';
import { formatAmount } from '../format';

/** Signs a base64 transaction envelope and returns the signed envelope. */
export type Signer = (txXdr: string) => Promise<string>;

export interface TxResult<T = unknown> {
  hash: string;
  value: T;
}

const server = () =>
  new rpc.Server(config.rpcUrl, { allowHttp: config.rpcUrl.startsWith('http:') });

/**
 * Builds a contract call, simulates it to get the footprint and fee, asks the
 * wallet to sign, submits it and waits until the ledger includes it.
 */
export async function invokeContract<T = unknown>(
  contractId: string,
  source: string,
  method: string,
  args: xdr.ScVal[],
  sign: Signer,
  onStatus?: (
    status: 'signing' | 'submitting' | 'confirming' | { phase: 'prepared'; fee: string },
  ) => void,
): Promise<TxResult<T>> {
  const rpcServer = server();
  const account = await rpcServer.getAccount(source);
  const built = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: config.networkPassphrase,
  })
    .addOperation(new Contract(contractId).call(method, ...args))
    .setTimeout(120)
    .build();

  const prepared = await rpcServer.prepareTransaction(built);
  // #145: Report the prepared fee before asking the wallet to sign
  const fee = formatAmount(prepared.fee, { symbol: false, maxFraction: 7 });
  onStatus?.({ phase: 'prepared', fee });
  onStatus?.('signing');
  const signed = await sign(prepared.toXDR());

  onStatus?.('submitting');
  const sent = await rpcServer.sendTransaction(
    TransactionBuilder.fromXDR(signed, config.networkPassphrase),
  );
  if (sent.status === 'ERROR') {
    throw new Error(`The network rejected transaction ${sent.hash}. Please try again.`);
  }

  onStatus?.('confirming');
  const final = await waitForResult(rpcServer, sent.hash);
  if (final.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new Error(`Transaction ${sent.hash} failed with status ${final.status}`);
  }
  const value = final.returnValue ? (scValToNative(final.returnValue) as T) : (undefined as T);
  return { hash: sent.hash, value };
}

export function invoke<T = unknown>(
  source: string,
  method: string,
  args: xdr.ScVal[],
  sign: Signer,
  onStatus?: (
    status: 'signing' | 'submitting' | 'confirming' | { phase: 'prepared'; fee: string },
  ) => void,
): Promise<TxResult<T>> {
  return invokeContract<T>(config.contractId, source, method, args, sign, onStatus);
}

/**
 * Polls until the transaction leaves NOT_FOUND. Network errors are retried:
 * once submitted, a transaction must not be reported as failed because of a
 * dropped request.
 */
async function waitForResult(rpcServer: rpc.Server, hash: string, attempts = 40) {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await rpcServer.getTransaction(hash);
      if (res.status !== rpc.Api.GetTransactionStatus.NOT_FOUND) return res;
    } catch (err) {
      lastError = err;
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error(
    `Transaction ${hash} was submitted but not confirmed yet. Check the explorer before retrying.${
      lastError ? ` (${String(lastError)})` : ''
    }`,
  );
}

const addr = (a: string) => new Address(a).toScVal();
const u32 = (n: number) => nativeToScVal(n, { type: 'u32' });
const u64 = (n: bigint | string | number) => nativeToScVal(BigInt(n), { type: 'u64' });
const i128 = (n: bigint | string) => nativeToScVal(BigInt(n), { type: 'i128' });
const str = (s: string) => nativeToScVal(s, { type: 'string' });

export type Status = Parameters<NonNullable<Parameters<typeof invoke>[4]>>[0];

/** Typed wrappers for each contract entry point the app uses. */
export const aidline = {
  donate: (
    donor: string,
    campaignId: string,
    amount: bigint,
    sign: Signer,
    on?: (s: Status) => void,
  ) => invoke(donor, 'donate', [addr(donor), u64(campaignId), i128(amount)], sign, on),

  /** Approves the Aidline contract to pull up to `amount` tokens for pledges. */
  approveToken: async (donor: string, amount: bigint, sign: Signer, on?: (s: Status) => void) => {
    const latest = await server().getLatestLedger();
    // ~30 days on Stellar (~5s per ledger)
    const expirationLedger = latest.sequence + 518_400;
    return invokeContract(
      config.tokenId,
      donor,
      'approve',
      [addr(donor), addr(config.contractId), i128(amount), u32(expirationLedger)],
      sign,
      on,
    );
  },

  /** Creates a pledge whose funds are pulled proportionally as milestones are approved. */
  createPledge: (
    donor: string,
    campaignId: string,
    pledgedAmount: bigint,
    sign: Signer,
    on?: (s: Status) => void,
  ) =>
    invoke<bigint>(
      donor,
      'create_pledge',
      [addr(donor), u64(campaignId), i128(pledgedAmount)],
      sign,
      on,
    ),

  /** Cancels an active pledge so no further milestones pull from it. */
  cancelPledge: (
    donor: string,
    pledgeId: string | bigint,
    sign: Signer,
    on?: (s: Status) => void,
  ) => invoke(donor, 'cancel_pledge', [addr(donor), u64(pledgeId)], sign, on),

  refund: (donor: string, campaignId: string, sign: Signer, on?: (s: Status) => void) =>
    invoke<bigint>(donor, 'refund', [addr(donor), u64(campaignId)], sign, on),

  approveMilestone: (
    verifier: string,
    campaignId: string,
    proofUri: string,
    sign: Signer,
    on?: (s: Status) => void,
  ) => invoke<bigint>(verifier, 'approve_milestone', [u64(campaignId), str(proofUri)], sign, on),

  /** Adds the donor's vote, weighted by what they gave, to cancel a campaign.
   * Returns true when this vote reaches the quorum and cancels it. */
  voteCancel: (donor: string, campaignId: string, sign: Signer, on?: (s: Status) => void) =>
    invoke<boolean>(donor, 'vote_cancel', [addr(donor), u64(campaignId)], sign, on),

  withdrawCancelVote: (donor: string, campaignId: string, sign: Signer, on?: (s: Status) => void) =>
    invoke(donor, 'withdraw_cancel_vote', [addr(donor), u64(campaignId)], sign, on),

  /** Cancels a campaign whose cancel votes already meet the quorum. Anyone may call it. */
  executeVoteCancel: (
    caller: string,
    campaignId: string,
    sign: Signer,
    on?: (s: Status) => void,
  ) => invoke(caller, 'execute_vote_cancel', [u64(campaignId)], sign, on),

  cancelCampaign: (caller: string, campaignId: string, sign: Signer, on?: (s: Status) => void) =>
    invoke(caller, 'cancel_campaign', [addr(caller), u64(campaignId)], sign, on),

  createCampaign: (
    p: {
      creator: string;
      beneficiary: string;
      verifier: string;
      kind: 'emergency' | 'climate';
      metadataUri: string;
      deadline: Date;
      milestones: bigint[];
    },
    sign: Signer,
    on?: (s: Status) => void,
  ) =>
    invoke<bigint>(
      p.creator,
      'create_campaign',
      [
        addr(p.creator),
        addr(p.beneficiary),
        addr(p.verifier),
        // Unit enum variants are encoded as a vector holding the variant name.
        xdr.ScVal.scvVec([xdr.ScVal.scvSymbol(p.kind === 'emergency' ? 'Emergency' : 'Climate')]),
        str(p.metadataUri),
        u64(Math.floor(p.deadline.getTime() / 1000)),
        nativeToScVal(p.milestones.map((m) => nativeToScVal(m, { type: 'i128' }))),
      ],
      sign,
      on,
    ),

  /** Creates a campaign with a minimum donation floor and returns its ID. */
  createCampaignMinDonation: (
    p: {
      creator: string;
      beneficiary: string;
      verifier: string;
      token?: string;
      kind: 'emergency' | 'climate';
      metadataUri: string;
      deadline: Date;
      milestones: bigint[];
      minDonation: bigint;
    },
    sign: Signer,
    on?: (s: Status) => void,
  ) =>
    invoke<bigint>(
      p.creator,
      'create_campaign_min_donation',
      [
        addr(p.creator),
        addr(p.beneficiary),
        addr(p.verifier),
        addr(p.token ?? config.tokenId),
        xdr.ScVal.scvVec([xdr.ScVal.scvSymbol(p.kind === 'emergency' ? 'Emergency' : 'Climate')]),
        str(p.metadataUri),
        u64(Math.floor(p.deadline.getTime() / 1000)),
        nativeToScVal(p.milestones.map((m) => nativeToScVal(m, { type: 'i128' }))),
        i128(p.minDonation),
      ],
      sign,
      on,
    ),

  addVerifier: (admin: string, verifier: string, sign: Signer, on?: (s: Status) => void) =>
    invoke(admin, 'add_verifier', [addr(verifier)], sign, on),

  /** Deactivates a verifier. Their open campaigns freeze until reassigned or cancelled. */
  removeVerifier: (admin: string, verifier: string, sign: Signer, on?: (s: Status) => void) =>
    invoke(admin, 'remove_verifier', [addr(verifier)], sign, on),

  /** Moves an open campaign to another registered verifier. */
  reassignVerifier: (
    admin: string,
    campaignId: string,
    newVerifier: string,
    sign: Signer,
    on?: (s: Status) => void,
  ) => invoke(admin, 'reassign_verifier', [u64(campaignId), addr(newVerifier)], sign, on),

  /** Posts a bond and registers `verifier` without waiting for admin approval. */
  registerWithBond: (
    verifier: string,
    bondAmount: bigint,
    sign: Signer,
    on?: (s: Status) => void,
  ) => invoke(verifier, 'register_with_bond', [addr(verifier), i128(bondAmount)], sign, on),

  /** Deregisters a verifier and starts the bond withdrawal delay countdown. */
  deregisterVerifier: (caller: string, verifier: string, sign: Signer, on?: (s: Status) => void) =>
    invoke(caller, 'deregister_verifier', [addr(caller), addr(verifier)], sign, on),

  /** Withdraws a deregistered verifier's remaining bond after the delay has elapsed. */
  withdrawBond: (verifier: string, sign: Signer, on?: (s: Status) => void) =>
    invoke<bigint>(verifier, 'withdraw_bond', [addr(verifier)], sign, on),

  /** Creates a campaign with per-milestone due dates and returns its ID. */
  createCampaignWithDueDates: (
    p: {
      creator: string;
      beneficiary: string;
      verifier: string;
      token?: string;
      kind: 'emergency' | 'climate';
      metadataUri: string;
      deadline: Date;
      milestones: bigint[];
      milestoneDueDates: Date[];
    },
    sign: Signer,
    on?: (s: Status) => void,
  ) =>
    invoke<bigint>(
      p.creator,
      'create_campaign_with_due_dates',
      [
        addr(p.creator),
        addr(p.beneficiary),
        addr(p.verifier),
        addr(p.token ?? config.tokenId),
        xdr.ScVal.scvVec([xdr.ScVal.scvSymbol(p.kind === 'emergency' ? 'Emergency' : 'Climate')]),
        str(p.metadataUri),
        u64(Math.floor(p.deadline.getTime() / 1000)),
        nativeToScVal(p.milestones.map((m) => nativeToScVal(m, { type: 'i128' }))),
        nativeToScVal(p.milestoneDueDates.map((d) => u64(Math.floor(d.getTime() / 1000)))),
      ],
      sign,
      on,
    ),

  /** Deposits upfront funds into a sponsor matching pool for a campaign. */
  depositSponsorPool: (
    p: {
      sponsor: string;
      campaignId: string;
      ratioBps: number;
      cap: bigint;
      amount: bigint;
    },
    sign: Signer,
    on?: (s: Status) => void,
  ) =>
    invoke(
      p.sponsor,
      'deposit_sponsor_pool',
      [addr(p.sponsor), u64(p.campaignId), u32(p.ratioBps), i128(p.cap), i128(p.amount)],
      sign,
      on,
    ),

  /** Returns a sponsor's unused matching pool balance after the campaign ends. */
  returnSponsorPool: (
    sponsor: string,
    campaignId: string,
    sign: Signer,
    on?: (s: Status) => void,
  ) => invoke<bigint>(sponsor, 'return_sponsor_pool', [addr(sponsor), u64(campaignId)], sign, on),
};
