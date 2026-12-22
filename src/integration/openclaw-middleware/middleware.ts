import { createOpenClawHostTransport, createStandaloneHttpTransport } from './transports.ts';
import {
  OPENCLAW_UPSTREAM_REF,
  type OpenClawControlUiHostLike,
  type OpenClawControlUiView,
  type OpenClawDisposer,
  type OpenClawHostSnapshot,
  type OpenClawMiddleware,
  type OpenClawNavigationItem,
  type OpenClawRegisteredService,
  type OpenClawServiceModule,
} from './types.ts';

export interface CreateOpenClawMiddlewareOptions {
  /** Provided when mounted inside OpenClaw Control UI via defineControlUiPlugin */
  host?: OpenClawControlUiHostLike | null;
  /** Plugin ID registered in OpenClaw (defaults to host.pluginId or "axoz-host-bridge") */
  pluginId?: string;
  /** Optional basePath override for standalone HTTP mode */
  basePath?: string;
  /** Optional custom fetch implementation (useful for tests & SSR) */
  fetchImpl?: typeof fetch;
}

function buildSnapshot(
  host: OpenClawControlUiHostLike | null,
  pluginId: string,
  basePath: string
): OpenClawHostSnapshot {
  if (!host) {
    return {
      mode: 'standalone-http',
      pluginId,
      basePath,
      locale: typeof navigator !== 'undefined' ? navigator.language || 'ar' : 'ar',
      connected: true,
      canRead: true,
      canWrite: true,
      canAdmin: true,
      agents: [],
      sessions: [],
    };
  }
  return {
    mode: 'openclaw-host',
    pluginId: host.pluginId || pluginId,
    basePath,
    locale: host.locale || 'ar',
    connected: Boolean(host.connection?.connected),
    canRead: Boolean(host.connection?.canRead),
    canWrite: Boolean(host.connection?.canWrite),
    canAdmin: Boolean(host.connection?.canAdmin),
    agents: host.agents?.rows ?? [],
    sessions: host.sessions?.rows ?? [],
  };
}

/**
 * Creates the generic OpenClaw Integration Middleware instance.
 *
 * This layer sits strictly BETWEEN OpenClaw core and individual domain services
 * (such as Customer Service Hub). It validates compatibility against OpenClaw's
 * ControlUiHost apiVersion, owns lifecycle cleanup, normalizes host snapshots,
 * and exposes stable registration & transport APIs.
 */
export function createOpenClawMiddleware(
  options: CreateOpenClawMiddlewareOptions = {}
): OpenClawMiddleware {
  const host = options.host ?? null;

  if (host && host.apiVersion !== OPENCLAW_UPSTREAM_REF.expectedControlUiApiVersion) {
    throw new Error(
      `Unsupported OpenClaw ControlUiHost apiVersion ${host.apiVersion}; expected ${OPENCLAW_UPSTREAM_REF.expectedControlUiApiVersion} (openclaw@${OPENCLAW_UPSTREAM_REF.commit.slice(0, 8)}).`
    );
  }

  const pluginId = host?.pluginId || options.pluginId || 'openclaw-middleware';
  const transport = host
    ? createOpenClawHostTransport(host, { fetchImpl: options.fetchImpl })
    : createStandaloneHttpTransport({ basePath: options.basePath, fetchImpl: options.fetchImpl });

  const hostListeners = new Set<(snapshot: OpenClawHostSnapshot) => void>();
  const registeredServices = new Map<string, OpenClawRegisteredService<unknown>>();
  const serviceDisposers = new Map<string, OpenClawDisposer>();
  const uiDisposers: OpenClawDisposer[] = [];
  let disposed = false;

  const emitSnapshot = () => {
    const snap = buildSnapshot(host, pluginId, transport.basePath);
    for (const listener of hostListeners) {
      listener(snap);
    }
  };

  let hostUnsub: OpenClawDisposer | null = null;
  if (host && typeof host.subscribe === 'function') {
    hostUnsub = host.subscribe(emitSnapshot);
  }

  const middleware: OpenClawMiddleware = {
    upstreamRef: OPENCLAW_UPSTREAM_REF,
    mode: transport.mode,
    pluginId,
    host,
    transport,

    getHostSnapshot(): OpenClawHostSnapshot {
      return buildSnapshot(host, pluginId, transport.basePath);
    },

    subscribeHost(listener: (snapshot: OpenClawHostSnapshot) => void): OpenClawDisposer {
      hostListeners.add(listener);
      listener(buildSnapshot(host, pluginId, transport.basePath));
      return () => {
        hostListeners.delete(listener);
      };
    },

    registerService<TApi = unknown>(
      module: OpenClawServiceModule<TApi>
    ): OpenClawRegisteredService<TApi> {
      if (disposed) {
        throw new Error(`Cannot register service "${module.id}" after middleware disposal.`);
      }
      const existing = registeredServices.get(module.id);
      if (existing) {
        existing.dispose();
      }
      const activated = module.activate(middleware);
      const handle: OpenClawRegisteredService<TApi> = {
        id: module.id,
        version: module.version,
        api: activated.api,
        dispose() {
          const cleanup = serviceDisposers.get(module.id);
          serviceDisposers.delete(module.id);
          registeredServices.delete(module.id);
          cleanup?.();
        },
      };
      registeredServices.set(module.id, handle);
      if (activated.dispose) {
        serviceDisposers.set(module.id, activated.dispose);
      }
      return handle;
    },

    getService<TApi = unknown>(id: string): OpenClawRegisteredService<TApi> | undefined {
      return registeredServices.get(id) as OpenClawRegisteredService<TApi> | undefined;
    },

    listServices(): string[] {
      return Array.from(registeredServices.keys());
    },

    registerPage(page: {
      id: string;
      label: string;
      mount: OpenClawControlUiView;
    }): OpenClawDisposer {
      if (!host) return () => {};
      const dispose = host.ui.registerPage(page);
      uiDisposers.push(dispose);
      return dispose;
    },

    registerNavigation(item: OpenClawNavigationItem): OpenClawDisposer {
      if (!host) return () => {};
      const dispose = host.ui.registerNavigation(item);
      uiDisposers.push(dispose);
      return dispose;
    },

    notify(message: string, severity: 'info' | 'error' = 'info'): void {
      if (host?.ui?.showToast) {
        host.ui.showToast({
          message,
          severity,
          placement: 'action',
        });
      }
    },

    redact(text: string): string {
      if (host?.redact) {
        return host.redact(text);
      }
      return text;
    },

    dispose(): void {
      if (disposed) return;
      disposed = true;
      for (const id of Array.from(registeredServices.keys()).reverse()) {
        registeredServices.get(id)?.dispose();
      }
      for (const disposeUi of uiDisposers.reverse()) {
        disposeUi();
      }
      uiDisposers.length = 0;
      hostUnsub?.();
      hostUnsub = null;
      hostListeners.clear();
    },
  };

  // Automatically tie middleware lifetime to OpenClaw's plugin AbortSignal
  if (host?.signal) {
    if (host.signal.aborted) {
      middleware.dispose();
    } else {
      host.signal.addEventListener('abort', () => middleware.dispose(), { once: true });
    }
  }

  return middleware;
}
