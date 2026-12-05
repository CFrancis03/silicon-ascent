// A small D1Database stand-in on Node's built-in SQLite (node:sqlite), so the Worker's SQL runs
// against a real SQLite engine (the same engine D1 uses) with no extra dependency.
// Implements the subset of the D1 API the server uses: prepare/bind/first/all/run, batch, exec.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync, type SQLInputValue, type StatementSync } from 'node:sqlite';

type Value = string | number | null;

class Stmt {
  constructor(
    private readonly db: DatabaseSync,
    readonly sql: string,
    private readonly args: Value[] = [],
  ) {}

  private prepared(): StatementSync {
    return this.db.prepare(this.sql);
  }

  bind(...values: Value[]): Stmt {
    for (const v of values) if (v === undefined) throw new Error('D1_TYPE_ERROR: undefined is not a valid bind value');
    return new Stmt(this.db, this.sql, values);
  }

  first<T>(col?: string): Promise<T | null> {
    const row = this.prepared().get(...(this.args as SQLInputValue[])) as Record<string, unknown> | undefined;
    if (row === undefined) return Promise.resolve(null);
    return Promise.resolve((col === undefined ? { ...row } : row[col]) as T);
  }

  all<T>(): Promise<{ results: T[]; success: true; meta: { changes: number } }> {
    const rows = this.prepared().all(...(this.args as SQLInputValue[])) as Record<string, unknown>[];
    return Promise.resolve({ results: rows.map((r) => ({ ...r }) as T), success: true, meta: { changes: 0 } });
  }

  run(): Promise<{ success: true; results: []; meta: { changes: number; last_row_id: number } }> {
    const r = this.prepared().run(...(this.args as SQLInputValue[]));
    return Promise.resolve({
      success: true,
      results: [],
      meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) },
    });
  }

  /** Used by batch: readers return rows, writers return changes. */
  exec(): { results: unknown[]; success: true; meta: { changes: number } } {
    const s = this.prepared();
    if (s.columns().length > 0) {
      const rows = s.all(...(this.args as SQLInputValue[])) as Record<string, unknown>[];
      return { results: rows.map((r) => ({ ...r })), success: true, meta: { changes: 0 } };
    }
    const r = s.run(...(this.args as SQLInputValue[]));
    return { results: [], success: true, meta: { changes: Number(r.changes) } };
  }
}

export class TestD1 {
  readonly sqlite = new DatabaseSync(':memory:');

  prepare(sql: string): Stmt {
    return new Stmt(this.sqlite, sql);
  }

  batch(stmts: Stmt[]): Promise<unknown[]> {
    this.sqlite.exec('BEGIN');
    try {
      const out = stmts.map((s) => s.exec());
      this.sqlite.exec('COMMIT');
      return Promise.resolve(out);
    } catch (e) {
      this.sqlite.exec('ROLLBACK');
      return Promise.reject(e instanceof Error ? e : new Error(String(e)));
    }
  }

  exec(sql: string): Promise<void> {
    this.sqlite.exec(sql);
    return Promise.resolve();
  }

  asD1(): D1Database {
    return this as unknown as D1Database;
  }
}

/** A fresh in-memory database with every migration in server/migrations applied in order. */
export function migratedD1(): TestD1 {
  const db = new TestD1();
  const dir = join(import.meta.dirname, '..', 'migrations');
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    db.sqlite.exec(readFileSync(join(dir, f), 'utf8'));
  }
  return db;
}
