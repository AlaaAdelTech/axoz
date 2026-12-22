/**
 * @file engine/runtime/queue.ts
 * @description Ultra-lightweight concurrency-limited async JobQueue.
 * Zero external dependencies; ideal inside a single-process OpenClaw Gateway.
 * Swap with `pg-boss` (PostgreSQL) or `BullMQ` (Redis) only when scaling across many worker nodes.
 */

export interface QueuedJob<T> {
  id: string;
  run: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (err: unknown) => void;
}

export class AxozJobQueue {
  private readonly maxConcurrency: number;
  private readonly pending: Array<QueuedJob<unknown>> = [];
  private activeCount = 0;

  constructor(maxConcurrency = 4) {
    this.maxConcurrency = Math.max(1, Math.floor(maxConcurrency));
  }

  get size(): number {
    return this.pending.length;
  }

  get active(): number {
    return this.activeCount;
  }

  enqueue<T>(id: string, task: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.pending.push({
        id,
        run: task,
        resolve: resolve as (value: unknown) => void,
        reject,
      });
      this.drain();
    });
  }

  private drain(): void {
    while (this.activeCount < this.maxConcurrency && this.pending.length > 0) {
      const job = this.pending.shift()!;
      this.activeCount += 1;
      Promise.resolve()
        .then(() => job.run())
        .then(
          (result) => {
            this.activeCount -= 1;
            job.resolve(result);
            this.drain();
          },
          (err) => {
            this.activeCount -= 1;
            job.reject(err);
            this.drain();
          }
        );
    }
  }
}
