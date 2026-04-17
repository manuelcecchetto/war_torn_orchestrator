import type { FastifyInstance } from 'fastify';
import { fetchUserBasics, TornApiError } from '../tornClient.js';
import { UserService } from '../services/users.js';

interface MeRoutesDeps {
  userService: UserService;
}

export async function registerMeRoutes(fastify: FastifyInstance, deps: MeRoutesDeps) {
  fastify.get('/api/me', async (request, reply) => {
    const token = request.headers['x-session-token'];
    if (typeof token !== 'string') {
      reply.code(401);
      return { error: 'Missing session token' };
    }
    const session = deps.userService.getSession(token);
    if (!session) {
      reply.code(401);
      return { error: 'Invalid session token' };
    }
    const user = deps.userService.getUserById(session.user_id);
    if (!user) {
      reply.code(401);
      return { error: 'Session no longer valid' };
    }
    const apiKey = deps.userService.decryptApiKey(user);
    try {
      const basics = await fetchUserBasics(apiKey);
      return {
        player: {
          id: basics.player_id,
          name: basics.name,
          energy: basics.energy,
          strength: basics.strength,
          speed: basics.speed,
          defense: basics.defense,
          dexterity: basics.dexterity,
          total: basics.total,
          status: basics.status
        },
        readyToHit: basics.energy.current >= 25
      };
    } catch (error) {
      if (error instanceof TornApiError) {
        reply.code(400);
        return { error: error.message };
      }
      reply.code(500);
      return { error: 'Unexpected server error' };
    }
  });

  fastify.delete('/api/me', async (request, reply) => {
    const token = request.headers['x-session-token'];
    if (typeof token !== 'string') {
      reply.code(401);
      return { error: 'Missing session token' };
    }
    const session = deps.userService.getSession(token);
    if (!session) {
      reply.code(401);
      return { error: 'Invalid session token' };
    }
    const user = deps.userService.getUserById(session.user_id);
    if (!user) {
      deps.userService.deleteSession(token);
      reply.code(200);
      return { success: true };
    }
    deps.userService.deleteSession(token);
    deps.userService.deleteUser(user.id);
    return { success: true };
  });
}
