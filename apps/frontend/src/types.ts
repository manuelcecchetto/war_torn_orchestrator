export interface ChainSnapshot {
  fetchedAt: string;
  factionId: number;
  current: number;
  max?: number;
  modifier?: number;
  timeout?: number;
  start?: number;
  end?: number;
}

export interface RankedWarFaction {
  id: number;
  name: string;
  score: number;
  chain?: number;
  members?: Record<string, {
    name: string;
    level: number;
  }>;
}

export interface RankedWarSnapshot {
  fetchedAt: string;
  warId: string;
  factions: RankedWarFaction[];
  war: {
    start: number;
    end: number;
    target: number;
    winner: number;
  };
}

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

export interface AttacksEntry {
  id: string;
  timestampStarted: number;
  timestampEnded?: number;
  attackerId?: number;
  attackerName: string;
  attackerFaction?: number;
  attackerFactionName?: string;
  defenderId?: number;
  defenderName: string;
  defenderFaction?: number;
  defenderFactionName?: string;
  result: string;
  rankedWar?: number;
  respect?: number;
  respectGain?: number;
  respectLoss?: number;
  raid?: number;
  chain?: number;
  stealthed?: boolean;
  modifiers?: Record<string, number>;
  code?: string;
}

export interface AttacksSnapshot {
  fetchedAt: string;
  attacks: AttacksEntry[];
}

export interface ClockInResponse {
  sessionToken: string;
  apiKeyLast4: string;
  player: {
    id: number;
    name: string;
    energy: {
      current: number;
      maximum: number;
    };
    strength: number;
    speed: number;
    defense: number;
    dexterity: number;
    total?: number;
    faction?: {
      faction_id: number;
      faction_name: string;
    };
    status: {
      state: string;
      description: string;
    };
  };
}

export interface MeResponse {
  player: {
    id: number;
    name: string;
    energy: {
      current: number;
      maximum: number;
    };
    strength: number;
    speed: number;
    defense: number;
    dexterity: number;
    total?: number;
    status: {
      state: string;
      description: string;
    };
  };
  readyToHit: boolean;
}

export interface SnapshotsResponse {
  chain: ChainSnapshot | null;
  rankedWar: RankedWarSnapshot | null;
  enemyRoster: RosterSnapshot | null;
  friendlyRoster: RosterSnapshot | null;
  attacks: AttacksSnapshot | null;
}
