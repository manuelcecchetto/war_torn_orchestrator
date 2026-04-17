import {
  ArrowTrendingUpIcon,
  BoltIcon,
  ChartBarIcon,
  FireIcon,
  FlagIcon,
  GlobeAltIcon,
  ShieldCheckIcon,
  SparklesIcon,
  UsersIcon
} from '@heroicons/react/24/outline';

import type { AttacksSnapshot } from '../../types';
import type { TimeMode } from '../../lib/time';
import { formatCompactTime } from '../../lib/time';

const modifierConfig: Record<
  string,
  {
    label: string;
    icon: typeof ArrowTrendingUpIcon;
    color: string;
  }
> = {
  fair_fight: { label: 'Fair fight', icon: ChartBarIcon, color: 'text-sky-400' },
  war: { label: 'War', icon: FlagIcon, color: 'text-orange-400' },
  retaliation: { label: 'Retaliation', icon: ShieldCheckIcon, color: 'text-emerald-400' },
  group_attack: { label: 'Group attack', icon: UsersIcon, color: 'text-purple-400' },
  overseas: { label: 'Overseas', icon: GlobeAltIcon, color: 'text-cyan-400' },
  chain_bonus: { label: 'Chain bonus', icon: BoltIcon, color: 'text-yellow-300' },
  warlord: { label: 'Warlord', icon: FireIcon, color: 'text-red-400' },
  natural_enemy: { label: 'Natural Enemy', icon: SparklesIcon, color: 'text-amber-300' }
};

export function AttacksTable({ attacks, timeMode }: { attacks?: AttacksSnapshot | null; timeMode: TimeMode }) {
  if (!attacks || attacks.attacks.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/40 p-6 text-center text-sm text-slate-400">
        No recent attacks tracked yet.
      </div>
    );
  }

  const resolvedRows = attacks.attacks.map((attack) => {
    const respectGain =
      typeof attack.rankedWar === 'number' || typeof attack.respectGain === 'number'
        ? attack.respectGain ?? attack.respect
        : attack.respect;
    const respectLoss = attack.respectLoss ?? 0;
    const delta = respectGain ? respectGain : respectLoss ? -respectLoss : undefined;
    const deltaPositive =
      (attack.attackerFactionName ?? '').toLowerCase() === 'tesseract' || attack.attackerFaction === 53940;
    const finalDelta = deltaPositive ? delta ?? 0 : delta ? -Math.abs(delta) : delta;
    return {
      ...attack,
      delta: finalDelta
    };
  });

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/60">
      <table className="min-w-full divide-y divide-slate-800 text-sm text-slate-200">
        <thead className="bg-slate-900/70 text-xs uppercase tracking-wide text-slate-400">
          <tr>
            <th className="px-4 py-3 text-left">Time</th>
            <th className="px-4 py-3 text-left">Attacker</th>
            <th className="px-4 py-3 text-left">Defender</th>
            <th className="px-4 py-3 text-left">Chain</th>
            <th className="px-4 py-3 text-left">Respect</th>
            <th className="px-4 py-3 text-left">Modifiers</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800">
          {resolvedRows.map((attack) => {
            const attackerIsFriendly =
              attack.attackerFactionName?.toLowerCase() === 'tesseract' || attack.attackerFaction === 53940;
            const respect = attack.delta ?? 0;
            const respectClass =
              respect > 0 ? 'text-emerald-300' : respect < 0 ? 'text-rose-400' : 'text-slate-400';
            const rowBg = attackerIsFriendly
              ? 'hover:bg-emerald-500/5'
              : 'hover:bg-gradient-to-r hover:from-rose-500/10 hover:via-red-500/5 hover:to-transparent';
            return (
              <tr key={attack.id} className={rowBg}>
                <td className="px-4 py-3 text-slate-300">{formatCompactTime(attack.timestampStarted, timeMode)}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-col">
                    <span className="font-medium text-white">{attack.attackerName ?? 'Unknown'}</span>
                    <span className="text-xs text-slate-500">{attack.attackerFactionName ?? '—'}</span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-col">
                    <span className="font-medium text-white">{attack.defenderName ?? 'Unknown'}</span>
                    <span className="text-xs text-slate-500">{attack.defenderFactionName ?? '—'}</span>
                  </div>
                </td>

                <td className="px-4 py-3 text-slate-300">{typeof attack.chain === 'number' ? attack.chain : '—'}</td>
                <td className={`px-4 py-3 font-semibold ${respectClass}`}>
                  {respect === 0 ? '0.00' : respect > 0 ? `+${respect.toFixed(2)}` : respect.toFixed(2)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    {attack.modifiers
                      ? Object.entries(attack.modifiers)
                          .filter(([, multiplier]) => multiplier !== 1)
                          .map(([key, value]) => {
                            const config =
                              modifierConfig[key] ?? {
                                label: key,
                                icon: ArrowTrendingUpIcon,
                                color: 'text-sky-400'
                              };
                            const Icon = config.icon;
                            return (
                              <div key={`${attack.id}-${key}`} className="group relative">
                                <div
                                  className={`flex h-7 w-7 items-center justify-center rounded-full bg-slate-800/80 ${config.color}`}
                                >
                                  <Icon className="h-4 w-4" />
                                </div>
                                <div className="pointer-events-none absolute left-1/2 top-full z-10 mt-2 hidden -translate-x-1/2 rounded-md bg-slate-900 px-3 py-1 text-[11px] text-slate-200 shadow-lg group-hover:block">
                                  {config.label}: ×{value.toFixed(2)}
                                </div>
                              </div>
                            );
                          })
                      : null}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
