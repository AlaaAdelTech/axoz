/**
 * @file engine/storage/types.ts
 * @description Storage repository contracts for the Axoz Automation Engine.
 *
 * Implement these interfaces with:
 *   - `MemoryStorageAdapter` (default, zero-dep, great for tests & dev)
 *   - SQLite driver (`node:sqlite` / `better-sqlite3`) for lightweight single-host deployments
 *   - PostgreSQL driver (+ `pg-boss`) for horizontally scaled production deployments
 */

import type { EngineRunRecord, EngineWorkflow } from '../core/types.ts';

export interface WorkflowRepository {
  list(): Promise<EngineWorkflow[]>;
  getById(id: string): Promise<EngineWorkflow | null>;
  upsert(workflow: EngineWorkflow): Promise<EngineWorkflow>;
  delete(id: string): Promise<boolean>;
}

export interface RunRepository {
  save(run: EngineRunRecord): Promise<void>;
  getById(runId: string): Promise<EngineRunRecord | null>;
  listByWorkflow(workflowId: string, limit?: number): Promise<EngineRunRecord[]>;
  listRecent(limit?: number): Promise<EngineRunRecord[]>;
}

export interface EngineStorageAdapter {
  workflows: WorkflowRepository;
  runs: RunRepository;
}
