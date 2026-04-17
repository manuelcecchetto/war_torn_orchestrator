import { ArrowPathIcon } from '@heroicons/react/24/outline';

import type { ChainSnapshot } from '../../types';
import type { TimeMode } from '../../lib/time';
import { formatCountdown, formatIsoTime } from '../../lib/time';

export function ChainOverview({
  chain,
  now,
  timeMode
}: {
  chain?: ChainSnapshot | null;
  now: number;
  timeMode: TimeMode;
}) {
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-400">Current Chain</p>
          <p className="text-3xl font-semibold text-white">{chain?.current ?? 0}</p>
        </div>
        <div className="flex items-center gap-2 rounded-lg bg-slate-800/70 px-3 py-2 text-xs text-slate-300">
          <ArrowPathIcon className="h-4 w-4" />
          <span>{formatIsoTime(chain?.fetchedAt, timeMode, true)}</span>
        </div>
      </div>
      <div className="rounded-lg bg-slate-800/60 p-4">
        <p className="text-xs text-slate-400">Countdown</p>
        <p className="text-lg font-semibold text-white">
          {chain?.end ? formatCountdown(chain.end * 1000, now) : '—'}
        </p>
        <p className="mt-2 text-xs text-slate-400">Modifier x{chain?.modifier ?? 1}</p>
      </div>
    </div>
  );
}
