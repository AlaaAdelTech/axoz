import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { HubCategory, HubKind } from './officialCatalog.ts';

export type InstallSource = 'official' | 'clawhub' | 'custom';
export type AccessMode = 'workspace' | 'restricted' | 'sandbox';

export interface IntegrationPermissions {
  accessMode: AccessMode;
  allowedScopes: string[];
  allowExternalNetwork: boolean;
  requireApprovalForWrites: boolean;
  timeoutSeconds: number;
  rateLimitPerMinute: number;
  allowedHosts: string[];
}

export interface InstalledHubItem {
  id: string;
  slug: string;
  displayName: string;
  summary: string;
  source: InstallSource;
  kind: HubKind;
  category: HubCategory | string;
  version: string;
  ownerHandle: string;
  referenceUrl: string | null;
  cliCommand: string | null;
  enabled: boolean;
  installedAt: string;
  acceptedCommunityRisk: boolean;
  riskAcknowledgedAt: string | null;
  scopes: string[];
  config: Record<string, string>;
  permissions: IntegrationPermissions;
}

export interface HubWorkspaceSettings {
  allowClawHubImports: boolean;
  allowCustomManifests: boolean;
  defaultCommunityAccessMode: AccessMode;
  globalRequireApprovalForWrites: boolean;
  blockUnverifiedExternalNetwork: boolean;
  defaultTimeoutSeconds: number;
  defaultRateLimitPerMinute: number;
  updatedAt: string;
}

export type AuditAction =
  | 'install'
  | 'toggle'
  | 'update_config'
  | 'update_permissions'
  | 'pause_community'
  | 'update_settings'
  | 'remove';

export interface HubAuditEntry {
  id: string;
  action: AuditAction;
  targetId: string;
  targetName: string;
  source: InstallSource | 'workspace';
  summary: string;
  timestamp: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'hub-installed.json');

const DEFAULT_SETTINGS: HubWorkspaceSettings = {
  allowClawHubImports: true,
  allowCustomManifests: true,
  defaultCommunityAccessMode: 'sandbox',
  globalRequireApprovalForWrites: true,
  blockUnverifiedExternalNetwork: false,
  defaultTimeoutSeconds: 30,
  defaultRateLimitPerMinute: 60,
  updatedAt: new Date(0).toISOString(),
};

function assertInsideDataDir(targetPath: string): void {
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function sanitizeAccessMode(val: unknown, fallback: AccessMode): AccessMode {
  return val === 'workspace' || val === 'restricted' || val === 'sandbox' ? val : fallback;
}

function sanitizeStringList(val: unknown, maxItems = 24, maxLen = 96): string[] {
  if (!Array.isArray(val)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of val) {
    if (typeof entry !== 'string') continue;
    const cleaned = entry.trim().slice(0, maxLen);
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
    if (out.length >= maxItems) break;
  }
  return out;
}

function sanitizeHostList(val: unknown): string[] {
  const raw = sanitizeStringList(val, 20, 128);
  return raw.filter((h) => /^[a-z0-9.-]+$/i.test(h) && !h.includes('..'));
}

function sanitizeRecord(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, 20)) {
    const key = k.trim().slice(0, 64);
    if (!/^[a-zA-Z0-9._-]+$/.test(key)) continue;
    if (typeof v === 'string') {
      result[key] = v.trim().slice(0, 512);
    }
  }
  return result;
}

function buildDefaultPermissions(
  source: InstallSource,
  scopes: string[],
  settings: HubWorkspaceSettings
): IntegrationPermissions {
  const isOfficial = source === 'official';
  return {
    accessMode: isOfficial ? 'workspace' : settings.defaultCommunityAccessMode,
    allowedScopes: [...scopes],
    allowExternalNetwork: isOfficial ? true : !settings.blockUnverifiedExternalNetwork,
    requireApprovalForWrites: settings.globalRequireApprovalForWrites || !isOfficial,
    timeoutSeconds: settings.defaultTimeoutSeconds,
    rateLimitPerMinute: settings.defaultRateLimitPerMinute,
    allowedHosts: [],
  };
}

