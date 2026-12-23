export type Locale = 'en' | 'ar';
export type HubView =
  | 'explore'
  | 'official'
  | 'clawhub-skills'
  | 'mcp-servers'
  | 'plugins'
  | 'terminal-agents'
  | 'apps'
  | 'installed'
  | 'settings';
export type HubCategory = string;

export interface LiveCategoryEntry {
  id: string;
  officialCount: number;
  clawhubCount: number;
  total: number;
}
export type HubKind = 'integration' | 'channel' | 'skill' | 'mcp-server' | 'plugin';
export type PackageFamily = 'code-plugin' | 'bundle-plugin';
export type SkillSort = 'downloads' | 'stars' | 'updated';
export type AccessMode = 'workspace' | 'restricted' | 'sandbox';
export type LayoutMode = 'grid' | 'list';

export interface IntegrationPermissions {
  accessMode: AccessMode;
  allowedScopes: string[];
  allowExternalNetwork: boolean;
  requireApprovalForWrites: boolean;
  timeoutSeconds: number;
  rateLimitPerMinute: number;
  allowedHosts: string[];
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
  source: 'official' | 'clawhub' | 'custom' | 'workspace';
  summary: string;
  timestamp: string;
}

export interface OfficialIntegration {
  id: string;
  slug: string;
  name: string;
  displayName: { en: string; ar: string };
  summary: { en: string; ar: string };
  description: { en: string; ar: string };
  category: Exclude<HubCategory, 'all'>;
  kind: HubKind;
  source: 'official';
  status: 'available' | 'phase2';
  version: string;
  publisher: string;
  license: string;
  scopes: string[];
  configFields: Array<{
    key: string;
    label: { en: string; ar: string };
    placeholder: string;
    required: boolean;
  }>;
  highlights: { en: string[]; ar: string[] };
  featured?: boolean;
  accent: 'orchid' | 'jade' | 'brass';
}

export interface ClawHubItem {
  id: string;
  slug: string;
  displayName: string;
  summary: string;
  ownerHandle: string;
  categories: string[];
  topics: string[];
  version: string;
  license?: string | null;
  changelog?: string | null;
  family?: string;
  verificationTier?: string | null;
  isOfficialOnClawHub?: boolean;
  stats: {
    downloads: number;
    installs: number;
    stars: number;
    versions: number;
  };
  updatedAt: number | null;
  iconUrl: string | null;
  kind: HubKind;
  source: 'clawhub';
  referenceUrl: string;
  cliCommand: string;
}

export interface ClawHubSkillDetail {
  slug: string;
  displayName: string;
  summary: string;
  description: string;
  ownerHandle: string;
  ownerDisplayName: string;
  version: string;
  changelog: string;
  license: string | null;
  stats: {
    downloads: number;
    installs: number;
    stars: number;
    versions: number;
  };
  isSuspicious: boolean;
  referenceUrl: string;
  cliCommand: string;
}

