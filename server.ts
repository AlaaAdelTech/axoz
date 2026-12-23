/**
 * @file server.ts
 * @description Axoz Hub server — hosts Axoz Official Integrations alongside a hardened,
 * cached read proxy to the official OpenClaw ClawHub registry (`https://clawhub.ai`).
 */

import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { OFFICIAL_INTEGRATIONS, type HubKind } from './server/officialCatalog.ts';
import { HubStore, type InstallSource } from './server/hubStore.ts';

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const CLAWHUB_ORIGIN = 'https://clawhub.ai';
const UPSTREAM_TIMEOUT_MS = 9000;
const CACHE_TTL_MS = 60_000;

const hubStore = new HubStore();
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

// Simple bounded in-memory cache for read-only ClawHub registry responses
const registryCache = new Map<string, { expiresAt: number; data: unknown }>();
function getCached<T>(key: string): T | null {
  const entry = registryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    registryCache.delete(key);
    return null;
  }
  return entry.data as T;
}
function setCached(key: string, data: unknown): void {
  if (registryCache.size > 120) {
    const oldest = registryCache.keys().next().value;
    if (oldest) registryCache.delete(oldest);
  }
  registryCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, data });
}

function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}

function isBlockedIpAddress(ip: string): boolean {
  const normalized = ip.toLowerCase().startsWith('::ffff:') ? ip.slice(7) : ip.toLowerCase();
  const version = net.isIP(normalized);
  if (version === 4) {
    const [a, b] = normalized.split('.').map(Number);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (version === 6) {
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd') || normalized.startsWith('fe80:')) return true;
    return false;
  }
  return true;
}

async function validatePublicHttpsUrl(rawUrl: string): Promise<{ ok: true; url: URL } | { ok: false; error: string }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, error: 'Invalid URL format.' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only HTTPS manifest URLs are permitted.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'URLs with embedded credentials are not allowed.' };
  }
  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.local')) {
    return { ok: false, error: 'Private or local hosts are blocked.' };
  }
  if (net.isIP(hostname)) {
    if (isBlockedIpAddress(hostname)) {
      return { ok: false, error: 'Private or loopback IP addresses are blocked.' };
    }
    return { ok: true, url: parsed };
  }
  try {
    const records = await dns.lookup(hostname, { all: true, verbatim: true });
    if (!records.length || records.some((r) => isBlockedIpAddress(r.address))) {
      return { ok: false, error: 'Host resolves to a restricted network address.' };
    }
  } catch {
    return { ok: false, error: 'Could not resolve target hostname.' };
  }
  return { ok: true, url: parsed };
}

async function fetchClawHubJson(pathnameWithQuery: string): Promise<Record<string, unknown>> {
  const cached = getCached<Record<string, unknown>>(pathnameWithQuery);
  if (cached) return cached;

  const target = new URL(pathnameWithQuery, CLAWHUB_ORIGIN);
  if (target.origin !== CLAWHUB_ORIGIN) {
    throw new Error('Blocked unexpected upstream origin.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const resp = await fetch(target, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'AxozHub/1.0 (+https://axoz.ai)',
      },
      redirect: 'error',
      signal: controller.signal,
    });
    if (!resp.ok) {
      const err = new Error(`ClawHub registry responded with HTTP ${resp.status}`);
      (err as Error & { status?: number }).status = 502;
      throw err;
    }
    const json = (await resp.json()) as Record<string, unknown>;
    setCached(pathnameWithQuery, json);
    return json;
  } finally {
    clearTimeout(timer);
  }
}

const ALLOWED_AVATAR_HOST = (host: string) =>
  host === 'avatars.githubusercontent.com' ||
  (host.endsWith('.convex.cloud') && /^[a-z0-9-]+\.convex\.cloud$/i.test(host));