function sanitizePermissions(
  raw: Partial<IntegrationPermissions> | undefined,
  current: IntegrationPermissions
): IntegrationPermissions {
  if (!raw || typeof raw !== 'object') return current;
  return {
    accessMode: sanitizeAccessMode(raw.accessMode, current.accessMode),
    allowedScopes: Array.isArray(raw.allowedScopes)
      ? sanitizeStringList(raw.allowedScopes, 32, 80)
      : current.allowedScopes,
    allowExternalNetwork:
      typeof raw.allowExternalNetwork === 'boolean'
        ? raw.allowExternalNetwork
        : current.allowExternalNetwork,
    requireApprovalForWrites:
      typeof raw.requireApprovalForWrites === 'boolean'
        ? raw.requireApprovalForWrites
        : current.requireApprovalForWrites,
    timeoutSeconds: clampInt(raw.timeoutSeconds, 5, 120, current.timeoutSeconds),
    rateLimitPerMinute: clampInt(raw.rateLimitPerMinute, 10, 600, current.rateLimitPerMinute),
    allowedHosts: Array.isArray(raw.allowedHosts)
      ? sanitizeHostList(raw.allowedHosts)
      : current.allowedHosts,
  };
}

export class HubStore {
  private items: InstalledHubItem[] = [];
  private settings: HubWorkspaceSettings = { ...DEFAULT_SETTINGS };
  private audit: HubAuditEntry[] = [];
  private loaded = false;

