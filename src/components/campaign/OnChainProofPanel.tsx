import { T } from '@/components/i18n/T';
import { config, explorer } from '@/lib/config';
import { formatAmount } from '@/lib/format';

interface Props {
  apiEscrow: bigint;
  onChainEscrow: bigint | null;
}

function absoluteDifference(a: bigint, b: bigint): bigint {
  return a >= b ? a - b : b - a;
}

export function OnChainProofPanel({ apiEscrow, onChainEscrow }: Props) {
  const difference = onChainEscrow === null ? null : absoluteDifference(onChainEscrow, apiEscrow);

  return (
    <section className="border-t border-rule pt-5">
      <p className="kicker">
        <T k="proof.title" />
      </p>
      <dl className="mt-3 space-y-3 text-sm">
        <div>
          <dt className="text-ink-muted">
            <T k="proof.contract" />
          </dt>
          <dd className="mt-1 break-all">
            {config.contractId ? (
              <>
                <span className="figure text-ink">{config.contractId}</span>
                <a
                  href={explorer.contract(config.contractId)}
                  target="_blank"
                  rel="noreferrer"
                  className="link mt-1 inline-block"
                >
                  <T k="proof.viewContract" />
                </a>
              </>
            ) : (
              <span className="text-ink-muted">
                <T k="proof.notConfigured" />
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted">
            <T k="proof.contractEscrow" />
          </dt>
          <dd className="figure mt-1 text-ink">
            {onChainEscrow === null ? <T k="proof.unavailable" /> : formatAmount(onChainEscrow)}
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted">
            <T k="proof.indexerEscrow" />
          </dt>
          <dd className="figure mt-1 text-ink">{formatAmount(apiEscrow)}</dd>
        </div>
      </dl>
      {onChainEscrow === null ? (
        <p role="status" className="mt-3 text-sm text-ink-muted">
          <T k="proof.unreadable" />
        </p>
      ) : difference === 0n ? (
        <p role="status" className="mt-3 text-sm text-ink-soft">
          <T k="proof.matches" />
        </p>
      ) : (
        <p role="status" className="mt-3 text-sm text-danger">
          <T k="proof.mismatch" vars={{ amount: formatAmount(difference) }} />
        </p>
      )}
    </section>
  );
}
