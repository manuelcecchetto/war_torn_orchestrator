import { useEffect, useMemo, useState } from 'react';

import type { RosterSnapshot } from '../../types';
import type { TimeMode } from '../../lib/time';
import { RosterTable } from './RosterTable';
import {
  countForFilter,
  filterRosterMembers,
  rosterFilterOptions,
  type RosterFilter
} from './rosterFilters';

interface RosterPanelProps {
  title: string;
  roster?: RosterSnapshot | null;
  playerStatus?: string;
  playerStatusDescription?: string;
  timeMode: TimeMode;
  now: number;
  subtitleFallback?: string;
  className?: string;
  storageKey?: string;
}

export function RosterPanel({
  title,
  roster,
  playerStatus,
  playerStatusDescription,
  timeMode,
  now,
  subtitleFallback = 'Live updates every few seconds',
  className,
  storageKey
}: RosterPanelProps) {
  const [filter, setFilter] = useState<RosterFilter>(() => {
    if (!storageKey || typeof window === 'undefined') return 'all';
    const stored = window.localStorage.getItem(storageKey) as RosterFilter | null;
    return stored && rosterFilterOptions.some((option) => option.key === stored) ? stored : 'all';
  });

  useEffect(() => {
    if (!storageKey || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(storageKey, filter);
    } catch (error) {
      console.warn('Failed to persist roster filter', error);
    }
  }, [filter, storageKey]);

  const filteredMembers = useMemo(
    () => filterRosterMembers(roster, filter, playerStatus),
    [roster, filter, playerStatus]
  );

  const subtitle = roster?.faction
    ? `${roster.faction.name} (${roster.faction.tag ?? 'No tag'})`
    : subtitleFallback;

  const containerClassName = ['space-y-6', className].filter(Boolean).join(' ');

  return (
    <div className={containerClassName}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-white">{title}</h2>
          <p className="text-xs text-slate-400">{subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {rosterFilterOptions.map((option) => (
            <button
              key={option.key}
              onClick={() => setFilter(option.key)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                filter === option.key
                  ? 'bg-sky-500 text-slate-900'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {option.label}
              <span className="ml-1 text-[10px] text-slate-300/70">
                {countForFilter(roster, option.key, playerStatus)}
              </span>
            </button>
          ))}
        </div>
      </div>
      <p className="text-xs text-slate-400">
        {rosterFilterOptions.find((o) => o.key === filter)?.description}
      </p>
      <RosterTable
        members={filteredMembers}
        now={now}
        playerStatus={playerStatus}
        playerStatusDescription={playerStatusDescription}
        timeMode={timeMode}
      />
    </div>
  );
}