function resolveSafeRegistryIcon(rawIcon: unknown, rawOwnerImage: unknown): string | null {
  if (typeof rawIcon === 'string' && /^\/api\/v1\/skill-icons\/[a-f0-9]{16,128}$/i.test(rawIcon)) {
    return `/api/hub/clawhub/icon?path=${encodeURIComponent(rawIcon)}`;
  }
  if (typeof rawOwnerImage === 'string' && /^https:\/\//i.test(rawOwnerImage)) {
    try {
      const parsed = new URL(rawOwnerImage);
      if (parsed.protocol === 'https:' && ALLOWED_AVATAR_HOST(parsed.hostname.toLowerCase())) {
        return `/api/hub/clawhub/avatar?url=${encodeURIComponent(parsed.toString())}`;
      }
    } catch {
      return null;
    }
  }
  return null;
}

function normalizeSkillItem(raw: Record<string, unknown>) {
  const slug = String(raw.slug || raw.name || '').slice(0, 160);
  const ownerHandle = String(raw.ownerHandle || 'community').slice(0, 80);
  const latestVersionObj =
    raw.latestVersion && typeof raw.latestVersion === 'object'
      ? (raw.latestVersion as Record<string, unknown>)
      : null;
  const tagsObj = raw.tags && typeof raw.tags === 'object' ? (raw.tags as Record<string, unknown>) : null;
  const stats = raw.stats && typeof raw.stats === 'object' ? (raw.stats as Record<string, unknown>) : {};
  const rawCategories = Array.isArray(raw.categories) ? raw.categories : [];
  const safeIcon = resolveSafeRegistryIcon(raw.icon, raw.ownerImage);

  return {
    id: `clawhub:skill:${ownerHandle}/${slug}`,
    slug,
    displayName: String(raw.displayName || slug).slice(0, 160),
    summary: String(raw.summary || '').slice(0, 500),
    ownerHandle,
    categories: rawCategories.filter((c): c is string => typeof c === 'string').slice(0, 4),
    topics: Array.isArray(raw.topics)
      ? raw.topics.filter((t): t is string => typeof t === 'string').slice(0, 6)
      : [],
    version: String(latestVersionObj?.version || tagsObj?.latest || raw.latestVersion || 'latest').slice(0, 64),
    license: typeof latestVersionObj?.license === 'string' ? latestVersionObj.license.slice(0, 64) : null,
    changelog: typeof latestVersionObj?.changelog === 'string' ? latestVersionObj.changelog.slice(0, 1200) : null,
    stats: {
      downloads: Number(stats.downloads || 0),
      installs: Number(stats.installs || 0),
      stars: Number(stats.stars || 0),
      versions: Number(stats.versions || 1),
    },
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : null,
    iconUrl: safeIcon,
    kind: 'skill' as HubKind,
    source: 'clawhub' as const,
    officialOnClawHub: false,
    referenceUrl: slug ? `${CLAWHUB_ORIGIN}/${encodeURIComponent(ownerHandle)}/skills/${encodeURIComponent(slug)}` : CLAWHUB_ORIGIN,
    cliCommand: `clawhub install ${slug}`,
  };
}

function normalizePackageItem(raw: Record<string, unknown>) {
  const name = String(raw.name || raw.slug || '').slice(0, 160);
  const ownerHandle = String(raw.ownerHandle || 'community').slice(0, 80);
  const family = String(raw.family || 'code-plugin');
  const stats = raw.stats && typeof raw.stats === 'object' ? (raw.stats as Record<string, unknown>) : {};
  const topics = Array.isArray(raw.topics) ? raw.topics.filter((t): t is string => typeof t === 'string') : [];
  const isMcp = topics.some((t) => t.toLowerCase() === 'mcp') || name.toLowerCase().includes('mcp');
  const kind: HubKind =
    family === 'skill' ? 'skill' : isMcp ? 'mcp-server' : 'plugin';
  const safeIcon = resolveSafeRegistryIcon(raw.icon, raw.ownerImage);

  return {
    id: `clawhub:pkg:${name}`,
    slug: name,
    displayName: String(raw.displayName || name).slice(0, 160),
    summary: String(raw.summary || '').slice(0, 500),
    ownerHandle,
    categories: Array.isArray(raw.categories)
      ? raw.categories.filter((c): c is string => typeof c === 'string').slice(0, 4)
      : [],
    topics: topics.slice(0, 6),
    version: String(raw.latestVersion || 'latest').slice(0, 64),
    family,
    verificationTier: typeof raw.verificationTier === 'string' ? raw.verificationTier : null,
    isOfficialOnClawHub: Boolean(raw.isOfficial || raw.ownerOfficial),
    stats: {
      downloads: Number(stats.downloads || 0),
      installs: Number(stats.installs || 0),
      stars: Number(stats.stars || 0),
      versions: Number(stats.versions || 1),
    },
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : null,
    iconUrl: safeIcon,
    kind,
    source: 'clawhub' as const,
    referenceUrl: `${CLAWHUB_ORIGIN}`,
    cliCommand: `openclaw plugins install ${name}`,
  };
}

