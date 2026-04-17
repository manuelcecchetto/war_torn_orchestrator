import { fetch } from 'undici';
import { z } from 'zod';

const baseSchema = z.object({
  error: z
    .object({
      code: z.number(),
      error: z.string()
    })
    .optional()
});

export const userBasicsSchema = baseSchema.extend({
  player_id: z.number(),
  name: z.string(),
  faction: z
    .object({
      faction_id: z.number(),
      faction_name: z.string()
    })
    .optional(),
  status: z.object({
    state: z.string(),
    description: z.string(),
    until: z.number().optional()
  }),
  energy: z.object({
    current: z.number(),
    maximum: z.number()
  }),
  strength: z.number(),
  speed: z.number(),
  defense: z.number(),
  dexterity: z.number(),
  total: z.number().optional()
});

const lastActionSchema = z.object({
  status: z.string(),
  timestamp: z.number().optional(),
  relative: z.string().optional()
});

const memberStatusSchema = z.object({
  state: z.string(),
  description: z.string(),
  details: z.string().optional(),
  color: z.string().optional(),
  until: z.number().optional(),
  travel_type: z.string().optional()
});

const factionMemberSchema = z.object({
  name: z.string(),
  level: z.number(),
  days_in_faction: z.number().optional(),
  last_action: lastActionSchema,
  status: memberStatusSchema,
  position: z.string().optional()
});

const factionBasicSchema = baseSchema.extend({
  ID: z.number(),
  name: z.string(),
  tag: z.string().optional(),
  members: z.record(z.string(), factionMemberSchema)
});

const chainSchema = baseSchema.extend({
  chain: z.object({
    current: z.number(),
    max: z.number().optional(),
    modifier: z.number().optional(),
    timeout: z.number().optional(),
    start: z.number().optional(),
    end: z.number().optional()
  })
});

const rankedWarFactionSchema = z.object({
  name: z.string(),
  score: z.number(),
  chain: z.number().optional()
});

const rankedWarSchema = baseSchema.extend({
  ID: z.number(),
  name: z.string(),
  ranked_wars: z.record(
    z.string(),
    z.object({
      factions: z.record(z.string(), rankedWarFactionSchema),
      war: z.object({
        start: z.number(),
        end: z.number(),
        target: z.number(),
        winner: z.number()
      })
    })
  )
});

const attackSchema = z.object({
  timestamp_started: z.number(),
  timestamp_ended: z.number().optional(),
  attacker_id: z.union([z.number(), z.literal('')]),
  attacker_name: z.string().optional(),
  attacker_faction: z.union([z.number(), z.literal('')]),
  attacker_factionname: z.string().optional(),
  defender_id: z.union([z.number(), z.literal('')]),
  defender_name: z.string().optional(),
  defender_faction: z.union([z.number(), z.literal('')]),
  defender_factionname: z.string().optional(),
  result: z.string(),
  chain: z.number().optional(),
  respect: z.number().optional(),
  ranked_war: z.number().optional(),
  raid: z.number().optional(),
  is_interrupted: z.boolean().optional(),
  respect_gain: z.number().optional(),
  respect_loss: z.number().optional(),
  stealthed: z.union([z.number(), z.boolean()]).optional(),
  modifiers: z.record(z.string(), z.number()).optional(),
  code: z.string().optional()
});

const attacksSchema = baseSchema.extend({
  ID: z.number().optional(),
  attacks: z.record(z.string(), attackSchema).optional()
});

export type TornUserBasics = z.infer<typeof userBasicsSchema>;
export type TornFactionBasic = z.infer<typeof factionBasicSchema>;
export type TornChain = z.infer<typeof chainSchema>['chain'];
export type TornRankedWar = z.infer<typeof rankedWarSchema>;
export type TornAttacks = z.infer<typeof attacksSchema>;

export class TornApiError extends Error {
  constructor(message: string, readonly code?: number) {
    super(message);
  }
}

async function performRequest<T extends z.ZodTypeAny>(path: string, apiKey: string, schema: T) {
  const res = await fetch(`https://api.torn.com${path}&key=${apiKey}`, {
    headers: { 'User-Agent': 'war-orchestrator-mvp/0.1.0' }
  });
  if (!res.ok) {
    throw new TornApiError(`HTTP error ${res.status}`, res.status);
  }
  const json = await res.json();
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new TornApiError(`Failed to parse Torn API response: ${parsed.error}`);
  }
  if (parsed.data.error) {
    throw new TornApiError(parsed.data.error.error, parsed.data.error.code);
  }
  return parsed.data;
}

export async function fetchUserBasics(apiKey: string): Promise<TornUserBasics> {
  return performRequest(`/user/?selections=profile,bars,battlestats`, apiKey, userBasicsSchema);
}

export async function fetchFactionBasic(apiKey: string, factionId: number): Promise<TornFactionBasic> {
  return performRequest(`/faction/${factionId}?selections=basic`, apiKey, factionBasicSchema);
}

export async function fetchFactionChain(apiKey: string, factionId: number): Promise<TornChain> {
  const data = await performRequest(`/faction/${factionId}?selections=chain`, apiKey, chainSchema);
  return data.chain;
}

export async function fetchFactionRankedWar(apiKey: string, factionId: number): Promise<TornRankedWar> {
  return performRequest(`/faction/${factionId}/rankedwars?limit=1&offset=0`, apiKey, rankedWarSchema);
}

export async function fetchFactionAttacks(apiKey: string, factionId: number): Promise<TornAttacks> {
  return performRequest(`/faction/${factionId}?selections=attacks`, apiKey, attacksSchema);
}
