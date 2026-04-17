import { BoltIcon } from '@heroicons/react/24/outline';

import type { MeResponse } from '../../types';
import type { TimeMode } from '../../lib/time';
import { formatTimeShort } from '../../lib/time';

export function EnergyPanel({
  player,
  readyToHit,
  now,
  timeMode
}: {
  player?: MeResponse['player'];
  readyToHit: boolean;
  now: number;
  timeMode: TimeMode;
}) {
  const current = player?.energy.current ?? 0;
  const max = player?.energy.maximum ?? 100;
  const pct = Math.min((current / max) * 100, 100);

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-400">Energy</p>
          <p className="mt-1 text-2xl font-semibold text-white">
            {current}/{max}
          </p>
        </div>
        <div
          className={`flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${
            readyToHit ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-300'
          }`}
        >
          <BoltIcon className="h-4 w-4" />
          {readyToHit ? 'Ready to hit' : 'Charging'}
        </div>
      </div>
      <div className="mt-6 h-2 rounded-full bg-slate-800">
        <div className="h-2 rounded-full bg-sky-500 transition-all" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 text-xs text-slate-300">
        <div>
          <p className="text-slate-400">Strength</p>
          <p className="font-medium text-white">{player?.strength?.toLocaleString() ?? '—'}</p>
        </div>
        <div>
          <p className="text-slate-400">Speed</p>
          <p className="font-medium text-white">{player?.speed?.toLocaleString() ?? '—'}</p>
        </div>
        <div>
          <p className="text-slate-400">Defense</p>
          <p className="font-medium text-white">{player?.defense?.toLocaleString() ?? '—'}</p>
        </div>
        <div>
          <p className="text-slate-400">Dexterity</p>
          <p className="font-medium text-white">{player?.dexterity?.toLocaleString() ?? '—'}</p>
        </div>
      </div>
      <p className="mt-4 text-xs text-slate-500">Updated {formatTimeShort(now, timeMode)}</p>
    </div>
  );
}
