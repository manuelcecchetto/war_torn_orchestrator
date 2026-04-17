import type { AppDatabase } from '../db.js';

export type SnapshotType = 'chain' | 'war' | 'roster' | 'friendly-roster' | 'attacks';

export interface SnapshotRecord<T> {
  id: number;
  type: SnapshotType;
  payload: T;
  created_at: string;
}

export class SnapshotService {
  constructor(private readonly db: AppDatabase) {}

  saveSnapshot<T>(type: SnapshotType, payload: T) {
    this.db.run(
      `INSERT INTO snapshots (type, payload)
       VALUES (:type, :payload)`,
      { type, payload: JSON.stringify(payload) }
    );
  }

  getLatestSnapshot<T>(type: SnapshotType): SnapshotRecord<T> | undefined {
    const row = this.db.get<{ id: number; type: SnapshotType; payload: string; created_at: string }>(
      `SELECT id, type, payload, created_at
       FROM snapshots
       WHERE type = :type
       ORDER BY created_at DESC
       LIMIT 1`,
      { type }
    );
    if (!row) return undefined;
    return { ...row, payload: JSON.parse(row.payload) as T };
  }

  getAllLatest() {
    const types: SnapshotType[] = ['chain', 'war', 'roster', 'friendly-roster', 'attacks'];
    const result: Record<SnapshotType, SnapshotRecord<unknown> | undefined> = {
      chain: undefined,
      war: undefined,
      roster: undefined,
      'friendly-roster': undefined,
      attacks: undefined
    };
    for (const type of types) {
      result[type] = this.getLatestSnapshot(type);
    }
    return result;
  }
}
