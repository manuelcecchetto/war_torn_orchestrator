import { randomBytes } from 'node:crypto';
import type { AppDatabase } from '../db.js';
import { decrypt, encrypt } from '../crypto.js';

export interface UserRecord {
  id: number;
  torn_user_id: number;
  name: string;
  api_key_enc: Uint8Array;
  api_key_last4: string;
  faction_id: number;
}

export interface SessionRecord {
  token: string;
  user_id: number;
  created_at: string;
}

export class UserService {
  constructor(private readonly db: AppDatabase) {}

  upsertUser(apiKey: string, params: { tornUserId: number; name: string; factionId: number }): UserRecord {
    const encrypted = encrypt(apiKey);
    const last4 = apiKey.slice(-4);
    const existing = this.db.get<UserRecord>('SELECT * FROM users WHERE torn_user_id = :torn_user_id', {
      torn_user_id: params.tornUserId
    });

    if (existing) {
      this.db.run(
        `UPDATE users
         SET name = :name,
             api_key_enc = :api_key_enc,
             api_key_last4 = :api_key_last4,
             faction_id = :faction_id,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = :id`,
        {
          id: existing.id,
          name: params.name,
          api_key_enc: encrypted,
          api_key_last4: last4,
          faction_id: params.factionId
        }
      );
      return {
        ...existing,
        name: params.name,
        api_key_enc: encrypted,
        api_key_last4: last4,
        faction_id: params.factionId
      };
    }

    this.db.run(
      `INSERT INTO users (torn_user_id, name, api_key_enc, api_key_last4, faction_id)
       VALUES (:torn_user_id, :name, :api_key_enc, :api_key_last4, :faction_id)`,
      {
        torn_user_id: params.tornUserId,
        name: params.name,
        api_key_enc: encrypted,
        api_key_last4: last4,
        faction_id: params.factionId
      }
    );

    const inserted = this.db.get<UserRecord>('SELECT * FROM users WHERE torn_user_id = :torn_user_id', {
      torn_user_id: params.tornUserId
    });
    if (!inserted) {
      throw new Error('Failed to persist user');
    }
    return inserted;
  }

  createSession(userId: number): SessionRecord {
    const token = randomBytes(24).toString('hex');
    this.db.run(`INSERT INTO sessions (token, user_id) VALUES (:token, :user_id)`, { token, user_id: userId });
    const session = this.db.get<SessionRecord>('SELECT token, user_id, created_at FROM sessions WHERE token = :token', {
      token
    });
    if (!session) {
      throw new Error('Failed to create session');
    }
    return session;
  }

  getSession(token: string): SessionRecord | undefined {
    return this.db.get<SessionRecord>('SELECT token, user_id, created_at FROM sessions WHERE token = :token', {
      token
    }) as SessionRecord | undefined;
  }

  getUserById(id: number): UserRecord | undefined {
    return this.db.get<UserRecord>('SELECT * FROM users WHERE id = :id', { id }) as UserRecord | undefined;
  }

  getUserByTornId(tornUserId: number): UserRecord | undefined {
    return this.db.get<UserRecord>('SELECT * FROM users WHERE torn_user_id = :torn_user_id', {
      torn_user_id: tornUserId
    }) as UserRecord | undefined;
  }

  deleteSession(token: string) {
    this.db.run('DELETE FROM sessions WHERE token = :token', { token });
  }

  deleteUser(userId: number) {
    this.db.run('DELETE FROM users WHERE id = :id', { id: userId });
  }

  decryptApiKey(user: UserRecord): string {
    return decrypt(Buffer.from(user.api_key_enc));
  }
}
