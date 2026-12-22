/**
 * @file server/workspaceStore.ts
 * @description Hardened persistent workspace store for Axoz Customer Service Hub.
 *
 * Guarantees:
 *   - Clean empty start (zero pre-loaded fake customers, conversations, orders, or imported channels).
 *   - Atomic JSON persistence via write queue + temp file rename.
 *   - Agent API keys are the exclusive gateway for integrated agents: stored ONLY as SHA-256 hashes,
 *     scoped by explicit RBAC permissions, pauseable, expandable/shrinkable by human operators only.
 *   - Imported Marketplace channels persist metadata ONLY (never secrets or tokens).
 *   - Full ISO timestamps on messages and notes so UI formats 12h / 24h from host platform settings.
 */

import crypto from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

export type OrderStatus = 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'returned';
export type ConversationStatus = 'open' | 'pending' | 'resolved' | 'escalated';
export type ConversationPriority = 'low' | 'normal' | 'high' | 'urgent';
export type MessageType = 'customer' | 'agent' | 'note';
export type ConnectorKind = 'channel' | 'commerce' | 'ai' | 'crm';
export type ChannelId = string;

export const AGENT_SCOPES = [
  'customers:read',
  'customers:write',
  'customers:delete',
  'addresses:write',
  'notes:write',
  'orders:read',
  'orders:write',
  'conversations:read',
  'conversations:write',
  'channels:read',
] as const;

export type AgentScope = (typeof AGENT_SCOPES)[number];

export const DEFAULT_READ_ONLY_SCOPES: readonly AgentScope[] = [
  'customers:read',
  'orders:read',
  'conversations:read',
  'channels:read',
];

export const DEFAULT_STANDARD_AGENT_SCOPES: readonly AgentScope[] = [
  'customers:read',
  'customers:write',
  'addresses:write',
  'notes:write',
  'orders:read',
  'orders:write',
  'conversations:read',
  'conversations:write',
  'channels:read',
];

export interface CustomerChannel {
  id: string;
  channel: ChannelId;
  handle: string;
  verified?: boolean;
}

export interface CustomerAddress {
  id: string;
  label: string;
  line: string;
  city: string;
  country?: string;
  isDefault?: boolean;
}

export interface CustomerNote {
  id: string;
  author: string;
  at: string;
  text: string;
}

export interface OrderItem {
  name: string;
  variant?: string;
  qty: number;
  price: number;
}

export interface CustomerOrder {
  id: string;
  date: string;
  status: OrderStatus;
  total: number;
  currency: string;
  items: OrderItem[];
  channel: string;
  tracking: string | null;
  eta: string;
}

export interface TimelineEntry {
  id?: string;
  at: string;
  type: string;
  title: string;
  detail: string;
}

export interface CustomerConsents {
  marketing: boolean;
  whatsapp: boolean;
  email: boolean;
}

export type AutoReplyScope = 'off' | 'conversation' | 'global';

export interface CustomerCustomField {
  id: string;
  key: string;
  label: string;
  value: string;
  type: 'text' | 'number' | 'date' | 'url' | 'email' | 'select';
}

export interface TeamMemberRecord {
  id: string;
  name: string;
  role: string;
  handle: string;
  email?: string;
  color: string;
  source: 'host' | 'workspace';
}

export interface AgentDirectoryRecord {
  id: string;
  name: string;
  role: string;
  internalName?: string;
  model?: string;
  autoReplyScope: AutoReplyScope;
  autoReplyConversations: string[];
  source: 'host' | 'workspace';
}

export interface CustomerRecord {
  id: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  country: string;
  language: string;
  timezone: string;
  tier: string;
  joinedAt: string;
  color: string;
  channels: CustomerChannel[];
  tags: string[];
  addresses: CustomerAddress[];
  consents: CustomerConsents;
  customFields: CustomerCustomField[];
  notes: CustomerNote[];
  orders: CustomerOrder[];
  timeline: TimelineEntry[];
}

export interface MessageRecord {
  id: string;
  type: MessageType;
  text: string;
  time: string;
  author?: string;
  authorKind?: 'operator' | 'agent' | 'system';
  agentId?: string;
  agentDisplayName?: string;
  operatorName?: string;
  internalAgentName?: string;
  approvedBy?: string;
  autoReplied?: boolean;
  handoffToMemberId?: string;
  handoffToMemberName?: string;
  status?: 'sent' | 'delivered' | 'read';
}

export interface ConversationRecord {
  id: string;
  customerId: string;
  channel: ChannelId;
  status: ConversationStatus;
  priority: ConversationPriority;
  unread: number;
  assignee: string;
  assigneeId?: string;
  assignedAgentId?: string;
  autoReplyAgentId?: string;
  preview: string;
  dateGroup: string;
  lastActivity: string;
  messages: MessageRecord[];
}

export interface ChannelFieldDef {
  key: string;
  label?: string;
  type: 'url' | 'text' | 'password';
  required: boolean;
  secret?: boolean;
  defaultValue?: string;
  placeholder?: string;
}

/**
 * Metadata only — NEVER store tokens, API keys, or secrets in importedChannels.
 */
export interface ImportedChannelRecord {
  id: string;
  marketplaceId: string;
  name: string;
  description: string;
  kind: ConnectorKind;
  apiBaseUrl: string;
  testPath: string;
  authHeader: 'bearer' | 'x-api-key' | 'none';
  fields: ChannelFieldDef[];
  source: 'axoz-marketplace' | 'manifest-import';
  importedAt: string;
}

export interface StoredAgentKey {
  id: string;
  name: string;
  prefix: string;
  keyHash: string;
  scopes: AgentScope[];
  enabled: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface PublicAgentKeyMeta {
  id: string;
  name: string;
  prefix: string;
  scopes: AgentScope[];
  enabled: boolean;
  createdAt: string;
  lastUsedAt: string | null;
  source: 'workspace' | 'env';
}

export interface AuthenticatedAgent {
  id: string;
  name: string;
  scopes: AgentScope[];
  source: 'workspace' | 'env';
}

export interface CustomerFolder {
  id: string;
  name: string;
  color: string;
  customerIds: string[];
  showCount?: boolean;
  showUnreadGlow?: boolean;
  createdAt: string;
}

export interface FolderSettings {
  showContactCount: boolean;
  showUnreadGlow: boolean;
}

export interface WorkspaceDocument {
  version: 2;
  customers: CustomerRecord[];
  conversations: ConversationRecord[];
  importedChannels: ImportedChannelRecord[];
  teamMembers: TeamMemberRecord[];
  agents: AgentDirectoryRecord[];
  folders: CustomerFolder[];
  folderSettings: FolderSettings;
  agentKeys: StoredAgentKey[];
  updatedAt: string;
  updatedBy: string;
}

export class HttpError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

const VALID_ORDER_STATUSES: readonly OrderStatus[] = [
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
];

const VALID_CONV_STATUSES: readonly ConversationStatus[] = [
  'open',
  'pending',
  'resolved',
  'escalated',
];

const VALID_PRIORITIES: readonly ConversationPriority[] = [
  'low',
  'normal',
  'high',
  'urgent',
];

const VALID_CONNECTOR_KINDS: readonly ConnectorKind[] = ['channel', 'commerce', 'ai', 'crm'];

const AVATAR_COLORS = ['#14866d', '#0d9488', '#2563eb', '#5e81ac', '#d97706', '#0f766e'];

const MAX_TEXT_LENGTH = 4000;
const MAX_FIELD_LENGTH = 240;

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
}

