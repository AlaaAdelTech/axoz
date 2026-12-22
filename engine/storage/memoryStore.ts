/**
 * @file engine/storage/memoryStore.ts
 * @description Zero-dependency in-memory storage adapter for Axoz Engine.
 * Clones payloads on write/read to guarantee immutability across runs.
 */

import type { EngineRunRecord, EngineWorkflow } from '../core/types.ts';
import type { EngineStorageAdapter } from './types.ts';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function createMemoryStorageAdapter(initialWorkflows: EngineWorkflow[] = []): EngineStorageAdapter {
  const workflowMap = new Map<string, EngineWorkflow>();
  for (const wf of initialWorkflows) {
    workflowMap.set(wf.id, clone(wf));
  }
  const runsList: EngineRunRecord[] = [];
  const MAX_RUNS = 200;

  return {
    workflows: {
      async list() {
        return Array.from(workflowMap.values()).map(clone);
      },
      async getById(id: string) {
        const found = workflowMap.get(id);
        return found ? clone(found) : null;
      },
      async upsert(workflow: EngineWorkflow) {
        const saved: EngineWorkflow = {
          ...clone(workflow),
          updatedAt: new Date().toISOString(),
        };
        workflowMap.set(saved.id, saved);
        return clone(saved);
      },
      async delete(id: string) {
        return workflowMap.delete(id);
      },
    },
    runs: {
      async save(run: EngineRunRecord) {
        const idx = runsList.findIndex((r) => r.id === run.id);
        const copy = clone(run);
        if (idx >= 0) {
          runsList[idx] = copy;
        } else {
          runsList.unshift(copy);
          if (runsList.length > MAX_RUNS) runsList.length = MAX_RUNS;
        }
      },
      async getById(runId: string) {
        const found = runsList.find((r) => r.id === runId);
        return found ? clone(found) : null;
      },
      async listByWorkflow(workflowId: string, limit = 25) {
        return runsList
          .filter((r) => r.workflowId === workflowId)
          .slice(0, limit)
          .map(clone);
      },
      async listRecent(limit = 25) {
        return runsList.slice(0, limit).map(clone);
      },
    },
  };
}