function normalizeSearchItem(raw: Record<string, unknown>) {
  const native = raw.native && typeof raw.native === 'object' ? (raw.native as Record<string, unknown>) : {};
  const ownerObj = native.owner && typeof native.owner === 'object' ? (native.owner as Record<string, unknown>) : {};
  const skillObj = native.skill && typeof native.skill === 'object' ? (native.skill as Record<string, unknown>) : {};
  const installObj = raw.install && typeof raw.install === 'object' ? (raw.install as Record<string, unknown>) : {};
  const linksObj = raw.links && typeof raw.links === 'object' ? (raw.links as Record<string, unknown>) : {};
  const metrics = raw.metrics && typeof raw.metrics === 'object' ? (raw.metrics as Record<string, unknown>) : {};

  const ownerHandle = String(native.ownerHandle || ownerObj.handle || 'community').slice(0, 80);
  const reference = String(installObj.reference || skillObj.slug || raw.displayName || '').slice(0, 180);
  const slug = String(skillObj.slug || reference.split('/').pop() || reference).slice(0, 160);
  const canonical = typeof linksObj.canonical === 'string' && linksObj.canonical.startsWith('/')
    ? `${CLAWHUB_ORIGIN}${linksObj.canonical}`
    : CLAWHUB_ORIGIN;
  const safeIcon = resolveSafeRegistryIcon(raw.icon, ownerObj.image || raw.ownerImage);

  return {
    id: `clawhub:skill:${ownerHandle}/${slug}`,
    slug,
    displayName: String(raw.displayName || slug).slice(0, 160),
    summary: String(skillObj.summary || '').slice(0, 500),
    ownerHandle,
    categories: Array.isArray(raw.categories)
      ? raw.categories.filter((c): c is string => typeof c === 'string').slice(0, 4)
      : [],
    topics: [],
    version: String((raw.tags as Record<string, unknown> | undefined)?.latest || 'latest').slice(0, 64),
    stats: {
      downloads: Number(raw.downloads || 0),
      installs: Number(metrics.rolling60DayInstalls || 0),
      stars: Number(metrics.bookmarks || 0),
      versions: 1,
    },
    updatedAt: typeof metrics.updatedAt === 'number' ? metrics.updatedAt : null,
    iconUrl: safeIcon,
    kind: slug.toLowerCase().includes('mcp') ? ('mcp-server' as HubKind) : ('skill' as HubKind),
    source: 'clawhub' as const,
    officialOnClawHub: Boolean(ownerObj.official),
    referenceUrl: canonical,
    cliCommand: `clawhub install ${slug}`,
  };
}

// ── Routes ───────────────────────────────────────────────────────────────────

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'axoz-hub' });
});

app.get('/api/hub/official', (_req, res) => {
  res.json({ ok: true, items: OFFICIAL_INTEGRATIONS });
});