export function toCleanText(value: unknown, maxLen = MAX_FIELD_LENGTH, fallback = ''): string {
  if (value === null || value === undefined) return fallback;
  const text = String(value).trim();
  return text.length > maxLen ? text.slice(0, maxLen) : text;
}

export function sanitizeChannelId(value: unknown, fallback = 'whatsapp'): string {
  const cleaned = toCleanText(value, 48).toLowerCase().replace(/[^a-z0-9-_]/g, '');
  return cleaned || fallback;
}

export function sanitizeScopes(value: unknown, fallback: readonly AgentScope[] = DEFAULT_STANDARD_AGENT_SCOPES): AgentScope[] {
  if (!Array.isArray(value)) return [...fallback];
  const valid = new Set<string>(AGENT_SCOPES);
  const out = new Set<AgentScope>();
  for (const item of value) {
    if (typeof item === 'string' && valid.has(item)) {
      out.add(item as AgentScope);
    }
  }
  return Array.from(out);
}

export function toTagList(value: unknown): string[] {
  const rawList = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(/[,،\n]/)
      : [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of rawList) {
    const clean = toCleanText(item, 48);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
    if (result.length >= 24) break;
  }
  return result;
}

export function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey, 'utf8').digest('hex');
}

export function safeCompareHexDigest(aHex: string, bHex: string): boolean {
  if (!/^[0-9a-f]{64}$/i.test(aHex) || !/^[0-9a-f]{64}$/i.test(bHex)) {
    return false;
  }
  const a = Buffer.from(aHex, 'hex');
  const b = Buffer.from(bHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function generateRawAgentKey(): string {
  return `axoz_cs_${crypto.randomBytes(20).toString('hex')}`;
}

function emptyWorkspace(): WorkspaceDocument {
  return {
    version: 2,
    customers: [],
    conversations: [],
    importedChannels: [],
    teamMembers: [],
    agents: [],
    folders: [],
    folderSettings: {
      showContactCount: true,
      showUnreadGlow: true,
    },
    agentKeys: [],
    updatedAt: new Date().toISOString(),
    updatedBy: 'init',
  };
}

export function isValidOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === 'string' && (VALID_ORDER_STATUSES as readonly string[]).includes(value);
}

export function isValidConversationStatus(value: unknown): value is ConversationStatus {
  return typeof value === 'string' && (VALID_CONV_STATUSES as readonly string[]).includes(value);
}

export function isValidPriority(value: unknown): value is ConversationPriority {
  return typeof value === 'string' && (VALID_PRIORITIES as readonly string[]).includes(value);
}

function sanitizeChannelArray(value: unknown): CustomerChannel[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, 12)
    .map((entry): CustomerChannel | null => {
      if (!entry || typeof entry !== 'object') return null;
      const obj = entry as Record<string, unknown>;
      const ch = sanitizeChannelId(obj.channel, 'whatsapp');
      const handle = toCleanText(obj.handle, 120);
      if (!handle) return null;
      return {
        id: toCleanText(obj.id, 64) || makeId('ch'),
        channel: ch,
        handle,
        verified: Boolean(obj.verified),
      };
    })
    .filter((item): item is CustomerChannel => item !== null);
}

function sanitizeOrderItems(value: unknown, fallbackTotal = 0): OrderItem[] {
  if (!Array.isArray(value) || value.length === 0) return [];
  return value
    .slice(0, 50)
    .map((entry): OrderItem | null => {
      if (!entry || typeof entry !== 'object') return null;
      const obj = entry as Record<string, unknown>;
      const name = toCleanText(obj.name, 160);
      if (!name) return null;
      const qtyRaw = Number(obj.qty ?? 1);
      const qty = Number.isFinite(qtyRaw) && qtyRaw > 0 ? Math.min(Math.round(qtyRaw), 9999) : 1;
      const priceRaw = Number(obj.price ?? fallbackTotal);
      const price = Number.isFinite(priceRaw) && priceRaw >= 0 ? priceRaw : 0;
      return {
        name,
        variant: toCleanText(obj.variant, 120),
        qty,
        price,
      };
    })
    .filter((item): item is OrderItem => item !== null);
}

function sanitizeChannelFields(raw: unknown): ChannelFieldDef[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 12)
    .map((entry): ChannelFieldDef | null => {
      if (!entry || typeof entry !== 'object') return null;
      const obj = entry as Record<string, unknown>;
      const key = toCleanText(obj.key, 60).replace(/[^a-zA-Z0-9_]/g, '');
      if (!key) return null;
      const type = obj.type === 'url' || obj.type === 'password' ? obj.type : 'text';
      return {
        key,
        ...(obj.label ? { label: toCleanText(obj.label, 60) } : {}),
        type,
        required: Boolean(obj.required),
        secret: Boolean(obj.secret || type === 'password'),
        ...(obj.defaultValue ? { defaultValue: toCleanText(obj.defaultValue, 240) } : {}),
        ...(obj.placeholder ? { placeholder: toCleanText(obj.placeholder, 160) } : {}),
      };
    })
    .filter((item): item is ChannelFieldDef => item !== null);
}

const VALID_CUSTOM_FIELD_TYPES = new Set<CustomerCustomField['type']>([
  'text',
  'number',
  'date',
  'url',
  'email',
  'select',
]);

function sanitizeCustomFields(raw: unknown): CustomerCustomField[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 40)
    .map((entry): CustomerCustomField | null => {
      if (!entry || typeof entry !== 'object') return null;
      const obj = entry as Record<string, unknown>;
      const label = toCleanText(obj.label ?? obj.key, 80);
      if (!label) return null;
      const key =
        toCleanText(obj.key, 64)
          .toLowerCase()
          .replace(/[^a-z0-9_\u0600-\u06ff-]/g, '_')
          .replace(/^_+|_+$/g, '') || makeId('fld');
      const rawType = String(obj.type || 'text') as CustomerCustomField['type'];
      const type = VALID_CUSTOM_FIELD_TYPES.has(rawType) ? rawType : 'text';
      return {
        id: toCleanText(obj.id, 64) || makeId('cf'),
        key,
        label,
        value: toCleanText(obj.value, 500),
        type,
      };
    })
    .filter((item): item is CustomerCustomField => item !== null);
}

export class WorkspaceStore {
  private readonly filePath: string;
  private readonly dirPath: string;
  private cache: WorkspaceDocument | null = null;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(dataFilePath?: string) {
    this.filePath =
      dataFilePath || path.join(process.cwd(), 'data', 'customer-service-workspace.json');
    this.dirPath = path.dirname(this.filePath);
  }

