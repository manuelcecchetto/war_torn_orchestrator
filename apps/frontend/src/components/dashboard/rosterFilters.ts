import type { RosterMember, RosterSnapshot } from '../../types';

export type RosterFilter = 'all' | 'local' | 'travelers' | 'abroad';

const isTraveling = (member: RosterMember) => member.status.state === 'Traveling';

const isAbroad = (member: RosterMember) => member.status.state === 'Abroad';

const isLocalForPlayer = (member: RosterMember, playerStatus?: string) => {
  if (!playerStatus) {
    return !isTraveling(member) && !isAbroad(member);
  }
  if (playerStatus === 'Traveling') {
    return isTraveling(member);
  }
  if (playerStatus === 'Abroad') {
    return isAbroad(member);
  }
  return !isTraveling(member) && !isAbroad(member);
};

export const rosterFilterOptions: Array<{ key: RosterFilter; label: string; description: string }> = [
  { key: 'all', label: 'All', description: 'Every enemy member at a glance' },
  { key: 'local', label: 'Local', description: 'Members currently in Torn or in-country' },
  { key: 'travelers', label: 'Travelers', description: 'Members currently traveling' },
  { key: 'abroad', label: 'Abroad', description: 'Members currently abroad and not traveling' }
];

export const filterRosterMembers = (
  roster: RosterSnapshot | null | undefined,
  filter: RosterFilter,
  playerStatus?: string
) => {
  if (!roster) return [];
  const members = roster.members;
  switch (filter) {
    case 'local':
      return members.filter((member) => isLocalForPlayer(member, playerStatus));
    case 'travelers':
      return members.filter(isTraveling);
    case 'abroad':
      return members.filter(isAbroad);
    default:
      return members;
  }
};

export const countForFilter = (roster: RosterSnapshot | null | undefined, filter: RosterFilter, playerStatus?: string) => {
  if (!roster) return 0;
  switch (filter) {
    case 'local':
      return roster.members.filter((member) => isLocalForPlayer(member, playerStatus)).length;
    case 'travelers':
      return roster.members.filter(isTraveling).length;
    case 'abroad':
      return roster.members.filter(isAbroad).length;
    default:
      return roster.members.length;
  }
};