app.get(
  '/api/hub/clawhub/skills',
  asyncHandler(async (req, res) => {
    const allowedSorts = new Set(['downloads', 'stars', 'updated', 'createdAt', 'name']);
    const sortRaw = String(req.query.sort || 'downloads');
    const sort = allowedSorts.has(sortRaw) ? sortRaw : 'downloads';
    const limit = Math.min(36, Math.max(1, Number(req.query.limit || 18)));
    const cursor = typeof req.query.cursor === 'string' && req.query.cursor.length <= 512 ? req.query.cursor : '';

    const params = new URLSearchParams({ limit: String(limit), sort });
    if (cursor) params.set('cursor', cursor);

    try {
      const data = await fetchClawHubJson(`/api/v1/skills?${params.toString()}`);
      const rawItems = Array.isArray(data.items) ? (data.items as Record<string, unknown>[]) : [];
      res.json({
        ok: true,
        registry: CLAWHUB_ORIGIN,
        items: rawItems.map(normalizeSkillItem),
        nextCursor: typeof data.nextCursor === 'string' ? data.nextCursor : null,
      });
    } catch (error) {
      res.status(502).json({
        ok: false,
        registry: CLAWHUB_ORIGIN,
        error: error instanceof Error ? error.message : 'Unable to reach ClawHub registry.',
        items: [],
        nextCursor: null,
      });
    }
  })
);

app.get(
  '/api/hub/clawhub/packages',
  asyncHandler(async (req, res) => {
    const allowedFamilies = new Set(['code-plugin', 'bundle-plugin', 'skill']);
    const familyRaw = String(req.query.family || 'code-plugin');
    const family = allowedFamilies.has(familyRaw) ? familyRaw : 'code-plugin';
    const limit = Math.min(36, Math.max(1, Number(req.query.limit || 18)));
    const cursor = typeof req.query.cursor === 'string' && req.query.cursor.length <= 512 ? req.query.cursor : '';

    const params = new URLSearchParams({ limit: String(limit), family });
    if (cursor) params.set('cursor', cursor);

    try {
      const data = await fetchClawHubJson(`/api/v1/packages?${params.toString()}`);
      const rawItems = Array.isArray(data.items) ? (data.items as Record<string, unknown>[]) : [];
      res.json({
        ok: true,
        registry: CLAWHUB_ORIGIN,
        family,
        items: rawItems.map(normalizePackageItem),
        nextCursor: typeof data.nextCursor === 'string' ? data.nextCursor : null,
      });
    } catch (error) {
      res.status(502).json({
        ok: false,
        registry: CLAWHUB_ORIGIN,
        error: error instanceof Error ? error.message : 'Unable to reach ClawHub packages registry.',
        items: [],
        nextCursor: null,
      });
    }
  })
);

app.get(
  '/api/hub/clawhub/search',
  asyncHandler(async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 120);
    if (!q) {
      res.json({ ok: true, items: [] });
      return;
    }
    const limit = Math.min(30, Math.max(1, Number(req.query.limit || 18)));
    const params = new URLSearchParams({ q, limit: String(limit) });

    try {
      const data = await fetchClawHubJson(`/api/v1/search?${params.toString()}`);
      const rawResults = Array.isArray(data.results) ? (data.results as Record<string, unknown>[]) : [];
      res.json({
        ok: true,
        registry: CLAWHUB_ORIGIN,
        items: rawResults.map(normalizeSearchItem),
      });
    } catch (error) {
      res.status(502).json({
        ok: false,
        registry: CLAWHUB_ORIGIN,
        error: error instanceof Error ? error.message : 'Search request to ClawHub failed.',
        items: [],
      });
    }
  })
);