  async load(): Promise<WorkspaceDocument> {
    if (this.cache) return this.cache;
    try {
      const raw = await readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<WorkspaceDocument>;
      if (Array.isArray(parsed?.customers) && Array.isArray(parsed?.conversations)) {
        const migratedKeys: StoredAgentKey[] = Array.isArray(parsed.agentKeys)
          ? (parsed.agentKeys as Partial<StoredAgentKey>[]).map((k) => ({
              id: String(k.id || makeId('key')),
              name: String(k.name || 'agent'),
              prefix: String(k.prefix || ''),
              keyHash: String(k.keyHash || ''),
              scopes: sanitizeScopes(k.scopes, DEFAULT_READ_ONLY_SCOPES),
              enabled: k.enabled !== false,
              createdAt: String(k.createdAt || new Date().toISOString()),
              lastUsedAt: typeof k.lastUsedAt === 'string' ? k.lastUsedAt : null,
            }))
          : [];

        this.cache = {
          version: 2,
          customers: (parsed.customers as Partial<CustomerRecord>[]).map((c) => ({
            ...(c as CustomerRecord),
            customFields: Array.isArray(c.customFields) ? c.customFields : [],
          })),
          conversations: parsed.conversations as ConversationRecord[],
          importedChannels: Array.isArray(parsed.importedChannels)
            ? (parsed.importedChannels as ImportedChannelRecord[])
            : [],
          teamMembers: Array.isArray(parsed.teamMembers)
            ? (parsed.teamMembers as TeamMemberRecord[])
            : [],
          agents: Array.isArray(parsed.agents)
            ? (parsed.agents as Partial<AgentDirectoryRecord>[]).map((a) => ({
                id: String(a.id || makeId('ag')),
                name: String(a.name || 'Agent'),
                role: String(a.role || ''),
                ...(a.internalName ? { internalName: String(a.internalName) } : {}),
                ...(a.model ? { model: String(a.model) } : {}),
                autoReplyScope:
                  a.autoReplyScope === 'conversation' || a.autoReplyScope === 'global'
                    ? a.autoReplyScope
                    : 'off',
                autoReplyConversations: Array.isArray(a.autoReplyConversations)
                  ? a.autoReplyConversations.map(String)
                  : [],
                source: a.source === 'host' ? 'host' : 'workspace',
              }))
            : [],
          folders: Array.isArray(parsed.folders)
            ? (parsed.folders as Partial<CustomerFolder>[]).map((f) => ({
                id: String(f.id || makeId('fld')),
                name: toCleanText(f.name, 60, 'Folder'),
                color: toCleanText(f.color, 20, '#14866d'),
                customerIds: Array.isArray(f.customerIds)
                  ? Array.from(new Set(f.customerIds.map((id) => toCleanText(id, 64)).filter(Boolean)))
                  : [],
                ...(typeof f.showCount === 'boolean' ? { showCount: f.showCount } : {}),
                ...(typeof f.showUnreadGlow === 'boolean' ? { showUnreadGlow: f.showUnreadGlow } : {}),
                createdAt:
                  typeof f.createdAt === 'string' ? f.createdAt : new Date().toISOString(),
              }))
            : [],
          folderSettings: {
            showContactCount:
              typeof parsed.folderSettings?.showContactCount === 'boolean'
                ? parsed.folderSettings.showContactCount
                : true,
            showUnreadGlow:
              typeof parsed.folderSettings?.showUnreadGlow === 'boolean'
                ? parsed.folderSettings.showUnreadGlow
                : true,
          },
          agentKeys: migratedKeys,
          updatedAt:
            typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
          updatedBy: typeof parsed.updatedBy === 'string' ? parsed.updatedBy : 'disk',
        };
        return this.cache;
      }
    } catch {
      // Missing or invalid file — start completely empty cleanly
    }
    this.cache = emptyWorkspace();
    await this.persist('init');
    return this.cache;
  }

  private persist(actor = 'system'): Promise<void> {
    this.writeQueue = this.writeQueue.then(async () => {
      if (!this.cache) return;
      this.cache.updatedAt = new Date().toISOString();
      this.cache.updatedBy = toCleanText(actor, 64, 'system');
      await mkdir(this.dirPath, { recursive: true });
      const tmp = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
      await writeFile(tmp, `${JSON.stringify(this.cache, null, 2)}\n`, 'utf8');
      await rename(tmp, this.filePath);
    });
    return this.writeQueue;
  }

