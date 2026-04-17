import { FactionConfigService } from './services/factionConfig.js';
import { SnapshotService } from './services/snapshots.js';
import { RosterService } from './services/roster.js';
import { SseManager } from './sse.js';
import { Poller } from './poller.js';
import {
  fetchFactionAttacks,
  fetchFactionBasic,
  fetchFactionChain,
  fetchFactionRankedWar
} from './tornClient.js';

interface ChainSnapshot {
  fetchedAt: string;
  factionId: number;
  current: number;
  max?: number;
  modifier?: number;
  timeout?: number;
  start?: number;
  end?: number;
}

interface RankedWarSnapshot {
  fetchedAt: string;
  warId: string;
  factions: Array<{
    id: number;
    name: string;
    score: number;
    chain?: number;
  }>;
  war: {
    start: number;
    end: number;
    target: number;
    winner: number;
  };
}

interface AttackEntry {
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

export class PollingManager {
  private readonly pollers: Poller[];
  private readonly memberDirectory = new Map<number, { name: string; factionId: number; factionName?: string }>();
  private readonly factionNames = new Map<number, string>();

  constructor(
    private readonly factionConfig: FactionConfigService,
    private readonly snapshots: SnapshotService,
    private readonly rosterService: RosterService,
    private readonly sse: SseManager
  ) {
    const initialConfig = this.factionConfig.getConfig();
    this.factionNames.set(initialConfig.faction_id, '');
    this.pollers = [
      new Poller('chain', 5_000, () => this.pollChain()),
      new Poller('war', 5_000, () => this.pollWar()),
      new Poller('roster', 2_000, () => this.pollRoster()),
      new Poller('attacks', 5_000, () => this.pollAttacks()),
      new Poller('friendly-roster', 30_000, () => this.pollFriendlyRoster())
    ];
  }

  start() {
    this.pollers.forEach((poller) => poller.start());
  }

  stop() {
    this.pollers.forEach((poller) => poller.stop());
  }

  private setMemberDirectoryEntry(id: number, name: string, factionId: number, factionName?: string) {
    this.memberDirectory.set(id, { name, factionId, factionName });
  }

  private getFactionKey(): string | undefined {
    return this.factionConfig.getDecryptedFactionKey();
  }

  private async pollChain() {
    const key = this.getFactionKey();
    if (!key) return;
    const config = this.factionConfig.getConfig();
    const chain = await fetchFactionChain(key, config.faction_id);
    const payload: ChainSnapshot = {
      fetchedAt: new Date().toISOString(),
      factionId: config.faction_id,
      current: chain.current,
      max: chain.max,
      modifier: chain.modifier,
      timeout: chain.timeout,
      start: chain.start,
      end: chain.end
    };
    this.snapshots.saveSnapshot('chain', payload);
    this.sse.broadcast('chain:update', payload);
  }

  private async pollWar() {
    const key = this.getFactionKey();
    if (!key) return;
    const config = this.factionConfig.getConfig();
    const war = await fetchFactionRankedWar(key, config.faction_id);
    const warEntries = Object.entries(war.ranked_wars);
    if (warEntries.length === 0) {
      return;
    }
    const [warId, warData] = warEntries[0];
    const factions = Object.entries(warData.factions).map(([id, faction]) => ({
      id: Number(id),
      name: faction.name,
      score: faction.score,
      chain: faction.chain
    }));
    factions.forEach((f) => this.factionNames.set(f.id, f.name));
    const payload: RankedWarSnapshot = {
      fetchedAt: new Date().toISOString(),
      warId,
      factions,
      war: warData.war
    };
    // Update enemy faction id if needed.
    const enemy = factions.find((f) => f.id !== config.faction_id);
    if (enemy && config.enemy_faction_id !== enemy.id) {
      this.factionConfig.setEnemyFactionId(enemy.id);
    }
    this.snapshots.saveSnapshot('war', payload);
    this.sse.broadcast('war:update', payload);
  }