  async load(): Promise<void> {
    if (this.loaded) return;
    assertInsideDataDir(STORE_PATH);
    try {
      const content = await readFile(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(content);
      if (parsed?.settings && typeof parsed.settings === 'object') {
        this.settings = {
          allowClawHubImports:
            typeof parsed.settings.allowClawHubImports === 'boolean'
              ? parsed.settings.allowClawHubImports
              : DEFAULT_SETTINGS.allowClawHubImports,
          allowCustomManifests:
            typeof parsed.settings.allowCustomManifests === 'boolean'
              ? parsed.settings.allowCustomManifests
              : DEFAULT_SETTINGS.allowCustomManifests,
          defaultCommunityAccessMode: sanitizeAccessMode(
            parsed.settings.defaultCommunityAccessMode,
            DEFAULT_SETTINGS.defaultCommunityAccessMode
          ),
          globalRequireApprovalForWrites:
            typeof parsed.settings.globalRequireApprovalForWrites === 'boolean'
              ? parsed.settings.globalRequireApprovalForWrites
              : DEFAULT_SETTINGS.globalRequireApprovalForWrites,
          blockUnverifiedExternalNetwork:
            typeof parsed.settings.blockUnverifiedExternalNetwork === 'boolean'
              ? parsed.settings.blockUnverifiedExternalNetwork
              : DEFAULT_SETTINGS.blockUnverifiedExternalNetwork,
          defaultTimeoutSeconds: clampInt(
            parsed.settings.defaultTimeoutSeconds,
            5,
            120,
            DEFAULT_SETTINGS.defaultTimeoutSeconds
          ),
          defaultRateLimitPerMinute: clampInt(
            parsed.settings.defaultRateLimitPerMinute,
            10,
            600,
            DEFAULT_SETTINGS.defaultRateLimitPerMinute
          ),
          updatedAt:
            typeof parsed.settings.updatedAt === 'string'
              ? parsed.settings.updatedAt
              : DEFAULT_SETTINGS.updatedAt,
        };
      }
      if (Array.isArray(parsed?.items)) {
        this.items = parsed.items
          .filter(
            (item: unknown): item is Partial<InstalledHubItem> & { id: string } =>
              Boolean(item && typeof item === 'object' && typeof (item as InstalledHubItem).id === 'string')
          )
          .map((item: Partial<InstalledHubItem> & { id: string }) => {
            const source: InstallSource =
              item.source === 'official' || item.source === 'clawhub' || item.source === 'custom'
                ? item.source
                : 'custom';
            const scopes = sanitizeStringList(item.scopes, 24, 80);
            const fallbackPerms = buildDefaultPermissions(source, scopes, this.settings);
            return {
              id: item.id,
              slug: String(item.slug || item.id).slice(0, 160),
              displayName: String(item.displayName || item.id).slice(0, 160),
              summary: String(item.summary || '').slice(0, 600),
              source,
              kind: item.kind || 'plugin',
              category: String(item.category || 'other').slice(0, 64),
              version: String(item.version || 'latest').slice(0, 64),
              ownerHandle: String(item.ownerHandle || 'community').slice(0, 80),
              referenceUrl:
                typeof item.referenceUrl === 'string' && /^https:\/\//i.test(item.referenceUrl)
                  ? item.referenceUrl
                  : null,
              cliCommand: typeof item.cliCommand === 'string' ? item.cliCommand : null,
              enabled: typeof item.enabled === 'boolean' ? item.enabled : true,
              installedAt:
                typeof item.installedAt === 'string' ? item.installedAt : new Date().toISOString(),
              acceptedCommunityRisk: Boolean(item.acceptedCommunityRisk),
              riskAcknowledgedAt:
                typeof item.riskAcknowledgedAt === 'string' ? item.riskAcknowledgedAt : null,
              scopes,
              config: sanitizeRecord(item.config),
              permissions: sanitizePermissions(item.permissions, fallbackPerms),
            };
          });
      }
      if (Array.isArray(parsed?.audit)) {
        this.audit = parsed.audit.slice(0, 120).filter(
          (entry: unknown): entry is HubAuditEntry =>
            Boolean(entry && typeof entry === 'object' && typeof (entry as HubAuditEntry).id === 'string')
        );
      }
    } catch {
      this.items = [];
      this.settings = { ...DEFAULT_SETTINGS };
      this.audit = [];
    }
    this.loaded = true;
  }

  private pushAudit(
    action: AuditAction,
    targetId: string,
    targetName: string,
    source: InstallSource | 'workspace',
    summary: string
  ): void {
    const entry: HubAuditEntry = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      action,
      targetId: targetId.slice(0, 160),
      targetName: targetName.slice(0, 160),
      source,
      summary: summary.slice(0, 260),
      timestamp: new Date().toISOString(),
    };
    this.audit.unshift(entry);
    if (this.audit.length > 120) this.audit = this.audit.slice(0, 120);
  }

  private async persist(): Promise<void> {
    assertInsideDataDir(STORE_PATH);
    await mkdir(DATA_DIR, { recursive: true });
    const tmpPath = path.join(DATA_DIR, `hub-installed.${process.pid}.${Date.now()}.tmp`);
    assertInsideDataDir(tmpPath);
    await writeFile(
      tmpPath,
      JSON.stringify(
        {
          items: this.items,
          settings: this.settings,
          audit: this.audit,
          updatedAt: new Date().toISOString(),
        },
        null,
        2
      ),
      'utf-8'
    );
    await rename(tmpPath, STORE_PATH);
  }

  async list(): Promise<InstalledHubItem[]> {
    await this.load();
    return [...this.items].sort((a, b) => b.installedAt.localeCompare(a.installedAt));
  }

  async getSettings(): Promise<HubWorkspaceSettings> {
    await this.load();
    return { ...this.settings };
  }

