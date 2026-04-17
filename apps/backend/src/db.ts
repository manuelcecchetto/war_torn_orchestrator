import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createRequire } from 'node:module';
import initSqlJs from 'sql.js';
import type { Database as SqlJsDatabase, SqlJsStatic, Statement, SqlValue } from 'sql.js';
import { appConfig } from './config.js';

const require = createRequire(import.meta.url);

export interface AppDatabase {
  run(sql: string, params?: Record<string, unknown>): void;
  get<T = unknown>(sql: string, params?: Record<string, unknown>): T | undefined;
  all<T = unknown>(sql: string, params?: Record<string, unknown>): T[];
}

class SqliteDatabase implements AppDatabase {
  constructor(private readonly sql: SqlJsStatic, private readonly db: SqlJsDatabase, private readonly filePath: string) {}

  run(sql: string, params: Record<string, unknown> = {}) {
    this.withStatement(sql, params, (stmt) => {
      while (stmt.step()) {
        // iterate through in case statement produces results (e.g. triggers)
      }
    });
    this.persist();
  }

  get<T = unknown>(sql: string, params: Record<string, unknown> = {}): T | undefined {
    let result: T | undefined;
    this.withStatement(sql, params, (stmt) => {
      if (stmt.step()) {
        result = stmt.getAsObject() as T;
      }
    });
    return result;
  }

  all<T = unknown>(sql: string, params: Record<string, unknown> = {}): T[] {
    const rows: T[] = [];
    this.withStatement(sql, params, (stmt) => {
      while (stmt.step()) {
        rows.push(stmt.getAsObject() as T);
      }
    });
    return rows;
  }

  private withStatement(sql: string, params: Record<string, unknown>, handler: (stmt: Statement) => void) {
    const stmt = this.db.prepare(sql);
    try {
      stmt.bind(this.normalizeParams(params));
      handler(stmt);
    } finally {
      stmt.free();
    }
  }

  private normalizeParams(params: Record<string, unknown>) {
    const normalized: Record<string, SqlValue> = {};
    for (const [key, value] of Object.entries(params)) {
      normalized[`:${key}`] = value as SqlValue;
    }
    return normalized;
  }

  private persist() {
    const data = this.db.export();
    writeFileSync(this.filePath, Buffer.from(data));
  }
}

export async function createDatabase(): Promise<AppDatabase> {
  const dbPath = appConfig.databasePath;
  mkdirSync(dirname(dbPath), { recursive: true });
  const SQL = await initSqlJs({
    locateFile: (file: string) => require.resolve(`sql.js/dist/${file}`)
  });
  let db: SqlJsDatabase;
  if (existsSync(dbPath)) {
    const fileBuffer = readFileSync(dbPath);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }
  const wrapper = new SqliteDatabase(SQL, db, dbPath);
  runMigrations(wrapper);
  return wrapper;
}

function runMigrations(db: AppDatabase) {
  const migrations = [
    `
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      torn_user_id INTEGER UNIQUE NOT NULL,
      name TEXT NOT NULL,
      api_key_enc BLOB NOT NULL,
      api_key_last4 TEXT NOT NULL,
      faction_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
    `,
    `
    CREATE TABLE IF NOT EXISTS faction_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      faction_id INTEGER NOT NULL,
      enemy_faction_id INTEGER,
      faction_api_key_enc BLOB,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
    `,
    `
    CREATE TABLE IF NOT EXISTS snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      payload TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
    `,
    `
    CREATE INDEX IF NOT EXISTS idx_snapshots_type_created_at
      ON snapshots (type, created_at DESC)
    `,
    `
    CREATE TABLE IF NOT EXISTS travel_cache (
      torn_user_id INTEGER PRIMARY KEY,
      first_seen_traveling_at DATETIME NOT NULL,
      destination TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
    `,
    `
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
    `
  ];

  for (const migration of migrations) {
    db.run(migration);
  }

  const existingConfig = db.get<{ id: number }>('SELECT id FROM faction_config WHERE id = 1');
  if (!existingConfig) {
    db.run(
      `INSERT INTO faction_config (id, faction_id, enemy_faction_id, faction_api_key_enc)
       VALUES (1, :factionId, :enemyFactionId, NULL)`,
      {
        factionId: appConfig.factionId,
        enemyFactionId: appConfig.enemyFactionId ?? null
      }
    );
  }
}
