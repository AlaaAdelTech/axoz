/**
 * Generic OpenClaw Integration Middleware — Core Contracts.
 *
 * Designed strictly against OpenClaw upstream:
 *   repo:   https://github.com/AlaaAdelTech/axoz.git
 *   branch: openclaw
 *   commit: 50b15c86100b2edf426d6cbfdf8dfbb8f9892bae
 *
 * IMPORTANT: These interfaces mirror OpenClaw's `src/plugin-sdk/control-ui.ts`
 * (ControlUiHost v1) and `src/plugins/plugin-api.types.ts` WITHOUT importing
 * or mutating OpenClaw core internals so this middleware can run either
 * mounted inside OpenClaw Control UI or standalone during local development.
 */

export const OPENCLAW_UPSTREAM_REF = {
  repo: 'https://github.com/AlaaAdelTech/axoz.git',
  branch: 'openclaw',
  commit: '50b15c86100b2edf426d6cbfdf8dfbb8f9892bae',
  expectedControlUiApiVersion: 1,
} as const;

export type OpenClawDisposer = () => void;

export interface OpenClawConnectionSnapshot {
  connected: boolean;
  canRead: boolean;
  canWrite: boolean;
  canGrant: boolean;
  canAdmin: boolean;
  assistantAgentId: string | null;
}

export interface OpenClawAgentSummary {
  id: string;
  name?: string;
  description?: string;
  identity?: {
    name?: string;
    role?: string;
    avatar?: string;
  };
  [key: string]: unknown;
}

export interface OpenClawSessionSummary {
  key: string;
  agentId?: string;
  label?: string;
  displayName?: string;
  channel?: string;
  updatedAt?: number | string;
  hasActiveRun?: boolean;
  [key: string]: unknown;
}

export interface OpenClawPageTarget {
  id: string;
  params?: Readonly<Record<string, string>>;
  path?: readonly string[];
}

export interface OpenClawViewContext<T = Readonly<Record<string, string>>> {
  readonly host: OpenClawControlUiHostLike;
  readonly signal: AbortSignal;
  readonly props: T;
  readonly presented: boolean;
  reportError?: (error: unknown) => void;
  mountDefault: (container: HTMLElement) => OpenClawDisposer;
}

export type OpenClawControlUiView<T = Readonly<Record<string, string>>> = (
  container: HTMLElement,
  context: OpenClawViewContext<T>
) => {
  update?: (context: OpenClawViewContext<T>) => void;
  focus?: () => void;
  dispose?: OpenClawDisposer;
} | void;

export interface OpenClawNavigationItem {
  id: string;
  parent?: string;
  label: string;
  page: OpenClawPageTarget;
  icon?: string;
  order?: number;
  defaultVisible?: boolean;
}

export interface OpenClawToastPayload {
  message: string;
  severity: 'info' | 'error';
  placement: 'action' | 'background';
  signal?: AbortSignal;
}

/**
 * Structural subset of OpenClaw's real `ControlUiHost` (apiVersion === 1).
 * Any real OpenClaw host satisfies this interface directly.
 */
export interface OpenClawControlUiHostLike {
  readonly apiVersion: number;
  readonly pluginId: string;
  readonly signal: AbortSignal;
  readonly basePath: string;
  readonly locale: string;
  readonly connection: OpenClawConnectionSnapshot;
  redact?: (text: string) => string;
  request: <T = unknown>(method: string, params?: Record<string, unknown>) => Promise<T>;
  onEvent: (event: string, listener: (payload: unknown) => void) => OpenClawDisposer;
  subscribe: (listener: () => void) => OpenClawDisposer;
  agents?: {
    readonly rows: readonly OpenClawAgentSummary[];
    readonly selectedId?: string | null;
    readonly defaultId?: string | null;
    refresh?: () => Promise<void>;
  };
  sessions?: {
    readonly rows: readonly OpenClawSessionSummary[];
    readonly selectedKey?: string;
    refresh?: () => Promise<void>;
  };
  navigation?: {
    openPage: (target: OpenClawPageTarget, options?: { replace?: boolean; preserveSearch?: boolean }) => void;
    pageHref: (target: OpenClawPageTarget, options?: { preserveSearch?: boolean }) => string;
  };
  ui: {
    showToast?: (toast: OpenClawToastPayload) => void;
    invalidate?: () => void;
    registerPage: (page: { id: string; label: string; mount: OpenClawControlUiView }) => OpenClawDisposer;
    registerNavigation: (item: OpenClawNavigationItem) => OpenClawDisposer;
  };
}

