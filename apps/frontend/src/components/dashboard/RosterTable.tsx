import { useCallback, useMemo, useState } from 'react';

import type { RosterMember } from '../../types';
import type { TimeMode } from '../../lib/time';
import {
  formatCountdown,
  formatDateShort,
  formatRelativeTime,
  formatTimeShort
} from '../../lib/time';

const extractHospitalCountry = (description: string) => {
  const match = description.match(/in\s+(?:an|a)\s+(.+?)\s+hospital/i);
  if (!match) return null;
  const demonym = match[1].trim().replace(/\s+/g, ' ');
  const demonymMap: Record<string, string> = {
    canadian: 'Canada',
    mexico: 'Mexico',
    mexican: 'Mexico',
    cayman: 'Cayman Islands',
    caymanian: 'Cayman Islands',
    hawaiian: 'Hawaii',
    british: 'United Kingdom',
    english: 'United Kingdom',
    argentinian: 'Argentina',
    argentine: 'Argentina',
    swiss: 'Switzerland',
    japanese: 'Japan',
    chinese: 'China',
    emirati: 'United Arab Emirates',
    'united arab emirates': 'United Arab Emirates',
    'south african': 'South Africa',
    german: 'Germany',
    french: 'France',
    italian: 'Italy',
    american: 'United States',
    australian: 'Australia',
    brazilian: 'Brazil'
  };
  const normalized = demonym.toLowerCase();
  return demonymMap[normalized] ?? demonym;
};

type RosterSortKey = 'member' | 'level' | 'status' | 'lastAction';
type StatusBucket =
  | 'okay'
  | 'hospital_local'
  | 'hospital_abroad'
  | 'abroad'
  | 'travel_returning'
  | 'travel'
  | 'other';

