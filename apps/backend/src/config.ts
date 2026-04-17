import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(__dirname, '../../.env') });
dotenv.config({ path: join(__dirname, '../../../.env') });

const envSchema = z.object({
  PORT: z.coerce.number().default(4000),
  APP_ENCRYPTION_SECRET: z.string().min(32, 'APP_ENCRYPTION_SECRET must be at least 32 characters'),
  FACTION_ID: z.coerce.number(),
  ENEMY_FACTION_ID: z.coerce.number().optional(),
  ADMIN_API_KEY: z.string().optional(),
  TORN_FACTION_KEY: z.string().optional(),
  DATABASE_PATH: z.string().optional()
});

const rawEnv = envSchema.safeParse(process.env);
if (!rawEnv.success) {
  throw new Error(`Invalid environment variables: ${rawEnv.error.message}`);
}

function readFallbackKey(): string | undefined {
  try {
    const filePath = join(__dirname, '../../../docs/faction-api-key.local.txt');
    const key = readFileSync(filePath, 'utf8').trim();
    return key.length > 0 ? key : undefined;
  } catch {
    return undefined;
  }
}

const env = rawEnv.data;

export const appConfig = {
  port: env.PORT,
  encryptionSecret: env.APP_ENCRYPTION_SECRET,
  factionId: env.FACTION_ID,
  enemyFactionId: env.ENEMY_FACTION_ID,
  adminApiKey: env.ADMIN_API_KEY,
  factionApiKey: env.TORN_FACTION_KEY ?? readFallbackKey(),
  databasePath: env.DATABASE_PATH ?? join(__dirname, '../../storage/war-orchestrator.db')
} as const;

if (!appConfig.factionApiKey) {
  console.warn(
    'Warning: No TORN_FACTION_KEY provided. Set TORN_FACTION_KEY in your environment or create docs/faction-api-key.local.txt.'
  );
}
