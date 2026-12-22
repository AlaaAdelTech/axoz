/**
 * @file engine/registry/nodeRegistry.ts
 * @description Unified NodeRegistry combining:
 *   1. Built-in core nodes
 *   2. Platform extensions ingested directly from the OpenClaw/Axoz host (NO separate marketplace)
 *   3. MCP server tools mapped dynamically from server schemas
 *   4. Developer custom nodes
 */

import type {
  EngineNodeDefinition,
  NodeHandler,
  RegisteredNodeEntry,
} from '../core/types.ts';
import type { AxozEventBus } from '../runtime/eventBus.ts';

export class AxozNodeRegistry {
  private readonly entries = new Map<string, RegisteredNodeEntry>();
  private readonly eventBus?: AxozEventBus;

  constructor(eventBus?: AxozEventBus) {
    this.eventBus = eventBus;
  }

  register(definition: EngineNodeDefinition, handler: NodeHandler): void {
    this.entries.set(definition.type, { definition, handler });
    this.emitUpdate();
  }

  registerMany(items: RegisteredNodeEntry[]): void {
    for (const item of items) {
      this.entries.set(item.definition.type, item);
    }
    this.emitUpdate();
  }

  unregister(nodeType: string): boolean {
    const removed = this.entries.delete(nodeType);
    if (removed) this.emitUpdate();
    return removed;
  }

  unregisterByPrefix(prefix: string): number {
    let count = 0;
    for (const key of Array.from(this.entries.keys())) {
      if (key.startsWith(prefix)) {
        this.entries.delete(key);
        count += 1;
      }
    }
    if (count > 0) this.emitUpdate();
    return count;
  }

  get(nodeType: string): RegisteredNodeEntry | undefined {
    return this.entries.get(nodeType);
  }

  getDefinition(nodeType: string): EngineNodeDefinition | undefined {
    return this.entries.get(nodeType)?.definition;
  }

  listDefinitions(): EngineNodeDefinition[] {
    return Array.from(this.entries.values()).map((e) => e.definition);
  }

  listBySource(source: EngineNodeDefinition['source']): EngineNodeDefinition[] {
    return this.listDefinitions().filter((d) => d.source === source);
  }

  get size(): number {
    return this.entries.size;
  }

  private emitUpdate(): void {
    this.eventBus?.emit({
      type: 'registry:updated',
      nodeCount: this.entries.size,
      timestamp: new Date().toISOString(),
    });
  }
}