app.get(
  '/api/hub/clawhub/skills/:slug',
  asyncHandler(async (req, res) => {
    const slug = String(req.params.slug || '').trim();
    if (!/^[a-zA-Z0-9._-]{1,120}$/.test(slug)) {
      res.status(400).json({ ok: false, error: 'Invalid skill slug.' });
      return;
    }
    try {
      const data = await fetchClawHubJson(`/api/v1/skills/${encodeURIComponent(slug)}`);
      const skill = data.skill && typeof data.skill === 'object' ? (data.skill as Record<string, unknown>) : {};
      const owner = data.owner && typeof data.owner === 'object' ? (data.owner as Record<string, unknown>) : {};
      const latest = data.latestVersion && typeof data.latestVersion === 'object'
        ? (data.latestVersion as Record<string, unknown>)
        : {};
      const stats = skill.stats && typeof skill.stats === 'object' ? (skill.stats as Record<string, unknown>) : {};

      res.json({
        ok: true,
        detail: {
          slug: String(skill.slug || slug),
          displayName: String(skill.displayName || slug),
          summary: String(skill.summary || ''),
          description: typeof skill.description === 'string' ? skill.description.slice(0, 12_000) : '',
          ownerHandle: String(owner.handle || skill.ownerHandle || 'community'),
          ownerDisplayName: String(owner.displayName || owner.handle || 'Community Author'),
          version: String(latest.version || 'latest'),
          changelog: typeof latest.changelog === 'string' ? latest.changelog.slice(0, 2000) : '',
          license: typeof latest.license === 'string' ? latest.license : null,
          stats: {
            downloads: Number(stats.downloads || 0),
            installs: Number(stats.installs || 0),
            stars: Number(stats.stars || 0),
            versions: Number(stats.versions || 1),
          },
          isSuspicious: Boolean(skill.isSuspicious),
          referenceUrl: `${CLAWHUB_ORIGIN}/${encodeURIComponent(String(owner.handle || 'community'))}/skills/${encodeURIComponent(slug)}`,
          cliCommand: `clawhub install ${slug}`,
        },
      });
    } catch (error) {
      res.status(502).json({
        ok: false,
        error: error instanceof Error ? error.message : 'Unable to fetch skill details from ClawHub.',
      });
    }
  })
);

app.get(
  '/api/hub/clawhub/mcp',
  asyncHandler(async (_req, res) => {
    try {
      const [searchData, codeData, bundleData] = await Promise.all([
        fetchClawHubJson('/api/v1/search?q=mcp&limit=24'),
        fetchClawHubJson('/api/v1/packages?family=code-plugin&limit=24'),
        fetchClawHubJson('/api/v1/packages?family=bundle-plugin&limit=24'),
      ]);

      type McpListItem = (ReturnType<typeof normalizePackageItem> | ReturnType<typeof normalizeSearchItem>) & {
        kind: HubKind;
      };
      const merged = new Map<string, McpListItem>();

      const addIfMcp = (
        item: ReturnType<typeof normalizePackageItem> | ReturnType<typeof normalizeSearchItem>,
        forceMcp = false
      ) => {
        const hay = `${item.slug} ${item.displayName} ${item.summary} ${item.topics.join(' ')}`.toLowerCase();
        if (!forceMcp && !hay.includes('mcp')) return;
        if (!merged.has(item.id)) {
          merged.set(item.id, { ...item, kind: 'mcp-server' });
        }
      };

      for (const raw of (Array.isArray(codeData.items) ? codeData.items : []) as Record<string, unknown>[]) {
        addIfMcp(normalizePackageItem(raw));
      }
      for (const raw of (Array.isArray(bundleData.items) ? bundleData.items : []) as Record<string, unknown>[]) {
        addIfMcp(normalizePackageItem(raw));
      }
      for (const raw of (Array.isArray(searchData.results) ? searchData.results : []) as Record<string, unknown>[]) {
        addIfMcp(normalizeSearchItem(raw), true);
      }

      const items = [...merged.values()].sort((a, b) => (b.stats?.downloads || 0) - (a.stats?.downloads || 0));
      res.json({ ok: true, registry: CLAWHUB_ORIGIN, items });
    } catch (error) {
      res.status(502).json({
        ok: false,
        registry: CLAWHUB_ORIGIN,
        error: error instanceof Error ? error.message : 'Unable to reach ClawHub MCP listings.',
        items: [],
      });
    }
  })
);

