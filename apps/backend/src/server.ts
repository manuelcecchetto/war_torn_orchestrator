import Fastify from 'fastify';
import fastifyCors from '@fastify/cors';
import { appConfig } from './config.js';
import { createDatabase } from './db.js';
import { UserService } from './services/users.js';
import { FactionConfigService } from './services/factionConfig.js';
import { SnapshotService } from './services/snapshots.js';
import { TravelCacheService } from './services/travelCache.js';
import { RosterService } from './services/roster.js';
import { SseManager } from './sse.js';
import { PollingManager } from './polling.js';
import { registerAuthRoutes } from './routes/auth.js';
import { registerAdminRoutes } from './routes/admin.js';
import { registerMeRoutes } from './routes/me.js';
import { registerSnapshotRoutes } from './routes/snapshots.js';
import { registerStreamRoutes } from './routes/stream.js';

async function main() {
  const fastify = Fastify({
    logger: true
  });

  await fastify.register(fastifyCors, {
    origin: true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'x-session-token', 'x-admin-key'],
  });

  const db = await createDatabase();
  const userService = new UserService(db);
  const factionConfig = new FactionConfigService(db);
  const snapshotService = new SnapshotService(db);
  const travelCache = new TravelCacheService(db);
  const rosterService = new RosterService(travelCache);
  const sse = new SseManager();
  const polling = new PollingManager(factionConfig, snapshotService, rosterService, sse);

  // Seed faction API key from environment fallback if needed.
  if (!factionConfig.getDecryptedFactionKey() && appConfig.factionApiKey) {
    factionConfig.setFactionApiKey(appConfig.factionApiKey);
  }

  await registerAuthRoutes(fastify, { userService, factionConfig });
  await registerMeRoutes(fastify, { userService });
  await registerAdminRoutes(fastify, { factionConfig });
  await registerSnapshotRoutes(fastify, { snapshots: snapshotService });
  await registerStreamRoutes(fastify, { sse });

  fastify.get('/health', async () => ({ status: 'ok' }));

  polling.start();
  fastify.addHook('onClose', async () => {
    polling.stop();
  });

  let shuttingDown = false;
  const shutdown = async (signal?: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    fastify.log.info({ signal }, 'Shutting down server');
    try {
      await fastify.close();
      fastify.log.info('Server closed gracefully');
    } catch (error) {
      fastify.log.error({ err: error }, 'Error during shutdown');
    } finally {
      process.exit(0);
    }
  };

  process.once('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.once('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
  process.once('SIGUSR2', () => {
    void shutdown('SIGUSR2');
  });

  try {
    await fastify.listen({ port: appConfig.port, host: '0.0.0.0' });
    fastify.log.info(`Server running on port ${appConfig.port}`);
  } catch (error) {
    fastify.log.error(error);
    process.exit(1);
  }
}

main();
