import type { AppDatabase } from '../db.js';

export interface TravelCacheRecord {
  torn_user_id: number;
  first_seen_traveling_at: string;
  destination: string | null;
}

export class TravelCacheService {
  constructor(private readonly db: AppDatabase) {}

  upsert(tornUserId: number, destination: string | null, firstSeenAt: string) {
    this.db.run(
      `INSERT INTO travel_cache (torn_user_id, first_seen_traveling_at, destination, updated_at)
       VALUES (:torn_user_id, :first_seen_traveling_at, :destination, CURRENT_TIMESTAMP)
       ON CONFLICT(torn_user_id) DO UPDATE SET
         destination = excluded.destination,
         first_seen_traveling_at = excluded.first_seen_traveling_at,
         updated_at = CURRENT_TIMESTAMP`,
      {
        torn_user_id: tornUserId,
        first_seen_traveling_at: firstSeenAt,
        destination
      }
    );
  }

  get(tornUserId: number): TravelCacheRecord | undefined {
    return this.db.get<TravelCacheRecord>(
      'SELECT torn_user_id, first_seen_traveling_at, destination FROM travel_cache WHERE torn_user_id = :torn_user_id',
      { torn_user_id: tornUserId }
    ) as TravelCacheRecord | undefined;
  }

  delete(tornUserId: number) {
    this.db.run('DELETE FROM travel_cache WHERE torn_user_id = :torn_user_id', { torn_user_id: tornUserId });
  }
}
