import type {
  OpenClawControlUiHostLike,
  OpenClawDisposer,
  OpenClawHttpRequestOptions,
  OpenClawTransport,
} from './types.ts';

function normalizeBasePath(basePath: string | undefined): string {
  if (!basePath) return '';
  const trimmed = basePath.trim().replace(/\/+$/, '');
  if (!trimmed || trimmed === '/') return '';
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

function joinUrlPath(basePath: string, path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (!basePath) return normalizedPath;
  if (normalizedPath.startsWith(`${basePath}/`) || normalizedPath === basePath) {
    return normalizedPath;
  }
  return `${basePath}${normalizedPath}`;
}

async function performHttpJson<T>(
  url: string,
  options: OpenClawHttpRequestOptions = {},
  fetchImpl: typeof fetch = fetch
): Promise<T> {
  const res = await fetchImpl(url, {
    method: options.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    ...(options.signal ? { signal: options.signal } : {}),
  });

  const data = (await res.json().catch(() => ({}))) as T & { ok?: boolean; error?: string };
  if (!res.ok || data?.ok === false) {
    const err = new Error(data?.error || `HTTP ${res.status}`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return data;
}

/**
 * Transport wired directly to a real OpenClaw `ControlUiHost` instance.
 * Supports both Gateway RPC (`host.request`) and HTTP requests scoped under
 * `host.basePath` (e.g. `/openclaw/api/customer-service/...`).
 */
export function createOpenClawHostTransport(
  host: OpenClawControlUiHostLike,
  options: { fetchImpl?: typeof fetch } = {}
): OpenClawTransport {
  const basePath = normalizeBasePath(host.basePath);
  const fetchImpl = options.fetchImpl ?? fetch;

  return {
    mode: 'openclaw-host',
    basePath,
    supportsRpc: typeof host.request === 'function',
    async requestRpc<T = unknown>(method: string, params?: Record<string, unknown>): Promise<T> {
      return host.request<T>(method, params);
    },
    async requestHttp<T = unknown>(
      path: string,
      reqOptions?: OpenClawHttpRequestOptions
    ): Promise<T> {
      return performHttpJson<T>(joinUrlPath(basePath, path), reqOptions, fetchImpl);
    },
    onEvent(event: string, listener: (payload: unknown) => void): OpenClawDisposer {
      return host.onEvent(event, listener);
    },
  };
}

/**
 * Transport for standalone development / embedded preview outside OpenClaw.
 * Routes HTTP calls cleanly to the local Express backend without requiring
 * an active OpenClaw Gateway WebSocket connection.
 */
export function createStandaloneHttpTransport(
  options: { basePath?: string; fetchImpl?: typeof fetch } = {}
): OpenClawTransport {
  const basePath = normalizeBasePath(options.basePath);
  const fetchImpl = options.fetchImpl ?? fetch;

  return {
    mode: 'standalone-http',
    basePath,
    supportsRpc: false,
    async requestRpc<T = unknown>(method: string): Promise<T> {
      throw new Error(
        `OpenClaw Gateway RPC method "${method}" is unavailable in standalone HTTP mode.`
      );
    },
    async requestHttp<T = unknown>(
      path: string,
      reqOptions?: OpenClawHttpRequestOptions
    ): Promise<T> {
      return performHttpJson<T>(joinUrlPath(basePath, path), reqOptions, fetchImpl);
    },
    onEvent(): OpenClawDisposer {
      return () => {};
    },
  };
}
