import { getTravelDurationMinutes } from '../constants/travelDurations.js';
import type { TornFactionBasic } from '../tornClient.js';
import { TravelCacheService } from './travelCache.js';

export interface RosterMember {
  playerId: number;
  name: string;
  level: number;
  position?: string;
  lastAction: {
    status: string;
    timestamp?: number;
    relative?: string;
    isOnline: boolean;
  };
  status: {
    state: string;
    description: string;
    details?: string;
    color?: string;
    until?: number;
  };
  travel?: {
    destination?: string;
    startedAt?: string;
    arrivalTimestamp?: number;
    durationMinutes?: number;
    startedAtUnknown?: boolean;
  };
  quickFlags: {
    hospital: boolean;
    travel: boolean;
    abroad: boolean;
    online: boolean;
    returningFromHospitalAbroad: boolean;
    travelRecent: boolean;
  };
}

export interface RosterSnapshot {
  fetchedAt: string;
  faction: {
    id: number;
    name: string;
    tag?: string;
  };
  members: RosterMember[];
  quickViews: {
    hospital: number[];
    abroadAfterHospital: number[];
    travelWatch: number[];
    online: number[];
  };
}

interface MemberStateHistory {
  lastState: string;
  lastUpdated: number;
  lastHospitalExit?: number;
}

const returningRegex = /Returning to Torn from ([\w\s]+)/i;
const travelingRegex = /Traveling to ([\w\s]+)/i;
const inLocationRegex = /In ([\w\s]+)/i;

function parseDestination(description?: string): string | undefined {
  if (!description) return undefined;
  const returning = description.match(returningRegex);
  if (returning) return returning[1].trim();
  const traveling = description.match(travelingRegex);
  if (traveling) return traveling[1].trim();
  if (description.startsWith('In ')) {
    const match = description.match(inLocationRegex);
    if (match) return match[1].trim();
  }
  return undefined;
}

export class RosterService {
  private readonly history = new Map<number, MemberStateHistory>();
  private readonly travelStartUnknown = new Set<number>();

  constructor(private readonly travelCache: TravelCacheService) {}

  processRoster(payload: TornFactionBasic): RosterSnapshot {
    const fetchedAt = new Date().toISOString();
    const hospital: number[] = [];
    const abroadAfterHospital: number[] = [];
    const travelWatch: number[] = [];
    const online: number[] = [];

    const members: RosterMember[] = Object.entries(payload.members).map(([id, member]) => {
      const playerId = Number(id);
      const now = Date.now();
      const status = member.status;
      const statusState = status.state;
      const history = this.history.get(playerId);
      const previousState = history?.lastState;
      const destination = parseDestination(status.description);

      const isTraveling = statusState === 'Traveling' || returningRegex.test(status.description);
      const isAbroad = statusState === 'Abroad';
      const isHospital = statusState === 'Hospital';
      const isOnline = member.last_action.status === 'Online';

      let startedAt: string | undefined;
      let arrivalTimestamp: number | undefined;
      let durationMinutes: number | undefined;
      let startedAtUnknown = false;

      if (isTraveling) {
        const existingTravel = this.travelCache.get(playerId);
        const travelStateChanged = previousState !== 'Traveling';
        const destinationChanged =
          destination !== undefined && destination !== (existingTravel?.destination ?? undefined);

        let travelRecord = existingTravel;

        if (!travelRecord) {
          const firstSeenAt = new Date().toISOString();
          this.travelCache.upsert(playerId, destination ?? null, firstSeenAt);
          travelRecord = this.travelCache.get(playerId);
          startedAtUnknown = !history;
          if (startedAtUnknown) {
            this.travelStartUnknown.add(playerId);
          } else {
            this.travelStartUnknown.delete(playerId);
          }
        } else if (!history) {
          startedAtUnknown = true;
          this.travelStartUnknown.add(playerId);
        } else if (travelStateChanged && previousState !== undefined) {
          const firstSeenAt = new Date().toISOString();
          this.travelCache.upsert(playerId, destination ?? travelRecord.destination ?? null, firstSeenAt);
          travelRecord = this.travelCache.get(playerId);
          this.travelStartUnknown.delete(playerId);
        } else if (destinationChanged) {
          const firstSeenAt = travelRecord.first_seen_traveling_at;
          this.travelCache.upsert(playerId, destination ?? travelRecord.destination ?? null, firstSeenAt);
          travelRecord = this.travelCache.get(playerId);
          this.travelStartUnknown.delete(playerId);
        } else if (!history && travelRecord) {
          // Continuing travel observed after restart – preserve cached data.
          this.travelStartUnknown.delete(playerId);
        }

        if (travelRecord) {
          startedAt = travelRecord.first_seen_traveling_at;
          const resolvedDestination = destination ?? travelRecord.destination ?? undefined;
          durationMinutes = getTravelDurationMinutes(resolvedDestination);
          if (durationMinutes && startedAt && !this.travelStartUnknown.has(playerId)) {
            const startMs = Date.parse(startedAt);
            arrivalTimestamp = startMs + durationMinutes * 60_000;
          }
        } else {
          startedAt = new Date().toISOString();
        }

        if (this.travelStartUnknown.has(playerId)) {
          startedAtUnknown = true;
        }
      } else {
        this.travelCache.delete(playerId);
        this.travelStartUnknown.delete(playerId);
      }

      const quickFlags = {
        hospital: isHospital,
        travel: isTraveling,
        abroad: isAbroad,
        online: isOnline,
        returningFromHospitalAbroad: false,
        travelRecent: false
      };

      if (isHospital) {
        hospital.push(playerId);
      }

      const lastUpdated = now;
      const newHistory: MemberStateHistory = { lastState: statusState, lastUpdated };
      if (history?.lastState === 'Hospital' && !isHospital && (isTraveling || isAbroad)) {
        newHistory.lastHospitalExit = now;
        quickFlags.returningFromHospitalAbroad = true;
        abroadAfterHospital.push(playerId);
      } else if (history?.lastHospitalExit) {
        newHistory.lastHospitalExit = history.lastHospitalExit;
        if (!isHospital && (isTraveling || isAbroad) && now - history.lastHospitalExit < 60 * 60 * 1000) {
          quickFlags.returningFromHospitalAbroad = true;
          abroadAfterHospital.push(playerId);
        }
      }

      if (isTraveling) {
        const startTime = startedAt ? Date.parse(startedAt) : now;
        if (now - startTime < 30 * 60 * 1000) {
          quickFlags.travelRecent = true;
          travelWatch.push(playerId);
        }
      }

      if (isOnline) {
        online.push(playerId);
      }

      this.history.set(playerId, newHistory);

      return {
        playerId,
        name: member.name,
        level: member.level,
        position: member.position,
        lastAction: {
          status: member.last_action.status,
          timestamp: member.last_action.timestamp,
          relative: member.last_action.relative,
          isOnline
        },
        status: {
          state: statusState,
          description: status.description,
          details: status.details,
          color: status.color,
          until: status.until
        },
        travel: destination
          ? {
              destination,
              startedAt,
              arrivalTimestamp,
              durationMinutes,
              startedAtUnknown
            }
          : undefined,
        quickFlags
      };
    });

    return {
      fetchedAt,
      faction: {
        id: payload.ID,
        name: payload.name,
        tag: payload.tag
      },
      members,
      quickViews: {
        hospital,
        abroadAfterHospital,
        travelWatch,
        online
      }
    };
  }
}