export function RosterTable({
  members,
  now,
  playerStatus,
  playerStatusDescription,
  timeMode
}: {
  members: RosterMember[];
  now: number;
  playerStatus?: string;
  playerStatusDescription?: string;
  timeMode: TimeMode;
}) {
  const [sortKey, setSortKey] = useState<RosterSortKey>('status');
  const [sortAsc, setSortAsc] = useState(false);

  const playerReturning = useMemo(() => {
    const lower = playerStatusDescription?.toLowerCase() ?? '';
    return playerStatus === 'Traveling' && lower.includes('returning to torn');
  }, [playerStatus, playerStatusDescription]);

  const statusPriorityMap = useMemo(() => {
    const buildPriority = (order: StatusBucket[]) =>
      order.reduce<Record<StatusBucket, number>>((acc, bucket, index) => {
        acc[bucket] = index;
        return acc;
      }, {} as Record<StatusBucket, number>);

    if (playerReturning) {
      return buildPriority([
        'okay',
        'hospital_local',
        'hospital_abroad',
        'abroad',
        'travel_returning',
        'travel',
        'other'
      ]);
    }

    if (playerStatus === 'Abroad') {
      return buildPriority([
        'abroad',
        'hospital_abroad',
        'hospital_local',
        'travel_returning',
        'travel',
        'okay',
        'other'
      ]);
    }

    if (playerStatus === 'Traveling') {
      return buildPriority([
        'travel',
        'travel_returning',
        'hospital_local',
        'hospital_abroad',
        'abroad',
        'okay',
        'other'
      ]);
    }

    return buildPriority([
      'okay',
      'hospital_local',
      'hospital_abroad',
      'travel_returning',
      'travel',
      'abroad',
      'other'
    ]);
  }, [playerReturning, playerStatus]);

  const getStatusBucket = useCallback((member: RosterMember): StatusBucket => {
    const state = member.status.state;
    const descriptionLower = member.status.description.toLowerCase();
    if (state === 'Okay') return 'okay';
    if (state === 'Hospital') {
      const hospitalAbroad = /in (an|a)\s+.+ hospital/.test(descriptionLower);
      return hospitalAbroad ? 'hospital_abroad' : 'hospital_local';
    }
    if (state === 'Abroad') return 'abroad';
    if (state === 'Traveling') {
      return descriptionLower.includes('returning to torn') ? 'travel_returning' : 'travel';
    }
    return 'other';
  }, []);

  const sortedMembers = useMemo(() => {
    const cloned = [...members];
    cloned.sort((a, b) => {
      switch (sortKey) {
        case 'member': {
          const nameA = a.name.toLowerCase();
          const nameB = b.name.toLowerCase();
          return sortAsc ? nameA.localeCompare(nameB) : nameB.localeCompare(nameA);
        }
        case 'level': {
          return sortAsc ? a.level - b.level : b.level - a.level;
        }
        case 'lastAction': {
          const timeA = a.lastAction.timestamp ?? 0;
          const timeB = b.lastAction.timestamp ?? 0;
          return sortAsc ? timeA - timeB : timeB - timeA;
        }
        case 'status':
        default: {
          const bucketA = getStatusBucket(a);
          const bucketB = getStatusBucket(b);
          const priorityA = statusPriorityMap[bucketA] ?? Number.MAX_SAFE_INTEGER;
          const priorityB = statusPriorityMap[bucketB] ?? Number.MAX_SAFE_INTEGER;
          const diff = priorityA - priorityB;
          if (diff !== 0) {
            return diff;
          }
          const bothHospital =
            (bucketA === 'hospital_local' || bucketA === 'hospital_abroad') &&
            (bucketB === 'hospital_local' || bucketB === 'hospital_abroad');
          if (bothHospital) {
            const remainingA = a.status.until ? Math.max(a.status.until * 1000 - now, 0) : Number.POSITIVE_INFINITY;
            const remainingB = b.status.until ? Math.max(b.status.until * 1000 - now, 0) : Number.POSITIVE_INFINITY;
            if (remainingA !== remainingB) {
              return remainingA - remainingB;
            }
          }
          return sortAsc ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
        }
      }
    });
    return cloned;
  }, [getStatusBucket, members, now, sortAsc, sortKey, statusPriorityMap]);

  const handleSort = useCallback((key: RosterSortKey) => {
    setSortKey((prev) => {
      if (key === 'status') {
        setSortAsc(false);
        return 'status';
      }
      if (prev === key) {
        setSortAsc((prevAsc) => !prevAsc);
        return prev;
      }
      setSortAsc(key === 'member');
      return key;
    });
  }, []);

  if (sortedMembers.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/40 p-6 text-center text-sm text-slate-400">
        No members in this view right now.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/60">
      <table className="min-w-full divide-y divide-slate-800 text-sm text-slate-200">
        <thead className="bg-slate-900/70 text-xs uppercase tracking-wide text-slate-400">
          <tr>
            <th className="px-4 py-1  text-left cursor-pointer select-none" onClick={() => handleSort('member')}>
              Member
            </th>
            <th className="px-4 py-1 text-left cursor-pointer select-none" onClick={() => handleSort('level')}>
              Lvl
            </th>
            <th className="px-4  py-1 text-left cursor-pointer select-none" onClick={() => handleSort('status')}>
              Status
            </th>
            <th className="hidden px-4 text-left lg:table-cell">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800">
          {sortedMembers.map((member) => {
            const hospitalEta = member.status.until ? formatCountdown(member.status.until * 1000, now) : null;
            const travelEta = member.travel?.arrivalTimestamp ? formatCountdown(member.travel.arrivalTimestamp, now) : null;
            const isHospital = member.status.state === 'Hospital';
            const isTravelingState = member.status.state === 'Traveling';
            const isAbroadState = member.status.state === 'Abroad';
            const descriptionLower = member.status.description.toLowerCase();
            const hospitalAbroad = isHospital && /in (an|a)\s+.+ hospital/.test(descriptionLower);
            const hospitalCountry = hospitalAbroad ? extractHospitalCountry(member.status.description) : null;
            const isReturning = descriptionLower.includes('returning to torn');
            const destination = member.travel?.destination;
            const travelLabel = destination
              ? `${isReturning ? '◀' : '▶'}${destination}`
              : member.status.description.replace('Returning to ', '◄');
            const travelColor = isReturning ? 'text-sky-300' : 'text-cyan-300';
            const arrivalTimestamp = member.travel?.arrivalTimestamp;
            const arrivalTime = arrivalTimestamp ? formatTimeShort(arrivalTimestamp, timeMode) : null;
            const arrivalDate = arrivalTimestamp ? formatDateShort(arrivalTimestamp, timeMode) : null;
            const travelStartUnknown = member.travel?.startedAtUnknown;
            const firstSeenRelative =
              travelStartUnknown && member.travel?.startedAt
                ? formatRelativeTime(Math.floor(Date.parse(member.travel.startedAt) / 1000))
                : null;
            return (
              <tr key={member.playerId} className="hover:bg-slate-800/60">
                <td className="px-4 py-1">
                  <div className="flex items-center gap-3">
                    <div
                      className={`h-2.5 w-2.5 rounded-full ${
                        member.quickFlags.online
                          ? 'bg-emerald-400'
                          : member.lastAction.status === 'Idle'
                          ? 'bg-amber-400'
                          : 'bg-slate-600'
                      }`}
                    />
                    <div>
                      <p className="font-medium text-white">{member.name}</p>
                      
                    </div>
                  </div>
                </td>
                <td className="px-4 py-1 text-slate-300">{member.level}</td>
                <td className="px-4 py-1">
                  {isHospital ? (
                    <div className="flex flex-col text-xs font-semibold">
                      <span className={hospitalAbroad ? 'text-violet-300' : 'text-rose-300'}>
                        {hospitalEta ?? member.status.state}
                        {hospitalCountry ? ` - ${hospitalCountry}` : ''}
                      </span>
                    </div>
                  ) : isTravelingState || isReturning ? (
                    <div className={`flex flex-col text-xs font-semibold ${travelColor}`}>
                      <span>
                        {travelLabel}
                        {travelEta ? ` · ${travelEta}` : ''}
                      </span>
                      {arrivalTime && arrivalDate ? (
                        <span className="text-slate-400 font-normal">
                          {arrivalTime} · {arrivalDate}
                        </span>
                      ) : null}
                      {travelStartUnknown ? (
                        <span className="text-slate-400 font-normal">
                          Start time unknown
                          {firstSeenRelative && firstSeenRelative !== '—' ? ` · first seen ${firstSeenRelative}` : ''}
                        </span>
                      ) : null}
                    </div>
                  ) : isAbroadState ? (
                    <div className="flex flex-col text-xs font-semibold text-cyan-200">
                      <span>{member.status.description}</span>
                    </div>
                  ) : (
                    <span className="text-xs font-semibold text-emerald-300">{member.status.state}</span>
                  )}
                </td>
                <td className="hidden px-4 py-1 lg:table-cell">
                  <a
                    href={`https://www.torn.com/loader.php?sid=attack&user2ID=${member.playerId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold text-sky-300 hover:border-sky-400 hover:text-sky-200"
                  >
                    Attack
                  </a>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