app.get(
  '/api/hub/categories',
  asyncHandler(async (_req, res) => {
    const counts = new Map<string, { id: string; officialCount: number; clawhubCount: number }>();
    const bump = (rawCat: string, source: 'official' | 'clawhub') => {
      const id = rawCat.trim().toLowerCase().slice(0, 40);
      if (!id) return;
      const cur = counts.get(id) || { id, officialCount: 0, clawhubCount: 0 };
      if (source === 'official') cur.officialCount += 1;
      else cur.clawhubCount += 1;
      counts.set(id, cur);
    };

    for (const item of OFFICIAL_INTEGRATIONS) bump(item.category, 'official');

    try {
      const [skillsData, codeData, bundleData] = await Promise.all([
        fetchClawHubJson('/api/v1/skills?limit=30&sort=downloads'),
        fetchClawHubJson('/api/v1/packages?limit=24&family=code-plugin'),
        fetchClawHubJson('/api/v1/packages?limit=24&family=bundle-plugin'),
      ]);
      const all = [
        ...(Array.isArray(skillsData.items) ? skillsData.items : []),
        ...(Array.isArray(codeData.items) ? codeData.items : []),
        ...(Array.isArray(bundleData.items) ? bundleData.items : []),
      ] as Record<string, unknown>[];

      for (const raw of all) {
        if (Array.isArray(raw.categories)) {
          for (const c of raw.categories) {
            if (typeof c === 'string') bump(c, 'clawhub');
          }
        }
      }
    } catch {
      // gracefully return official categories if upstream is momentarily unreachable
    }

    const items = [...counts.values()]
      .map((entry) => ({ ...entry, total: entry.officialCount + entry.clawhubCount }))
      .sort((a, b) => b.total - a.total);

    res.json({ ok: true, items });
  })
);

app.get(
  '/api/hub/clawhub/avatar',
  asyncHandler(async (req, res) => {
    const rawUrl = String(req.query.url || '');
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).end();
      return;
    }
    if (parsed.protocol !== 'https:' || !ALLOWED_AVATAR_HOST(parsed.hostname.toLowerCase())) {
      res.status(400).end();
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const upstream = await fetch(parsed, { redirect: 'error', signal: controller.signal });
      if (!upstream.ok) {
        res.status(404).end();
        return;
      }
      const contentType = upstream.headers.get('content-type') || 'image/png';
      if (!contentType.startsWith('image/')) {
        res.status(400).end();
        return;
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.length > 1_048_576) {
        res.status(413).end();
        return;
      }
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buf);
    } catch {
      res.status(404).end();
    } finally {
      clearTimeout(timer);
    }
  })
);

app.get(
  '/api/hub/clawhub/icon',
  asyncHandler(async (req, res) => {
    const iconPath = String(req.query.path || '');
    if (!/^\/api\/v1\/skill-icons\/[a-f0-9]{16,128}$/i.test(iconPath)) {
      res.status(400).end();
      return;
    }
    const target = new URL(iconPath, CLAWHUB_ORIGIN);
    if (target.origin !== CLAWHUB_ORIGIN) {
      res.status(400).end();
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const upstream = await fetch(target, { redirect: 'error', signal: controller.signal });
      if (!upstream.ok) {
        res.status(404).end();
        return;
      }
      const contentType = upstream.headers.get('content-type') || 'image/png';
      if (!contentType.startsWith('image/')) {
        res.status(400).end();
        return;
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buf);
    } catch {
      res.status(404).end();
    } finally {
      clearTimeout(timer);
    }
  })
);

// ── Installed Library & Custom Manifest Importer ─────────────────────────────

app.get(
  '/api/hub/installed',
  asyncHandler(async (_req, res) => {
    const items = await hubStore.list();
    res.json({ ok: true, items });
  })
);

