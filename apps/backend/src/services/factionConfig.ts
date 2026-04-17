import type { AppDatabase } from '../db.js';
import { decrypt, encrypt } from '../crypto.js';

export interface FactionConfigRecord {
  faction_id: number;
  enemy_faction_id: number | null;
  faction_api_key_enc: Uint8Array | null;
}

export class FactionConfigService {
  constructor(private readonly db: AppDatabase) {}

  getConfig(): FactionConfigRecord {
    const row = this.db.get<FactionConfigRecord>(
      'SELECT faction_id, enemy_faction_id, faction_api_key_enc FROM faction_config WHERE id = 1'
    );
    if (!row) {
      throw new Error('Faction config not initialized');
    }
    return row;
  }

  setFactionApiKey(apiKey: string) {
    const encrypted = encrypt(apiKey);
    this.db.run(
      `UPDATE faction_config
       SET faction_api_key_enc = :faction_api_key_enc,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = 1`,
      { faction_api_key_enc: encrypted }
    );
  }

  setEnemyFactionId(enemyFactionId: number) {
    this.db.run(
      `UPDATE faction_config
       SET enemy_faction_id = :enemy_faction_id,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = 1`,
      { enemy_faction_id: enemyFactionId }
    );
  }

  getDecryptedFactionKey(): string | undefined {
    const config = this.getConfig();
    if (!config.faction_api_key_enc) {
      return undefined;
    }
    return decrypt(Buffer.from(config.faction_api_key_enc));
  }
}
