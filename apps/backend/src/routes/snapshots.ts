import type { FastifyInstance } from 'fastify';
import { SnapshotService } from '../services/snapshots.js';

interface SnapshotRoutesDeps {
  snapshots: SnapshotService;
}

export async function registerSnapshotRoutes(fastify: FastifyInstance, deps: SnapshotRoutesDeps) {
  fastify.get('/api/snapshots', async () => {
    const latest = deps.snapshots.getAllLatest();
    return {
      chain: latest.chain?.payload ?? null,
      rankedWar: latest.war?.payload ?? null,
      enemyRoster: latest.roster?.payload ?? null,
      friendlyRoster: latest['friendly-roster']?.payload ?? null,
      attacks: latest.attacks?.payload ?? null
    };
  });
}