app.post(
  '/api/hub/installed',
  asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const sourceRaw = String(body.source || 'official');
    const source: InstallSource =
      sourceRaw === 'official' || sourceRaw === 'clawhub' || sourceRaw === 'custom'
        ? sourceRaw
        : 'custom';
    const allowedKinds = new Set<HubKind>(['integration', 'channel', 'skill', 'mcp-server', 'plugin']);
    const kind: HubKind = allowedKinds.has(body.kind) ? body.kind : 'skill';

    if (!body.id || !body.displayName) {
      res.status(400).json({ ok: false, error: 'Integration id and displayName are required.' });
      return;
    }

    const installed = await hubStore.install({
      id: String(body.id),
      slug: String(body.slug || body.id),
      displayName: String(body.displayName),
      summary: String(body.summary || ''),
      source,
      kind,
      category: String(body.category || 'other'),
      version: String(body.version || '1.0.0'),
      ownerHandle: String(body.ownerHandle || (source === 'official' ? 'Axoz Core' : 'community')),
      referenceUrl: typeof body.referenceUrl === 'string' ? body.referenceUrl : null,
      cliCommand: typeof body.cliCommand === 'string' ? body.cliCommand : null,
      acceptedCommunityRisk: Boolean(body.acceptedCommunityRisk),
      scopes: Array.isArray(body.scopes) ? body.scopes : [],
      config: body.config && typeof body.config === 'object' ? body.config : {},
      permissions: body.permissions && typeof body.permissions === 'object' ? body.permissions : undefined,
    });
    res.status(201).json({ ok: true, item: installed });
  })
);

app.post(
  '/api/hub/installed/pause-community',
  asyncHandler(async (_req, res) => {
    const result = await hubStore.pauseAllCommunity();
    res.json({ ok: true, pausedCount: result.pausedCount, items: result.items });
  })
);

app.patch(
  '/api/hub/installed/:id',
  asyncHandler(async (req, res) => {
    const id = decodeURIComponent(String(req.params.id || ''));
    const updated = await hubStore.update(id, {
      enabled: typeof req.body?.enabled === 'boolean' ? req.body.enabled : undefined,
      config: req.body?.config && typeof req.body.config === 'object' ? req.body.config : undefined,
      permissions:
        req.body?.permissions && typeof req.body.permissions === 'object'
          ? req.body.permissions
          : undefined,
    });
    if (!updated) {
      res.status(404).json({ ok: false, error: 'Installed integration not found.' });
      return;
    }
    res.json({ ok: true, item: updated });
  })
);

app.delete(
  '/api/hub/installed/:id',
  asyncHandler(async (req, res) => {
    const id = decodeURIComponent(String(req.params.id || ''));
    const removed = await hubStore.remove(id);
    if (!removed) {
      res.status(404).json({ ok: false, error: 'Installed integration not found.' });
      return;
    }
    res.json({ ok: true });
  })
);

app.get(
  '/api/hub/settings',
  asyncHandler(async (_req, res) => {
    const settings = await hubStore.getSettings();
    res.json({ ok: true, settings });
  })
);

app.patch(
  '/api/hub/settings',
  asyncHandler(async (req, res) => {
    const settings = await hubStore.updateSettings(req.body || {});
    res.json({ ok: true, settings });
  })
);

app.get(
  '/api/hub/audit',
  asyncHandler(async (_req, res) => {
    const entries = await hubStore.getAudit();
    res.json({ ok: true, entries });
  })
);

app.delete(
  '/api/hub/audit',
  asyncHandler(async (_req, res) => {
    await hubStore.clearAudit();
    res.json({ ok: true });
  })
);

app.get(
  '/api/hub/export',
  asyncHandler(async (_req, res) => {
    const bundle = await hubStore.exportBundle();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="axoz-hub-config-bundle.json"');
    res.send(JSON.stringify(bundle, null, 2));
  })
);