  private getEnvKeys(): string[] {
    const raw = process.env.AXOZ_AGENT_API_KEYS || '';
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length >= 12);
  }

  private getEnvScopes(): AgentScope[] {
    const raw = process.env.AXOZ_AGENT_API_SCOPES || '';
    if (!raw.trim()) return [...DEFAULT_READ_ONLY_SCOPES];
    return sanitizeScopes(
      raw.split(',').map((s) => s.trim()).filter(Boolean),
      DEFAULT_READ_ONLY_SCOPES
    );
  }

  async authenticateAgentToken(rawToken: string): Promise<AuthenticatedAgent | null> {
    const token = rawToken.trim();
    if (!token) return null;
    const candidateHash = hashApiKey(token);

    const envKeys = this.getEnvKeys();
    const envScopes = this.getEnvScopes();
    for (let i = 0; i < envKeys.length; i += 1) {
      if (safeCompareHexDigest(candidateHash, hashApiKey(envKeys[i]))) {
        return {
          id: `env-${i + 1}`,
          name: `env-agent-${i + 1}`,
          scopes: envScopes,
          source: 'env',
        };
      }
    }

    const doc = await this.load();
    for (const entry of doc.agentKeys) {
      if (!entry.enabled) continue;
      if (safeCompareHexDigest(candidateHash, entry.keyHash)) {
        entry.lastUsedAt = new Date().toISOString();
        await this.persist(entry.name);
        return {
          id: entry.id,
          name: entry.name,
          scopes: entry.scopes,
          source: 'workspace',
        };
      }
    }
    return null;
  }

  async listAgentKeysMeta(): Promise<PublicAgentKeyMeta[]> {
    const doc = await this.load();
    const envScopes = this.getEnvScopes();
    const envKeys = this.getEnvKeys().map((k, idx): PublicAgentKeyMeta => ({
      id: `env-${idx + 1}`,
      name: `Environment Key #${idx + 1}`,
      prefix: `${k.slice(0, 6)}…`,
      scopes: envScopes,
      enabled: true,
      createdAt: '',
      lastUsedAt: null,
      source: 'env',
    }));

    const stored = doc.agentKeys.map((entry): PublicAgentKeyMeta => ({
      id: entry.id,
      name: entry.name,
      prefix: entry.prefix,
      scopes: entry.scopes,
      enabled: entry.enabled !== false,
      createdAt: entry.createdAt,
      lastUsedAt: entry.lastUsedAt,
      source: 'workspace',
    }));

    return [...envKeys, ...stored];
  }

  async createAgentKey(
    nameInput: unknown,
    scopesInput?: unknown
  ): Promise<{ meta: PublicAgentKeyMeta; token: string }> {
    const name = toCleanText(nameInput, 80);
    if (!name) {
      throw new HttpError(400, 'Key name is required');
    }
    const scopes =
      scopesInput !== undefined
        ? sanitizeScopes(scopesInput, [])
        : [...DEFAULT_STANDARD_AGENT_SCOPES];
    if (scopes.length === 0) {
      throw new HttpError(400, 'At least one permission scope is required');
    }

    const doc = await this.load();
    const rawToken = generateRawAgentKey();
    const entry: StoredAgentKey = {
      id: makeId('key'),
      name,
      prefix: `${rawToken.slice(0, 12)}…`,
      keyHash: hashApiKey(rawToken),
      scopes,
      enabled: true,
      createdAt: new Date().toISOString(),
      lastUsedAt: null,
    };
    doc.agentKeys.push(entry);
    await this.persist('ui');
    return {
      meta: {
        id: entry.id,
        name: entry.name,
        prefix: entry.prefix,
        scopes: entry.scopes,
        enabled: entry.enabled,
        createdAt: entry.createdAt,
        lastUsedAt: entry.lastUsedAt,
        source: 'workspace',
      },
      token: rawToken,
    };
  }

  async updateAgentKey(
    keyId: string,
    body: { name?: unknown; scopes?: unknown; enabled?: unknown }
  ): Promise<PublicAgentKeyMeta | null> {
    const doc = await this.load();
    const entry = doc.agentKeys.find((k) => k.id === keyId);
    if (!entry) return null;

    if (body.name !== undefined) {
      const nextName = toCleanText(body.name, 80);
      if (!nextName) throw new HttpError(400, 'Key name cannot be empty');
      entry.name = nextName;
    }
    if (body.scopes !== undefined) {
      entry.scopes = sanitizeScopes(body.scopes, []);
    }
    if (typeof body.enabled === 'boolean') {
      entry.enabled = body.enabled;
    }

    await this.persist('ui');
    return {
      id: entry.id,
      name: entry.name,
      prefix: entry.prefix,
      scopes: entry.scopes,
      enabled: entry.enabled,
      createdAt: entry.createdAt,
      lastUsedAt: entry.lastUsedAt,
      source: 'workspace',
    };
  }

  async revokeAgentKey(keyId: string): Promise<boolean> {
    const doc = await this.load();
    const before = doc.agentKeys.length;
    doc.agentKeys = doc.agentKeys.filter((k) => k.id !== keyId);
    if (doc.agentKeys.length === before) return false;
    await this.persist('ui');
    return true;
  }

  // ── Imported Marketplace Channels (metadata only — never secrets) ──────────
  async listImportedChannels(): Promise<ImportedChannelRecord[]> {
    const doc = await this.load();
    return doc.importedChannels;
  }

  async importChannel(
    body: Record<string, unknown>,
    actor = 'ui'
  ): Promise<ImportedChannelRecord> {
    const marketplaceId = sanitizeChannelId(body.marketplaceId ?? body.id, '');
    const name = toCleanText(body.name, 80);
    if (!marketplaceId || !name) {
      throw new HttpError(400, 'Channel marketplaceId and name are required');
    }
    const kind: ConnectorKind = VALID_CONNECTOR_KINDS.includes(body.kind as ConnectorKind)
      ? (body.kind as ConnectorKind)
      : 'channel';
    const authHeader: 'bearer' | 'x-api-key' | 'none' =
      body.authHeader === 'x-api-key' || body.authHeader === 'none' ? body.authHeader : 'bearer';

    const doc = await this.load();
    const existing = doc.importedChannels.find((c) => c.marketplaceId === marketplaceId);
    if (existing) {
      return existing;
    }

    const record: ImportedChannelRecord = {
      id: makeId('imp'),
      marketplaceId,
      name,
      description: toCleanText(body.description, 240),
      kind,
      apiBaseUrl: toCleanText(body.apiBaseUrl, 240),
      testPath: toCleanText(body.testPath, 160),
      authHeader,
      fields: sanitizeChannelFields(body.fields),
      source: body.source === 'manifest-import' ? 'manifest-import' : 'axoz-marketplace',
      importedAt: new Date().toISOString(),
    };
    doc.importedChannels.unshift(record);
    await this.persist(actor);
    return record;
  }

  async removeImportedChannel(idOrMarketplaceId: string, actor = 'ui'): Promise<boolean> {
    const doc = await this.load();
    const before = doc.importedChannels.length;
    doc.importedChannels = doc.importedChannels.filter(
      (c) => c.id !== idOrMarketplaceId && c.marketplaceId !== idOrMarketplaceId
    );
    if (doc.importedChannels.length === before) return false;
    await this.persist(actor);
    return true;
  }

  // ── Team Members (OpenClaw host-compatible structure) ──────────────────────
  async listTeamMembers(): Promise<TeamMemberRecord[]> {
    const doc = await this.load();
    return doc.teamMembers;
  }

  async upsertTeamMember(body: Record<string, unknown>, actor = 'ui'): Promise<TeamMemberRecord> {
    const name = toCleanText(body.name, 80);
    if (!name) throw new HttpError(400, 'Team member name is required');
    const doc = await this.load();
    const id = toCleanText(body.id, 64) || makeId('tm');
    const existing = doc.teamMembers.find((m) => m.id === id);
    const handle =
      toCleanText(body.handle, 48).replace(/^@/, '') ||
      name.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_\u0600-\u06ff-]/g, '') ||
      id;
    const record: TeamMemberRecord = {
      id,
      name,
      role: toCleanText(body.role, 64, 'Support'),
      handle,
      ...(body.email ? { email: toCleanText(body.email, 160) } : {}),
      color:
        toCleanText(body.color, 20) ||
        AVATAR_COLORS[doc.teamMembers.length % AVATAR_COLORS.length],
      source: body.source === 'host' ? 'host' : 'workspace',
    };
    if (existing) {
      Object.assign(existing, record);
    } else {
      doc.teamMembers.push(record);
    }
    await this.persist(actor);
    return record;
  }

  async removeTeamMember(memberId: string, actor = 'ui'): Promise<boolean> {
    const doc = await this.load();
    const before = doc.teamMembers.length;
    doc.teamMembers = doc.teamMembers.filter((m) => m.id !== memberId);
    if (doc.teamMembers.length === before) return false;
    await this.persist(actor);
    return true;
  }

  // ── Agent Directory & Auto-Reply Permissions ───────────────────────────────
  async listAgents(): Promise<AgentDirectoryRecord[]> {
    const doc = await this.load();
    return doc.agents;
  }

  async upsertAgent(body: Record<string, unknown>, actor = 'ui'): Promise<AgentDirectoryRecord> {
    const name = toCleanText(body.name, 80);
    if (!name) throw new HttpError(400, 'Agent name is required');
    const doc = await this.load();
    const id = toCleanText(body.id, 64) || makeId('ag');
    const existing = doc.agents.find((a) => a.id === id);
    const scope: AutoReplyScope =
      body.autoReplyScope === 'conversation' || body.autoReplyScope === 'global'
        ? body.autoReplyScope
        : 'off';
    const record: AgentDirectoryRecord = {
      id,
      name,
      role: toCleanText(body.role, 80, 'Customer Service'),
      ...(body.internalName ? { internalName: toCleanText(body.internalName, 80) } : {}),
      ...(body.model ? { model: toCleanText(body.model, 80) } : {}),
      autoReplyScope: existing && body.autoReplyScope === undefined ? existing.autoReplyScope : scope,
      autoReplyConversations: Array.isArray(body.autoReplyConversations)
        ? body.autoReplyConversations.slice(0, 200).map((v) => toCleanText(v, 64)).filter(Boolean)
        : existing?.autoReplyConversations ?? [],
      source: body.source === 'host' ? 'host' : existing?.source ?? 'workspace',
    };
    if (existing) {
      Object.assign(existing, record);
    } else {
      doc.agents.push(record);
    }
    await this.persist(actor);
    return record;
  }

  async updateAgentPermissions(
    agentId: string,
    body: { autoReplyScope?: unknown; conversationId?: unknown; enabled?: unknown; name?: unknown; internalName?: unknown; role?: unknown },
    actor = 'ui'
  ): Promise<AgentDirectoryRecord | null> {
    const doc = await this.load();
    const agent = doc.agents.find((a) => a.id === agentId);
    if (!agent) return null;

    if (body.name !== undefined) {
      const next = toCleanText(body.name, 80);
      if (!next) throw new HttpError(400, 'Agent name cannot be empty');
      agent.name = next;
    }
    if (body.role !== undefined) {
      agent.role = toCleanText(body.role, 80, agent.role);
    }
    if (body.internalName !== undefined) {
      agent.internalName = toCleanText(body.internalName, 80) || undefined;
    }
    if (body.autoReplyScope !== undefined) {
      const scope: AutoReplyScope =
        body.autoReplyScope === 'conversation' || body.autoReplyScope === 'global'
          ? body.autoReplyScope
          : 'off';
      agent.autoReplyScope = scope;
    }
    if (typeof body.conversationId === 'string' && body.conversationId.trim()) {
      const cid = body.conversationId.trim();
      const convSet = new Set(agent.autoReplyConversations);
      if (body.enabled === false) {
        convSet.delete(cid);
      } else {
        convSet.add(cid);
      }
      agent.autoReplyConversations = Array.from(convSet);
      const conv = doc.conversations.find((c) => c.id === cid);
      if (conv) {
        if (body.enabled === false) {
          if (conv.autoReplyAgentId === agent.id) conv.autoReplyAgentId = undefined;
        } else {
          conv.autoReplyAgentId = agent.id;
        }
      }
    }
    await this.persist(actor);
    return agent;
  }

  async removeAgent(agentId: string, actor = 'ui'): Promise<boolean> {
    const doc = await this.load();
    const before = doc.agents.length;
    doc.agents = doc.agents.filter((a) => a.id !== agentId);
    if (doc.agents.length === before) return false;
    await this.persist(actor);
    return true;
  }

  // ── Customer Folders & Folder Badge Settings ───────────────────────────────
  async listFolders(): Promise<{ folders: CustomerFolder[]; folderSettings: FolderSettings }> {
    const doc = await this.load();
    return { folders: doc.folders, folderSettings: doc.folderSettings };
  }

  async createFolder(body: Record<string, unknown>, actor = 'ui'): Promise<CustomerFolder> {
    const name = toCleanText(body.name, 60);
    if (!name) throw new HttpError(400, 'Folder name is required');
    const doc = await this.load();
    const color =
      toCleanText(body.color, 20) ||
      AVATAR_COLORS[doc.folders.length % AVATAR_COLORS.length];
    const validCustomers = new Set(doc.customers.map((c) => c.id));
    const customerIds = Array.isArray(body.customerIds)
      ? Array.from(
          new Set(
            body.customerIds
              .map((id) => toCleanText(id, 64))
              .filter((id) => id && validCustomers.has(id))
          )
        )
      : [];
    const folder: CustomerFolder = {
      id: makeId('fld'),
      name,
      color,
      customerIds,
      ...(typeof body.showCount === 'boolean' ? { showCount: body.showCount } : {}),
      ...(typeof body.showUnreadGlow === 'boolean' ? { showUnreadGlow: body.showUnreadGlow } : {}),
      createdAt: new Date().toISOString(),
    };
    doc.folders.push(folder);
    await this.persist(actor);
    return folder;
  }

  async updateFolder(
    folderId: string,
    body: Record<string, unknown>,
    actor = 'ui'
  ): Promise<CustomerFolder | null> {
    const doc = await this.load();
    const folder = doc.folders.find((f) => f.id === folderId);
    if (!folder) return null;

    if ('name' in body) {
      const nextName = toCleanText(body.name, 60);
      if (!nextName) throw new HttpError(400, 'Folder name cannot be empty');
      folder.name = nextName;
    }
    if ('color' in body) {
      folder.color = toCleanText(body.color, 20, folder.color);
    }
    if (Array.isArray(body.customerIds)) {
      const validCustomers = new Set(doc.customers.map((c) => c.id));
      folder.customerIds = Array.from(
        new Set(
          body.customerIds
            .map((id) => toCleanText(id, 64))
            .filter((id) => id && validCustomers.has(id))
        )
      );
    }
    if ('showCount' in body) {
      if (typeof body.showCount === 'boolean') folder.showCount = body.showCount;
      else delete folder.showCount;
    }
    if ('showUnreadGlow' in body) {
      if (typeof body.showUnreadGlow === 'boolean') folder.showUnreadGlow = body.showUnreadGlow;
      else delete folder.showUnreadGlow;
    }

    await this.persist(actor);
    return folder;
  }

  async deleteFolder(folderId: string, actor = 'ui'): Promise<boolean> {
    const doc = await this.load();
    const before = doc.folders.length;
    doc.folders = doc.folders.filter((f) => f.id !== folderId);
    if (doc.folders.length === before) return false;
    await this.persist(actor);
    return true;
  }

  async updateFolderSettings(
    body: Record<string, unknown>,
    actor = 'ui'
  ): Promise<FolderSettings> {
    const doc = await this.load();
    if (typeof body.showContactCount === 'boolean') {
      doc.folderSettings.showContactCount = body.showContactCount;
    }
    if (typeof body.showUnreadGlow === 'boolean') {
      doc.folderSettings.showUnreadGlow = body.showUnreadGlow;
    }
    await this.persist(actor);
    return doc.folderSettings;
  }

  async getSnapshot() {
    const doc = await this.load();
    return {
      customers: doc.customers,
      conversations: doc.conversations,
      importedChannels: doc.importedChannels,
      teamMembers: doc.teamMembers,
      agents: doc.agents,
      folders: doc.folders,
      folderSettings: doc.folderSettings,
      updatedAt: doc.updatedAt,
      updatedBy: doc.updatedBy,
    };
  }

  async getUnifiedCustomerProfile(customerId: string) {
    const doc = await this.load();
    const customer = doc.customers.find((c) => c.id === customerId);
    if (!customer) return null;

    const customerConvs = doc.conversations.filter((conv) => conv.customerId === customer.id);
    const orders = customer.orders ?? [];
    const deliveredOrders = orders.filter((o) => o.status === 'delivered');
    const openOrders = orders.filter((o) => o.status === 'processing' || o.status === 'shipped');
    const nonCancelled = orders.filter((o) => o.status !== 'cancelled');
    const totalValue = nonCancelled.reduce((sum, o) => sum + Number(o.total || 0), 0);

    const completenessPoints = [
      Boolean(customer.name.trim()),
      Boolean(customer.phone.trim()),
      Boolean(customer.email.trim()),
      Boolean(customer.city.trim()),
      (customer.channels?.length ?? 0) > 0,
      (customer.addresses?.length ?? 0) > 0,
      orders.length > 0,
    ].filter(Boolean).length;

    return {
      ...customer,
      conversations: customerConvs,
      metrics: {
        totalOrders: orders.length,
        deliveredOrders: deliveredOrders.length,
        openOrders: openOrders.length,
        totalValue,
        averageOrderValue: nonCancelled.length ? Math.round(totalValue / nonCancelled.length) : 0,
        conversations: customerConvs.length,
        completeness: Math.round((completenessPoints / 7) * 100),
      },
    };
  }

  async createCustomer(body: Record<string, unknown>, actor = 'ui'): Promise<CustomerRecord> {
    const name = toCleanText(body.name, 120);
    if (!name) {
      throw new HttpError(400, 'Customer name is required');
    }
    const doc = await this.load();
    const now = new Date();
    const idCandidate = toCleanText(body.id, 64);
    const id =
      idCandidate && !doc.customers.some((c) => c.id === idCandidate)
        ? idCandidate
        : makeId('cust');

    const color =
      toCleanText(body.color, 20) ||
      AVATAR_COLORS[doc.customers.length % AVATAR_COLORS.length];

    const consentsRaw = (body.consents && typeof body.consents === 'object'
      ? body.consents
      : {}) as Record<string, unknown>;

    const customer: CustomerRecord = {
      id,
      name,
      phone: toCleanText(body.phone, 40),
      email: toCleanText(body.email, 160),
      city: toCleanText(body.city, 80),
      country: toCleanText(body.country, 80),
      language: toCleanText(body.language, 16, 'ar'),
      timezone: toCleanText(body.timezone, 64, 'Africa/Cairo'),
      tier: toCleanText(body.tier, 40, 'standard'),
      joinedAt: toCleanText(body.joinedAt, 32, now.toISOString().slice(0, 10)),
      color,
      channels: sanitizeChannelArray(body.channels),
      tags: toTagList(body.tags),
      addresses: [],
      consents: {
        marketing: Boolean(consentsRaw.marketing),
        whatsapp: Boolean(consentsRaw.whatsapp),
        email: Boolean(consentsRaw.email),
      },
      customFields: sanitizeCustomFields(body.customFields),
      notes: [],
      orders: [],
      timeline: [
        {
          id: makeId('tl'),
          at: now.toISOString(),
          type: 'created',
          title: 'customer_created',
          detail: name,
        },
      ],
    };

    if (Array.isArray(body.addresses)) {
      for (const addr of body.addresses.slice(0, 20)) {
        if (!addr || typeof addr !== 'object') continue;
        const a = addr as Record<string, unknown>;
        const line = toCleanText(a.line, 240);
        if (!line) continue;
        customer.addresses.push({
          id: toCleanText(a.id, 64) || makeId('addr'),
          label: toCleanText(a.label, 60, 'Home'),
          line,
          city: toCleanText(a.city, 80, customer.city),
          country: toCleanText(a.country, 80, customer.country),
          isDefault: Boolean(a.isDefault),
        });
      }
    }

    doc.customers.unshift(customer);
    await this.persist(actor);
    return customer;
  }

  async updateCustomer(
    customerId: string,
    body: Record<string, unknown>,
    actor = 'ui'
  ): Promise<CustomerRecord | null> {
    const doc = await this.load();
    const customer = doc.customers.find((c) => c.id === customerId);
    if (!customer) return null;

    if ('name' in body) {
      const nextName = toCleanText(body.name, 120);
      if (!nextName) throw new HttpError(400, 'Customer name cannot be empty');
      customer.name = nextName;
    }
    if ('phone' in body) customer.phone = toCleanText(body.phone, 40);
    if ('email' in body) customer.email = toCleanText(body.email, 160);
    if ('city' in body) customer.city = toCleanText(body.city, 80);
    if ('country' in body) customer.country = toCleanText(body.country, 80);
    if ('language' in body) customer.language = toCleanText(body.language, 16, customer.language);
    if ('timezone' in body) customer.timezone = toCleanText(body.timezone, 64, customer.timezone);
    if ('tier' in body) customer.tier = toCleanText(body.tier, 40, customer.tier);
    if ('tags' in body) customer.tags = toTagList(body.tags);
    if ('channels' in body) customer.channels = sanitizeChannelArray(body.channels);
    if ('consents' in body && body.consents && typeof body.consents === 'object') {
      const c = body.consents as Record<string, unknown>;
      customer.consents = {
        marketing: Boolean(c.marketing),
        whatsapp: Boolean(c.whatsapp),
        email: Boolean(c.email),
      };
    }
    if ('customFields' in body) {
      customer.customFields = sanitizeCustomFields(body.customFields);
    }

    await this.persist(actor);
    return customer;
  }

  async deleteCustomer(customerId: string, actor = 'ui'): Promise<boolean> {
    const doc = await this.load();
    const before = doc.customers.length;
    doc.customers = doc.customers.filter((c) => c.id !== customerId);
    if (doc.customers.length === before) return false;
    doc.conversations = doc.conversations.filter((conv) => conv.customerId !== customerId);
    for (const folder of doc.folders) {
      folder.customerIds = folder.customerIds.filter((id) => id !== customerId);
    }
    await this.persist(actor);
    return true;
  }

  async addNote(
    customerId: string,
    body: Record<string, unknown>,
    actor = 'ui'
  ): Promise<{ note: CustomerNote; customer: CustomerRecord } | null> {
    const doc = await this.load();
    const customer = doc.customers.find((c) => c.id === customerId);
    if (!customer) return null;
    const text = toCleanText(body.text, MAX_TEXT_LENGTH);
    if (!text) throw new HttpError(400, 'Note text is required');
    const note: CustomerNote = {
      id: makeId('note'),
      author: toCleanText(body.author, 80, actor),
      at: new Date().toISOString(),
      text,
    };
    customer.notes.unshift(note);
    customer.timeline.unshift({
      id: makeId('tl'),
      at: note.at,
      type: 'note',
      title: 'note_added',
      detail: text.slice(0, 120),
    });
    await this.persist(actor);
    return { note, customer };
  }

  async deleteNote(
    customerId: string,
    noteId: string,
    actor = 'ui'
  ): Promise<CustomerRecord | null> {
    const doc = await this.load();
    const customer = doc.customers.find((c) => c.id === customerId);
    if (!customer) return null;
    customer.notes = customer.notes.filter((n) => n.id !== noteId);
    await this.persist(actor);
    return customer;
  }

  async addAddress(
    customerId: string,
    body: Record<string, unknown>,
    actor = 'ui'
  ): Promise<{ address: CustomerAddress; customer: CustomerRecord } | null> {
    const doc = await this.load();
    const customer = doc.customers.find((c) => c.id === customerId);
    if (!customer) return null;
    const line = toCleanText(body.line, 240);
    if (!line) throw new HttpError(400, 'Address line is required');
    const isDefault = Boolean(body.isDefault) || customer.addresses.length === 0;
    if (isDefault) {
      customer.addresses = customer.addresses.map((a) => ({ ...a, isDefault: false }));
    }
    const address: CustomerAddress = {
      id: makeId('addr'),
      label: toCleanText(body.label, 60, 'Home'),
      line,
      city: toCleanText(body.city, 80, customer.city),
      country: toCleanText(body.country, 80, customer.country),
      isDefault,
    };
    customer.addresses.unshift(address);
    await this.persist(actor);
    return { address, customer };
  }

  async deleteAddress(
    customerId: string,
    addressId: string,
    actor = 'ui'
  ): Promise<CustomerRecord | null> {
    const doc = await this.load();
    const customer = doc.customers.find((c) => c.id === customerId);
    if (!customer) return null;
    customer.addresses = customer.addresses.filter((a) => a.id !== addressId);
    await this.persist(actor);
    return customer;
  }

  async addOrder(
    customerId: string,
    body: Record<string, unknown>,
    actor = 'ui'
  ): Promise<{ order: CustomerOrder; customer: CustomerRecord } | null> {
    const doc = await this.load();
    const customer = doc.customers.find((c) => c.id === customerId);
    if (!customer) return null;

    const fallbackPrice = Number(body.total ?? 0);
    let items = sanitizeOrderItems(body.items, Number.isFinite(fallbackPrice) ? fallbackPrice : 0);
    if (items.length === 0) {
      const itemName = toCleanText(body.itemName ?? body.item, 160);
      if (!itemName) throw new HttpError(400, 'Order item name is required');
      const qtyRaw = Number(body.qty ?? 1);
      const qty = Number.isFinite(qtyRaw) && qtyRaw > 0 ? Math.min(Math.round(qtyRaw), 9999) : 1;
      const unitPrice = Number.isFinite(fallbackPrice) && fallbackPrice >= 0 ? fallbackPrice : 0;
      items = [
        {
          name: itemName,
          variant: toCleanText(body.variant, 120),
          qty,
          price: unitPrice,
        },
      ];
    }

    const computedTotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
    const bodyTotal = Number(body.total);
    const total = Number.isFinite(bodyTotal) && bodyTotal >= 0 ? bodyTotal : computedTotal;

    const rawId = toCleanText(body.id, 40);
    const exists =
      rawId && doc.customers.some((c) => c.orders.some((o) => o.id === rawId));
    const id = rawId && !exists ? rawId : String(Math.floor(10000 + Math.random() * 89999));

    const order: CustomerOrder = {
      id,
      date: toCleanText(body.date, 32, new Date().toISOString().slice(0, 10)),
      status: isValidOrderStatus(body.status) ? body.status : 'processing',
      total,
      currency: toCleanText(body.currency, 8, 'EGP'),
      items,
      channel: toCleanText(body.channel, 32, 'store'),
      tracking: body.tracking ? toCleanText(body.tracking, 80) : null,
      eta: toCleanText(body.eta, 80),
    };

    customer.orders.unshift(order);
    customer.timeline.unshift({
      id: makeId('tl'),
      at: new Date().toISOString(),
      type: 'order',
      title: 'order_created',
      detail: `#${order.id}`,
    });
    await this.persist(actor);
    return { order, customer };
  }

  async updateOrder(
    customerId: string,
    orderId: string,
    body: Record<string, unknown>,
    actor = 'ui'
  ): Promise<{ order: CustomerOrder; customer: CustomerRecord } | null> {
    const doc = await this.load();
    const customer = doc.customers.find((c) => c.id === customerId);
    if (!customer) return null;
    const order = customer.orders.find((o) => o.id === orderId);
    if (!order) return null;

    if (body.status !== undefined) {
      if (!isValidOrderStatus(body.status)) {
        throw new HttpError(400, 'Invalid order status');
      }
      order.status = body.status;
    }
    if (body.date !== undefined) order.date = toCleanText(body.date, 32, order.date);
    if (body.currency !== undefined) order.currency = toCleanText(body.currency, 8, order.currency);
    if (body.channel !== undefined) order.channel = toCleanText(body.channel, 32, order.channel);
    if (body.tracking !== undefined) {
      order.tracking =
        body.tracking === null || body.tracking === '' ? null : toCleanText(body.tracking, 80);
    }
    if (body.eta !== undefined) order.eta = toCleanText(body.eta, 80);
    if (body.total !== undefined) {
      const n = Number(body.total);
      if (Number.isFinite(n) && n >= 0) order.total = n;
    }
    if (Array.isArray(body.items)) {
      const nextItems = sanitizeOrderItems(body.items);
      if (nextItems.length > 0) order.items = nextItems;
    }

    await this.persist(actor);
    return { order, customer };
  }

  async deleteOrder(
    customerId: string,
    orderId: string,
    actor = 'ui'
  ): Promise<CustomerRecord | null> {
    const doc = await this.load();
    const customer = doc.customers.find((c) => c.id === customerId);
    if (!customer) return null;
    customer.orders = customer.orders.filter((o) => o.id !== orderId);
    await this.persist(actor);
    return customer;
  }

  async createConversation(
    body: Record<string, unknown>,
    actor = 'ui'
  ): Promise<{ conversation: ConversationRecord; customer: CustomerRecord }> {
    const doc = await this.load();
    let customer: CustomerRecord | undefined;

    const customerId = toCleanText(body.customerId, 64);
    if (customerId) {
      customer = doc.customers.find((c) => c.id === customerId);
      if (!customer) throw new HttpError(404, 'Customer not found');
    } else {
      const name = toCleanText(body.customerName, 120);
      if (!name) throw new HttpError(400, 'Customer name or customerId is required');
      const channelId = sanitizeChannelId(body.channel, 'whatsapp');
      customer = await this.createCustomer(
        {
          name,
          phone: body.phone,
          email: body.email,
          city: body.city,
          channels: [
            {
              id: makeId('ch'),
              channel: channelId,
              handle: toCleanText(body.handle || body.phone || body.email || name, 120),
            },
          ],
        },
        actor
      );
    }

    const channel = sanitizeChannelId(body.channel, 'whatsapp');
    const initialText = toCleanText(body.initialMessage, MAX_TEXT_LENGTH);
    const nowIso = new Date().toISOString();
    const initialMessages: MessageRecord[] = initialText
      ? [
          {
            id: makeId('msg'),
            type: body.initialType === 'agent' ? 'agent' : 'customer',
            text: initialText,
            time: nowIso,
            status: 'sent',
          },
        ]
      : [];

    const conversation: ConversationRecord = {
      id: makeId('conv'),
      customerId: customer.id,
      channel,
      status: isValidConversationStatus(body.status) ? body.status : 'open',
      priority: isValidPriority(body.priority) ? body.priority : 'normal',
      unread: initialText && body.initialType !== 'agent' ? 1 : 0,
      assignee: toCleanText(body.assignee, 80, ''),
      preview: initialText || '',
      dateGroup: nowIso.slice(0, 10),
      lastActivity: nowIso,
      messages: initialMessages,
    };

    doc.conversations.unshift(conversation);
    await this.persist(actor);
    return { conversation, customer };
  }

  async updateConversation(
    conversationId: string,
    body: Record<string, unknown>,
    actor = 'ui'
  ): Promise<ConversationRecord | null> {
    const doc = await this.load();
    const conversation = doc.conversations.find((c) => c.id === conversationId);
    if (!conversation) return null;

    if (body.status !== undefined) {
      if (!isValidConversationStatus(body.status)) {
        throw new HttpError(400, 'Invalid conversation status');
      }
      conversation.status = body.status;
    }
    if (body.priority !== undefined) {
      if (!isValidPriority(body.priority)) {
        throw new HttpError(400, 'Invalid conversation priority');
      }
      conversation.priority = body.priority;
    }
    if (body.assignee !== undefined) {
      conversation.assignee = toCleanText(body.assignee, 80);
    }
    if (body.assigneeId !== undefined) {
      conversation.assigneeId = toCleanText(body.assigneeId, 64) || undefined;
    }
    if (body.assignedAgentId !== undefined) {
      conversation.assignedAgentId = toCleanText(body.assignedAgentId, 64) || undefined;
    }
    if (body.autoReplyAgentId !== undefined) {
      conversation.autoReplyAgentId = toCleanText(body.autoReplyAgentId, 64) || undefined;
    }
    if (body.unread !== undefined) {
      const n = Number(body.unread);
      conversation.unread = Number.isFinite(n) && n >= 0 ? Math.min(Math.round(n), 9999) : 0;
    }

    await this.persist(actor);
    return conversation;
  }

  /**
   * Transfers a conversation to a specific team member (OpenClaw-compatible team structure)
   * and logs an internal handoff note with the sender's comment and timestamp.
   */
  async transferConversation(
    conversationId: string,
    body: { memberId?: unknown; memberName?: unknown; comment?: unknown; author?: unknown },
    actor = 'ui'
  ): Promise<{ conversation: ConversationRecord; note: MessageRecord } | null> {
    const doc = await this.load();
    const conversation = doc.conversations.find((c) => c.id === conversationId);
    if (!conversation) return null;

    const memberId = toCleanText(body.memberId, 64);
    const matched = memberId ? doc.teamMembers.find((m) => m.id === memberId) : undefined;
    const memberName = matched?.name || toCleanText(body.memberName, 80);
    if (!memberName) {
      throw new HttpError(400, 'Target team member is required');
    }

    const nowIso = new Date().toISOString();
    conversation.assigneeId = matched?.id || memberId || undefined;
    conversation.assignee = memberName;
    if (conversation.status === 'resolved') {
      conversation.status = 'open';
    }

    const comment = toCleanText(body.comment, MAX_TEXT_LENGTH);
    const note: MessageRecord = {
      id: makeId('msg'),
      type: 'note',
      text: comment || `@${memberName}`,
      time: nowIso,
      author: toCleanText(body.author, 80, actor),
      authorKind: 'operator',
      handoffToMemberId: matched?.id || memberId || undefined,
      handoffToMemberName: memberName,
    };

    conversation.messages.push(note);
    conversation.lastActivity = nowIso;

    // Mirror handoff onto customer timeline
    const customer = doc.customers.find((c) => c.id === conversation.customerId);
    if (customer) {
      customer.timeline.unshift({
        id: makeId('tl'),
        at: nowIso,
        type: 'handoff',
        title: `handoff:${memberName}`,
        detail: comment ? `${memberName}: ${comment.slice(0, 120)}` : memberName,
      });
    }

    await this.persist(actor);
    return { conversation, note };
  }

  /**
   * Records a reply authored by a specific agent (approved or auto-replied).
   * Always stores the public display label (agentDisplayName) separately from any internalName.
   */
  async addAgentReply(
    conversationId: string,
    body: {
      text?: unknown;
      agentId?: unknown;
      agentName?: unknown;
      internalAgentName?: unknown;
      operatorName?: unknown;
      autoReplied?: unknown;
      approvedBy?: unknown;
    },
    actor = 'ui'
  ): Promise<{ message: MessageRecord; conversation: ConversationRecord } | null> {
    const doc = await this.load();
    const conversation = doc.conversations.find((c) => c.id === conversationId);
    if (!conversation) return null;

    const text = toCleanText(body.text, MAX_TEXT_LENGTH);
    if (!text) throw new HttpError(400, 'Reply text is required');

    const agentId = toCleanText(body.agentId, 64);
    const matchedAgent = agentId ? doc.agents.find((a) => a.id === agentId) : undefined;
    const rawName = matchedAgent?.name || toCleanText(body.agentName, 80, 'Assistant');
    const internalName = matchedAgent?.internalName || toCleanText(body.internalAgentName, 80) || undefined;
    const operatorName = toCleanText(body.operatorName, 80, actor);
    const autoReplied = Boolean(body.autoReplied);
    const nowIso = new Date().toISOString();

    const message: MessageRecord = {
      id: makeId('msg'),
      type: 'agent',
      text,
      time: nowIso,
      author: rawName,
      authorKind: 'agent',
      agentId: matchedAgent?.id || agentId || undefined,
      agentDisplayName: rawName,
      operatorName,
      ...(internalName ? { internalAgentName: internalName } : {}),
      ...(autoReplied
        ? { autoReplied: true }
        : { approvedBy: toCleanText(body.approvedBy, 80, operatorName) }),
      status: 'sent',
    };

    conversation.messages.push(message);
    conversation.preview = text.slice(0, 180);
    conversation.lastActivity = nowIso;
    conversation.unread = 0;

    await this.persist(actor);
    return { message, conversation };
  }

  async addMessage(
    conversationId: string,
    body: Record<string, unknown>,
    actor = 'ui'
  ): Promise<{ message: MessageRecord; conversation: ConversationRecord } | null> {
    const doc = await this.load();
    const conversation = doc.conversations.find((c) => c.id === conversationId);
    if (!conversation) return null;
    const text = toCleanText(body.text, MAX_TEXT_LENGTH);
    if (!text) throw new HttpError(400, 'Message text is required');

    const msgType: MessageType =
      body.type === 'customer' || body.type === 'note' ? body.type : 'agent';
    const nowIso = new Date().toISOString();

    const message: MessageRecord = {
      id: makeId('msg'),
      type: msgType,
      text,
      time: nowIso,
      ...(msgType === 'note'
        ? { author: toCleanText(body.author, 80, actor) }
        : { status: 'sent' as const }),
    };

    conversation.messages.push(message);
    if (msgType !== 'note') {
      conversation.preview = text.slice(0, 180);
      conversation.lastActivity = nowIso;
      conversation.unread = msgType === 'customer' ? conversation.unread + 1 : 0;
    }

    await this.persist(actor);
    return { message, conversation };
  }

  async deleteConversation(conversationId: string, actor = 'ui'): Promise<boolean> {
    const doc = await this.load();
    const before = doc.conversations.length;
    doc.conversations = doc.conversations.filter((c) => c.id !== conversationId);
    if (doc.conversations.length === before) return false;
    await this.persist(actor);
    return true;
  }
}
