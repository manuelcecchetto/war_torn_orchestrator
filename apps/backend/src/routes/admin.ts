import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { FactionConfigService } from '../services/factionConfig.js';
import { appConfig } from '../config.js';

interface AdminRoutesDeps {
  factionConfig: FactionConfigService;
}

const factionKeySchema = z.object({
  apiKey: z.string().min(16)
});

const enemyFactionSchema = z.object({
  enemyFactionId: z.number()
});

function ensureAdminAuth(request: any): boolean {
  const header = request.headers['x-admin-key'];
  if (!appConfig.adminApiKey) {
    return false;
  }
  return typeof header === 'string' && header === appConfig.adminApiKey;
}

export async function registerAdminRoutes(fastify: FastifyInstance, deps: AdminRoutesDeps) {
  fastify.post('/api/admin/faction-key', async (request, reply) => {
    if (!ensureAdminAuth(request)) {
      reply.code(403);
      return { error: 'Forbidden' };
    }
    const body = factionKeySchema.safeParse(request.body);
    if (!body.success) {
      reply.code(400);
      return { error: 'Invalid payload' };
    }
    deps.factionConfig.setFactionApiKey(body.data.apiKey.trim());
    return { success: true };
  });

  fastify.post('/api/admin/enemy-faction', async (request, reply) => {
    if (!ensureAdminAuth(request)) {
      reply.code(403);
      return { error: 'Forbidden' };
    }
    const body = enemyFactionSchema.safeParse(request.body);
    if (!body.success) {
      reply.code(400);
      return { error: 'Invalid payload' };
    }
    deps.factionConfig.setEnemyFactionId(body.data.enemyFactionId);
    return { success: true };
  });

  fastify.get('/api/admin/status', async (_request, _reply) => {
    const config = deps.factionConfig.getConfig();
    return {
      factionId: config.faction_id,
      enemyFactionId: config.enemy_faction_id,
      hasFactionKey: Boolean(config.faction_api_key_enc)
    };
  });
}
