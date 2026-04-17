import type { FastifyInstance } from 'fastify';
import { SseManager } from '../sse.js';

interface StreamRoutesDeps {
  sse: SseManager;
}

export async function registerStreamRoutes(fastify: FastifyInstance, deps: StreamRoutesDeps) {
  fastify.get('/api/stream', async (request, reply) => {
    const remove = deps.sse.addClient(reply);
    request.raw.on('close', () => remove());
  });
}
