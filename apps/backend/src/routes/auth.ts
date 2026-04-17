import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { fetchUserBasics, TornApiError } from '../tornClient.js';
import { UserService } from '../services/users.js';
import { FactionConfigService } from '../services/factionConfig.js';

interface AuthRoutesDeps {
  userService: UserService;
  factionConfig: FactionConfigService;
}

const clockInSchema = z.object({
  apiKey: z.string().min(16)
});

export async function registerAuthRoutes(fastify: FastifyInstance, deps: AuthRoutesDeps) {
  fastify.post('/api/clock-in', async (request, reply) => {
    const body = clockInSchema.safeParse(request.body);
    if (!body.success) {
      fastify.log.warn({ requestId: request.id }, 'Clock-in payload failed validation');
      reply.code(400);
      return { error: 'Invalid request payload' };
    }
    const apiKey = body.data.apiKey.trim();
    try {
      const user = await fetchUserBasics(apiKey);
      const config = deps.factionConfig.getConfig();
      const userFactionId = user.faction?.faction_id;
      if (!userFactionId || userFactionId !== config.faction_id) {
        fastify.log.warn(
          {
            requestId: request.id,
            tornUserId: user.player_id,
            providedFactionId: userFactionId ?? null,
            expectedFactionId: config.faction_id,
            userFactionSnapshot: user.faction ?? null,
            userStatusSnapshot: user.status,
            rawUserData: {
              playerId: user.player_id,
              name: user.name,
              faction: user.faction ?? null,
              status: user.status,
              travel: user.status?.description
            },
            reason: 'faction-mismatch'
          },
          'Clock-in rejected for mismatched faction'
        );
        reply.code(403);
        const payload = { error: 'This API key does not belong to the configured faction.' };
        fastify.log.warn({ requestId: request.id, response: payload, statusCode: 403 }, 'Clock-in response');
        return payload;
      }
      const record = deps.userService.upsertUser(apiKey, {
        tornUserId: user.player_id,
        name: user.name,
        factionId: userFactionId
      });
      const session = deps.userService.createSession(record.id);
      fastify.log.info(
        {
          requestId: request.id,
          tornUserId: user.player_id,
          name: user.name,
          factionId: userFactionId
        },
        'Clock-in successful'
      );
      const payload = {
        sessionToken: session.token,
        apiKeyLast4: record.api_key_last4,
        player: {
          id: user.player_id,
          name: user.name,
          energy: user.energy,
          strength: user.strength,
          speed: user.speed,
          defense: user.defense,
          dexterity: user.dexterity,
          total: user.total,
          faction: user.faction,
          status: user.status
        }
      };
      fastify.log.info({ requestId: request.id, response: payload, statusCode: 200 }, 'Clock-in response');
      return payload;
    } catch (error) {
      if (error instanceof TornApiError) {
        const payload = { error: error.message };
        fastify.log.warn({ requestId: request.id, errorCode: error.code, response: payload, statusCode: 400 }, 'Clock-in response (Torn API error)');
        reply.code(400);
        return payload;
      }
      fastify.log.error({ requestId: request.id, err: error }, 'Clock-in failed due to unexpected server error');
      reply.code(500);
      const payload = { error: 'Unexpected server error' };
      fastify.log.error({ requestId: request.id, response: payload, statusCode: 500 }, 'Clock-in response (server error)');
      return payload;
    }
  });

  fastify.post('/api/logout', async (request, reply) => {
    const token = request.headers['x-session-token'];
    if (typeof token !== 'string') {
      reply.code(400);
      return { error: 'Missing session token' };
    }
    deps.userService.deleteSession(token);
    return { success: true };
  });
}
