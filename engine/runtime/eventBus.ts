/**
 * @file engine/runtime/eventBus.ts
 * @description Lightweight typed EventBus for live WebSocket / SSE execution streaming.
 */

import type { EngineEvent } from '../core/types.ts';

export type EngineEventListener = (event: EngineEvent) => void;
export type TypedEngineEventListener<T extends EngineEvent['type']> = (
  event: Extract<EngineEvent, { type: T }>
) => void;

export class AxozEventBus {
  private readonly globalListeners = new Set<EngineEventListener>();
  private readonly typedListeners = new Map<EngineEvent['type'], Set<EngineEventListener>>();

  subscribe(listener: EngineEventListener): () => void {
    this.globalListeners.add(listener);
    return () => {
      this.globalListeners.delete(listener);
    };
  }

  on<T extends EngineEvent['type']>(
    type: T,
    listener: TypedEngineEventListener<T>
  ): () => void {
    let bucket = this.typedListeners.get(type);
    if (!bucket) {
      bucket = new Set();
      this.typedListeners.set(type, bucket);
    }
    const wrapped = listener as EngineEventListener;
    bucket.add(wrapped);
    return () => {
      bucket?.delete(wrapped);
    };
  }

  emit(event: EngineEvent): void {
    for (const listener of this.globalListeners) {
      try {
        listener(event);
      } catch {
        // Isolate subscriber errors so one bad WebSocket client never stalls execution
      }
    }

    const bucket = this.typedListeners.get(event.type);
    if (!bucket) return;
    for (const listener of bucket) {
      try {
        listener(event);
      } catch {
        // Isolate subscriber errors
      }
    }
  }

  clear(): void {
    this.globalListeners.clear();
    this.typedListeners.clear();
  }
}