export interface InstalledHubItem {
  id: string;
  slug: string;
  displayName: string;
  summary: string;
  source: 'official' | 'clawhub' | 'custom';
  kind: HubKind;
  category: string;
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

export const CATEGORIES: Array<{ id: string; en: string; ar: string }> = [
  { id: 'all', en: 'All categories', ar: 'جميع التصنيفات' },
  { id: 'channels', en: 'Channels', ar: 'القنوات' },
  { id: 'commerce', en: 'Commerce', ar: 'التجارة' },
  { id: 'automation', en: 'Automation', ar: 'الأتمتة' },
  { id: 'agents', en: 'Agents', ar: 'الوكلاء' },
  { id: 'developer', en: 'Developer & MCP', ar: 'المطورون وMCP' },
  { id: 'productivity', en: 'Operations', ar: 'العمليات' },
];

const EXTRA_CATEGORY_LABELS: Record<string, { en: string; ar: string }> = {
  knowledge: { en: 'Knowledge', ar: 'المعرفة' },
  security: { en: 'Security', ar: 'الأمان' },
  'developer-tools': { en: 'Developer Tools', ar: 'أدوات المطورين' },
  development: { en: 'Development', ar: 'التطوير' },
  'inbox-collaboration': { en: 'Inbox & Collab', ar: 'البريد والتعاون' },
  'sales-marketing': { en: 'Sales & Marketing', ar: 'المبيعات والتسويق' },
  'computer-use': { en: 'Computer Use', ar: 'التحكم بالجهاز' },
  research: { en: 'Research', ar: 'البحث' },
  integrations: { en: 'Integrations', ar: 'التكاملات' },
  data: { en: 'Data & Analytics', ar: 'البيانات والتحليلات' },
  writing: { en: 'Writing & Docs', ar: 'الكتابة والتوثيق' },
  media: { en: 'Media', ar: 'الوسائط' },
  memory: { en: 'Memory', ar: 'الذاكرة' },
  other: { en: 'Other', ar: 'أخرى' },
};

export function getCategoryLabel(id: string, locale: Locale): string {
  const base = CATEGORIES.find((c) => c.id === id);
  if (base) return base[locale];
  const extra = EXTRA_CATEGORY_LABELS[id];
  if (extra) return extra[locale];
  return id
    .split(/[-_]/g)
    .filter(Boolean)
    .map((w) => w.slice(0, 1).toUpperCase() + w.slice(1))
    .join(' ');
}

export const KIND_LABEL: Record<HubKind, { en: string; ar: string }> = {
  integration: { en: 'Connector', ar: 'موصل' },
  channel: { en: 'Channel', ar: 'قناة' },
  skill: { en: 'Skill', ar: 'مهارة' },
  'mcp-server': { en: 'MCP Server', ar: 'خادم MCP' },
  plugin: { en: 'Plugin', ar: 'إضافة' },
};

export const ACCESS_MODE_LABEL: Record<AccessMode, { en: string; ar: string; descEn: string; descAr: string }> = {
  sandbox: {
    en: 'Sandbox',
    ar: 'بيئة معزولة',
    descEn: 'Read-only dry run before granting live workspace access.',
    descAr: 'وضع اختبار معزول للقراءة فقط قبل منح صلاحية التشغيل الفعلي.',
  },
  restricted: {
    en: 'Restricted',
    ar: 'وصول مقيد',
    descEn: 'Available only to explicitly approved agents and workflows.',
    descAr: 'متاح فقط للوكلاء وسير العمل المصرّح لهم صراحةً.',
  },
  workspace: {
    en: 'Workspace',
    ar: 'كامل مساحة العمل',
    descEn: 'Available across all active agents inside this workspace.',
    descAr: 'متاح لجميع الوكلاء النشطين ضمن مساحة العمل الحالية.',
  },
};

export const KNOWN_SCOPES_META: Array<{
  scope: string;
  en: string;
  ar: string;
  risk: 'low' | 'medium' | 'high';
}> = [
  { scope: 'messages:read', en: 'Read incoming messages', ar: 'قراءة الرسائل الواردة', risk: 'low' },
  { scope: 'messages:send', en: 'Send outbound replies', ar: 'إرسال الردود والرسائل', risk: 'high' },
  { scope: 'customers:read', en: 'View customer profiles', ar: 'عرض ملفات العملاء', risk: 'low' },
  { scope: 'orders:read', en: 'Read order records', ar: 'قراءة بيانات الطلبات', risk: 'low' },
  { scope: 'orders:write', en: 'Create or update orders', ar: 'إنشاء وتحديث الطلبات', risk: 'high' },
  { scope: 'webhooks:receive', en: 'Receive webhook events', ar: 'استقبال أحداث Webhook', risk: 'medium' },
  { scope: 'mcp:invoke', en: 'Invoke MCP tools', ar: 'استدعاء أدوات MCP', risk: 'medium' },
  { scope: 'network:external', en: 'Outbound HTTPS calls', ar: 'اتصالات HTTPS خارجية', risk: 'high' },
];