  async updateSettings(patch: Partial<HubWorkspaceSettings>): Promise<HubWorkspaceSettings> {
    await this.load();
    this.settings = {
      allowClawHubImports:
        typeof patch.allowClawHubImports === 'boolean'
          ? patch.allowClawHubImports
          : this.settings.allowClawHubImports,
      allowCustomManifests:
        typeof patch.allowCustomManifests === 'boolean'
          ? patch.allowCustomManifests
          : this.settings.allowCustomManifests,
      defaultCommunityAccessMode: sanitizeAccessMode(
        patch.defaultCommunityAccessMode,
        this.settings.defaultCommunityAccessMode
      ),
      globalRequireApprovalForWrites:
        typeof patch.globalRequireApprovalForWrites === 'boolean'
          ? patch.globalRequireApprovalForWrites
          : this.settings.globalRequireApprovalForWrites,
      blockUnverifiedExternalNetwork:
        typeof patch.blockUnverifiedExternalNetwork === 'boolean'
          ? patch.blockUnverifiedExternalNetwork
          : this.settings.blockUnverifiedExternalNetwork,
      defaultTimeoutSeconds: clampInt(
        patch.defaultTimeoutSeconds,
        5,
        120,
        this.settings.defaultTimeoutSeconds
      ),
      defaultRateLimitPerMinute: clampInt(
        patch.defaultRateLimitPerMinute,
        10,
        600,
        this.settings.defaultRateLimitPerMinute
      ),
      updatedAt: new Date().toISOString(),
    };
    this.pushAudit(
      'update_settings',
      'workspace',
      'Workspace Policies',
      'workspace',
      `Updated defaults (mode: ${this.settings.defaultCommunityAccessMode}, timeout: ${this.settings.defaultTimeoutSeconds}s, rate: ${this.settings.defaultRateLimitPerMinute}/min).`
    );
    await this.persist();
    return { ...this.settings };
  }

  async getAudit(): Promise<HubAuditEntry[]> {
    await this.load();
    return [...this.audit];
  }

  async clearAudit(): Promise<void> {
    await this.load();
    this.audit = [];
    await this.persist();
  }

  async pauseAllCommunity(): Promise<{ pausedCount: number; items: InstalledHubItem[] }> {
    await this.load();
    let pausedCount = 0;
    for (const item of this.items) {
      if (item.source !== 'official' && item.enabled) {
        item.enabled = false;
        pausedCount += 1;
      }
    }
    this.pushAudit(
      'pause_community',
      'community',
      'All community integrations',
      'workspace',
      pausedCount > 0
        ? `Paused ${pausedCount} non-official integration(s) via emergency pause.`
        : 'Emergency pause triggered — no active community integrations were running.'
    );
    await this.persist();
    return { pausedCount, items: await this.list() };
  }

  async install(input: {
    id: string;
    slug: string;
    displayName: string;
    summary: string;
    source: InstallSource;
    kind: HubKind;
    category: string;
    version: string;
    ownerHandle: string;
    referenceUrl?: string | null;
    cliCommand?: string | null;
    acceptedCommunityRisk?: boolean;
    scopes?: string[];
    config?: Record<string, string>;
    permissions?: Partial<IntegrationPermissions>;
  }): Promise<InstalledHubItem> {
    await this.load();

    if (input.source === 'clawhub' && !this.settings.allowClawHubImports) {
      const err = new Error('OpenClaw ClawHub imports are currently disabled in workspace policies.');
      (err as Error & { status?: number }).status = 403;
      throw err;
    }

    if (input.source === 'custom' && !this.settings.allowCustomManifests) {
      const err = new Error('Custom manifest imports are currently disabled in workspace policies.');
      (err as Error & { status?: number }).status = 403;
      throw err;
    }

    if (input.source !== 'official' && input.acceptedCommunityRisk !== true) {
      const err = new Error('Community responsibility acknowledgement is required before importing non-official integrations.');
      (err as Error & { status?: number }).status = 400;
      throw err;
    }

    const safeRefUrl =
      input.referenceUrl && /^https:\/\//i.test(input.referenceUrl)
        ? input.referenceUrl.slice(0, 512)
        : null;

    const scopes = sanitizeStringList(input.scopes, 24, 80);
    const defaultPerms = buildDefaultPermissions(input.source, scopes, this.settings);
    const now = new Date().toISOString();
    const record: InstalledHubItem = {
      id: String(input.id).slice(0, 180),
      slug: String(input.slug).slice(0, 160),
      displayName: String(input.displayName).trim().slice(0, 160),
      summary: String(input.summary || '').trim().slice(0, 600),
      source: input.source,
      kind: input.kind,
      category: String(input.category || 'other').slice(0, 64),
      version: String(input.version || 'latest').slice(0, 64),
      ownerHandle: String(input.ownerHandle || 'community').slice(0, 80),
      referenceUrl: safeRefUrl,
      cliCommand: typeof input.cliCommand === 'string' ? input.cliCommand.slice(0, 220) : null,
      enabled: true,
      installedAt: now,
      acceptedCommunityRisk: input.source !== 'official',
      riskAcknowledgedAt: input.source !== 'official' ? now : null,
      scopes,
      config: sanitizeRecord(input.config),
      permissions: sanitizePermissions(input.permissions, defaultPerms),
    };

    const existingIdx = this.items.findIndex((i) => i.id === record.id);
    if (existingIdx >= 0) {
      this.items[existingIdx] = {
        ...this.items[existingIdx],
        ...record,
        installedAt: this.items[existingIdx].installedAt,
      };
      this.pushAudit(
        'update_config',
        record.id,
        record.displayName,
        record.source,
        `Re-configured integration (v${record.version}).`
      );
    } else {
      this.items.unshift(record);
      this.pushAudit(
        'install',
        record.id,
        record.displayName,
        record.source,
        `Installed ${record.source} ${record.kind} (mode: ${record.permissions.accessMode}).`
      );
    }

    await this.persist();
    return existingIdx >= 0 ? this.items[existingIdx] : record;
  }