export type OpenClawTransportMode = 'openclaw-host' | 'standalone-http';

export interface OpenClawHttpRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface OpenClawTransport {
  readonly mode: OpenClawTransportMode;
  readonly basePath: string;
  /** Invoke an OpenClaw Gateway RPC method when hosted, or reject if unsupported */
  requestRpc<T = unknown>(method: string, params?: Record<string, unknown>): Promise<T>;
  /** Invoke an HTTP route (automatically scoped under host.basePath when mounted in OpenClaw) */
  requestHttp<T = unknown>(path: string, options?: OpenClawHttpRequestOptions): Promise<T>;
  /** Subscribe to Gateway events (no-op disposer in standalone mode) */
  onEvent(event: string, listener: (payload: unknown) => void): OpenClawDisposer;
  /** Whether Gateway RPC calls are available in the current runtime */
  readonly supportsRpc: boolean;
}

export interface OpenClawHostSnapshot {
  mode: OpenClawTransportMode;
  pluginId: string;
  basePath: string;
  locale: string;
  connected: boolean;
  canRead: boolean;
  canWrite: boolean;
  canAdmin: boolean;
  agents: readonly OpenClawAgentSummary[];
  sessions: readonly OpenClawSessionSummary[];
}

export interface OpenClawMiddleware {
  readonly upstreamRef: typeof OPENCLAW_UPSTREAM_REF;
  readonly mode: OpenClawTransportMode;
  readonly pluginId: string;
  readonly host: OpenClawControlUiHostLike | null;
  readonly transport: OpenClawTransport;
  /** Read current normalized host snapshot */
  getHostSnapshot(): OpenClawHostSnapshot;
  /** Subscribe to host state updates (locale, agents, sessions, connection) */
  subscribeHost(listener: (snapshot: OpenClawHostSnapshot) => void): OpenClawDisposer;
  /** Register a service integration module inside this middleware */
  registerService<TApi = unknown>(module: OpenClawServiceModule<TApi>): OpenClawRegisteredService<TApi>;
  /** Retrieve a registered service module by id */
  getService<TApi = unknown>(id: string): OpenClawRegisteredService<TApi> | undefined;
  /** List registered service module ids */
  listServices(): string[];
  /** Register a Control UI page via the host (safe no-op in standalone mode) */
  registerPage(page: { id: string; label: string; mount: OpenClawControlUiView }): OpenClawDisposer;
  /** Register a Control UI navigation item via the host (safe no-op in standalone mode) */
  registerNavigation(item: OpenClawNavigationItem): OpenClawDisposer;
  /** Send a toast notification through OpenClaw if hosted */
  notify(message: string, severity?: 'info' | 'error'): void;
  /** Redact sensitive strings through OpenClaw's redactor if available */
  redact(text: string): string;
  /** Cleanly dispose all registered services, subscriptions, and listeners */
  dispose(): void;
}

export interface OpenClawServiceModule<TApi = unknown> {
  readonly id: string;
  readonly version: string;
  readonly apiPrefix: string;
  readonly rpcNamespace: string;
  activate(middleware: OpenClawMiddleware): {
    api: TApi;
    dispose?: OpenClawDisposer;
  };
}

export interface OpenClawRegisteredService<TApi = unknown> {
  readonly id: string;
  readonly version: string;
  readonly api: TApi;
  dispose(): void;
}