app.post(
  '/api/hub/import-manifest',
  asyncHandler(async (req, res) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    const rawJson = typeof req.body?.manifest === 'string' ? req.body.manifest.trim() : '';
    const acceptedCommunityRisk = Boolean(req.body?.acceptedCommunityRisk);

    let parsedManifest: Record<string, unknown>;
    let referenceUrl: string | null = null;

    if (rawUrl) {
      const check = await validatePublicHttpsUrl(rawUrl);
      if (!check.ok) {
        res.status(400).json({ ok: false, error: check.error });
        return;
      }
      referenceUrl = check.url.toString();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      try {
        const upstream = await fetch(check.url, {
          headers: { Accept: 'application/json' },
          redirect: 'error',
          signal: controller.signal,
        });
        if (!upstream.ok) {
          res.status(502).json({ ok: false, error: `Manifest URL returned HTTP ${upstream.status}` });
          return;
        }
        const text = await upstream.text();
        if (text.length > 256_000) {
          res.status(400).json({ ok: false, error: 'Manifest payload exceeds 256 KB limit.' });
          return;
        }
        parsedManifest = JSON.parse(text) as Record<string, unknown>;
      } catch (err) {
        res.status(400).json({
          ok: false,
          error: err instanceof Error ? `Could not load manifest JSON: ${err.message}` : 'Invalid manifest URL.',
        });
        return;
      } finally {
        clearTimeout(timer);
      }
    } else if (rawJson) {
      if (rawJson.length > 256_000) {
        res.status(400).json({ ok: false, error: 'Manifest payload exceeds 256 KB limit.' });
        return;
      }
      try {
        parsedManifest = JSON.parse(rawJson) as Record<string, unknown>;
      } catch {
        res.status(400).json({ ok: false, error: 'Invalid JSON manifest syntax.' });
        return;
      }
    } else {
      res.status(400).json({ ok: false, error: 'Provide either a manifest JSON snippet or an HTTPS URL.' });
      return;
    }

    if (!parsedManifest || typeof parsedManifest !== 'object' || Array.isArray(parsedManifest)) {
      res.status(400).json({ ok: false, error: 'Manifest root must be a JSON object.' });
      return;
    }

    const name = String(parsedManifest.name || parsedManifest.displayName || parsedManifest.id || '').trim();
    if (!name) {
      res.status(400).json({ ok: false, error: 'Manifest must include a "name", "displayName", or "id" field.' });
      return;
    }

    const slug = String(parsedManifest.id || name)
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'custom-integration';

    const rawKind = String(parsedManifest.kind || parsedManifest.type || 'plugin');
    const kind: HubKind =
      rawKind === 'mcp' || rawKind === 'mcp-server'
        ? 'mcp-server'
        : rawKind === 'skill'
          ? 'skill'
          : rawKind === 'channel'
            ? 'channel'
            : rawKind === 'integration'
              ? 'integration'
              : 'plugin';

    const previewOnly = Boolean(req.body?.previewOnly);
    const preview = {
      id: `custom:${slug}`,
      slug,
      displayName: String(parsedManifest.displayName || parsedManifest.name || slug).slice(0, 140),
      summary: String(parsedManifest.description || parsedManifest.summary || 'Custom imported manifest').slice(0, 500),
      version: String(parsedManifest.version || '1.0.0').slice(0, 48),
      ownerHandle: String(parsedManifest.author || parsedManifest.owner || 'custom').slice(0, 80),
      kind,
      category: String(parsedManifest.category || 'developer').slice(0, 48),
      scopes: Array.isArray(parsedManifest.scopes)
        ? parsedManifest.scopes.filter((s): s is string => typeof s === 'string').slice(0, 16)
        : [],
      referenceUrl,
    };

    if (previewOnly) {
      res.json({ ok: true, preview });
      return;
    }

    const installed = await hubStore.install({
      ...preview,
      source: 'custom',
      acceptedCommunityRisk,
    });
    res.status(201).json({ ok: true, item: installed });
  })
);

app.use('/api', (_req, res) => {
  res.status(404).json({ ok: false, error: 'API endpoint not found' });
});

app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  const statusCode =
    typeof (err as { status?: number })?.status === 'number'
      ? (err as { status: number }).status
      : 500;
  if (req.path.startsWith('/api')) {
    res.status(statusCode).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Internal server error',
    });
    return;
  }
  next(err);
});

async function startServer() {
  await hubStore.load();

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, HOST, () => {
    console.log(`Axoz Hub listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Axoz Hub:', err);
  process.exit(1);
});