  async update(
    id: string,
    patch: {
      enabled?: boolean;
      config?: Record<string, string>;
      permissions?: Partial<IntegrationPermissions>;
    }
  ): Promise<InstalledHubItem | null> {
    await this.load();
    const idx = this.items.findIndex((i) => i.id === id);
    if (idx < 0) return null;
    const item = this.items[idx];
    const actions: string[] = [];

    if (typeof patch.enabled === 'boolean' && patch.enabled !== item.enabled) {
      item.enabled = patch.enabled;
      this.pushAudit(
        'toggle',
        item.id,
        item.displayName,
        item.source,
        patch.enabled ? 'Enabled integration.' : 'Paused integration.'
      );
      actions.push('toggle');
    }

    if (patch.config && typeof patch.config === 'object') {
      item.config = sanitizeRecord(patch.config);
      this.pushAudit(
        'update_config',
        item.id,
        item.displayName,
        item.source,
        'Updated connection metadata configuration.'
      );
      actions.push('config');
    }

    if (patch.permissions && typeof patch.permissions === 'object') {
      item.permissions = sanitizePermissions(patch.permissions, item.permissions);
      this.pushAudit(
        'update_permissions',
        item.id,
        item.displayName,
        item.source,
        `Permissions updated (mode: ${item.permissions.accessMode}, scopes: ${item.permissions.allowedScopes.length}, extNet: ${item.permissions.allowExternalNetwork ? 'on' : 'off'}).`
      );
      actions.push('permissions');
    }

    if (actions.length > 0) {
      await this.persist();
    }
    return item;
  }

  async remove(id: string): Promise<boolean> {
    await this.load();
    const target = this.items.find((i) => i.id === id);
    if (!target) return false;
    this.items = this.items.filter((i) => i.id !== id);
    this.pushAudit(
      'remove',
      target.id,
      target.displayName,
      target.source,
      `Removed ${target.source} integration from library.`
    );
    await this.persist();
    return true;
  }

  async exportBundle(): Promise<{
    exportedAt: string;
    schema: 'axoz-hub-bundle/v1';
    settings: HubWorkspaceSettings;
    items: InstalledHubItem[];
  }> {
    await this.load();
    return {
      exportedAt: new Date().toISOString(),
      schema: 'axoz-hub-bundle/v1',
      settings: { ...this.settings },
      items: await this.list(),
    };
  }
}
