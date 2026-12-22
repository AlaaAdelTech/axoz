/**
 * @file engine/runtime/scheduler.ts
 * @description Lightweight interval/schedule trigger coordinator.
 *
 * In Phase-2 production on Node.js 22+, pair `registerInterval` with a
 * cron parser (`croner` / `node-cron`) or `pg-boss` scheduled jobs.
 */

export interface ScheduledTrigger {
  id: string;
  workflowId: string;
  intervalMs: number;
  timer: ReturnType<typeof setInterval>;
}

export class AxozScheduler {
  private readonly triggers = new Map<string, ScheduledTrigger>();

  registerInterval(
    workflowId: string,
    intervalMs: number,
    onTick: () => void | Promise<void>
  ): string {
    const safeMs = Math.max(50, Math.floor(intervalMs));
    this.unregister(workflowId);
    const id = `trg_${workflowId}`;
    const timer = setInterval(() => {
      Promise.resolve(onTick()).catch(() => {
        // Execution errors are logged by the engine EventBus & RunRepository
      });
    }, safeMs);
    // Avoid blocking Node process exit when running short scripts/tests
    if (typeof (timer as { unref?: () => void }).unref === 'function') {
      (timer as { unref: () => void }).unref();
    }
    this.triggers.set(workflowId, { id, workflowId, intervalMs: safeMs, timer });
    return id;
  }

  unregister(workflowId: string): void {
    const existing = this.triggers.get(workflowId);
    if (existing) {
      clearInterval(existing.timer);
      this.triggers.delete(workflowId);
    }
  }

  list(): Array<{ id: string; workflowId: string; intervalMs: number }> {
    return Array.from(this.triggers.values()).map(({ id, workflowId, intervalMs }) => ({
      id,
      workflowId,
      intervalMs,
    }));
  }

  stopAll(): void {
    for (const trigger of this.triggers.values()) {
      clearInterval(trigger.timer);
    }
    this.triggers.clear();
  }
}