  private async pollRoster() {
    const key = this.getFactionKey();
    if (!key) return;
    const config = this.factionConfig.getConfig();
    const enemyFactionId = config.enemy_faction_id;
    if (!enemyFactionId) return;
    const roster = await fetchFactionBasic(key, enemyFactionId);
    const snapshot = this.rosterService.processRoster(roster);
    this.snapshots.saveSnapshot('roster', snapshot);
    this.factionNames.set(enemyFactionId, snapshot.faction.name);
    snapshot.members.forEach((member) => {
      this.setMemberDirectoryEntry(member.playerId, member.name, enemyFactionId, snapshot.faction.name);
    });
    this.sse.broadcast('roster:update', snapshot);
  }

  private async pollFriendlyRoster() {
    const key = this.getFactionKey();
    if (!key) return;
    const config = this.factionConfig.getConfig();
    const roster = await fetchFactionBasic(key, config.faction_id);
    const snapshot = this.rosterService.processRoster(roster);
    this.snapshots.saveSnapshot('friendly-roster', snapshot);
    this.sse.broadcast('friendly-roster:update', snapshot);
    this.factionNames.set(config.faction_id, snapshot.faction.name);
    snapshot.members.forEach((member) => {
      this.setMemberDirectoryEntry(member.playerId, member.name, config.faction_id, snapshot.faction.name);
    });
  }

  private async pollAttacks() {
    const key = this.getFactionKey();
    if (!key) return;
    const config = this.factionConfig.getConfig();
    const attackData = await fetchFactionAttacks(key, config.faction_id);
    const attacksRaw = attackData.attacks ?? {};
    const attacksSorted = Object.entries(attacksRaw)
      .map(([id, attack]) => ({
        id,
        timestampStarted: attack.timestamp_started,
        timestampEnded: attack.timestamp_ended,
        attackerId: typeof attack.attacker_id === 'number' ? attack.attacker_id : undefined,
        attackerName: attack.attacker_name ?? undefined,
        attackerFaction: typeof attack.attacker_faction === 'number' ? attack.attacker_faction : undefined,
        defenderId: typeof attack.defender_id === 'number' ? attack.defender_id : undefined,
        defenderName: attack.defender_name ?? undefined,
        defenderFaction: typeof attack.defender_faction === 'number' ? attack.defender_faction : undefined,
        result: attack.result,
        rankedWar: attack.ranked_war,
        respect: attack.respect,
        respectGain: attack.respect_gain,
        respectLoss: attack.respect_loss,
        raid: attack.raid,
        chain: attack.chain,
        stealthed: attack.stealthed === 1,
        modifiers: attack.modifiers ?? undefined,
        code: attack.code
      }))
      .sort((a, b) => b.timestampStarted - a.timestampStarted)
      .slice(0, 12);

    const resolved = attacksSorted.map((entry) => {
      const attackerInfo = entry.attackerId ? this.memberDirectory.get(entry.attackerId) : undefined;
      const defenderInfo = entry.defenderId ? this.memberDirectory.get(entry.defenderId) : undefined;

      const attackerFactionName = entry.attackerFaction
        ? this.factionNames.get(entry.attackerFaction)
        : attackerInfo?.factionName;
      const defenderFactionName = entry.defenderFaction
        ? this.factionNames.get(entry.defenderFaction)
        : defenderInfo?.factionName;

      return {
        ...entry,
        attackerName:
          entry.attackerName && entry.attackerName.trim().length > 0
            ? entry.attackerName
            : attackerInfo?.name ?? (entry.stealthed ? 'Stealthed' : entry.attackerId ? `ID ${entry.attackerId}` : 'Unknown'),
        defenderName:
          entry.defenderName && entry.defenderName.trim().length > 0
            ? entry.defenderName
            : defenderInfo?.name ?? (entry.defenderId ? `ID ${entry.defenderId}` : 'Unknown'),
        attackerFactionName,
        defenderFactionName
      };
    });

    const payload = {
      fetchedAt: new Date().toISOString(),
      attacks: resolved
    };

    this.snapshots.saveSnapshot('attacks', payload);
    this.sse.broadcast('attacks:update', payload);
  }
}
