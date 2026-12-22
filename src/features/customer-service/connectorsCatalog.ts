import type { ConnectorFieldDef, ConnectorKind, ConnectorState, ImportedChannelRecord } from './types';

/**
 * Axoz Marketplace catalog for Customer Service channels & connectors.
 *
 * Compatibility note:
 *   This marketplace structure builds on the underlying OpenClaw Marketplace
 *   extension/channel manifest format (`id`, `kind`, `apiBaseUrl`, `testPath`, `fields`).
 *
 * No channel is pre-connected: every imported channel starts strictly
 * `disconnected` and turns `connected` only after a verified server health check.
 */
export interface MarketplaceChannelTemplate {
  marketplaceId: string;
  name: string;
  descriptionAr: string;
  descriptionEn: string;
  kind: ConnectorKind;
  apiBaseUrl: string;
  testPath: string;
  authHeader: 'bearer' | 'x-api-key' | 'none';
  fields: ConnectorFieldDef[];
}

export const AXOZ_MARKETPLACE_CATALOG: MarketplaceChannelTemplate[] = [
  {
    marketplaceId: 'whatsapp',
    name: 'WhatsApp Business',
    descriptionAr: 'قناة واتساب الرسمية عبر Meta Graph API لاستقبال وإرسال رسائل العملاء.',
    descriptionEn: 'Official WhatsApp Cloud API channel via Meta Graph API.',
    kind: 'channel',
    apiBaseUrl: 'https://graph.facebook.com/v21.0',
    testPath: '/{phoneNumberId}?fields=id,display_phone_number',
    authHeader: 'bearer',
    fields: [
      { key: 'apiBaseUrl', type: 'url', required: true, defaultValue: 'https://graph.facebook.com/v21.0' },
      { key: 'phoneNumberId', type: 'text', required: true, placeholder: '123456789012345' },
      { key: 'accessToken', type: 'password', required: true, secret: true },
    ],
  },
  {
    marketplaceId: 'instagram',
    name: 'Instagram Direct',
    descriptionAr: 'ربط رسائل إنستغرام المباشرة والردود عليها من الصندوق الموحد.',
    descriptionEn: 'Instagram Direct Messages integration via Meta Graph API.',
    kind: 'channel',
    apiBaseUrl: 'https://graph.facebook.com/v21.0',
    testPath: '/{igUserId}?fields=id,username',
    authHeader: 'bearer',
    fields: [
      { key: 'apiBaseUrl', type: 'url', required: true, defaultValue: 'https://graph.facebook.com/v21.0' },
      { key: 'igUserId', type: 'text', required: true, placeholder: '17841400000000000' },
      { key: 'accessToken', type: 'password', required: true, secret: true },
    ],
  },
  {
    marketplaceId: 'telegram',
    name: 'Telegram Bot',
    descriptionAr: 'استقبال محادثات العملاء عبر بوت تيليجرام مباشرة.',
    descriptionEn: 'Telegram Bot API channel for instant customer messaging.',
    kind: 'channel',
    apiBaseUrl: 'https://api.telegram.org',
    testPath: '/bot{botToken}/getMe',
    authHeader: 'none',
    fields: [
      { key: 'apiBaseUrl', type: 'url', required: true, defaultValue: 'https://api.telegram.org' },
      { key: 'botToken', type: 'password', required: true, secret: true },
    ],
  },
  {
    marketplaceId: 'messenger',
    name: 'Facebook Messenger',
    descriptionAr: 'قناة رسائل صفحات فيسبوك لدمجها ضمن نفس صندوق المحادثات.',
    descriptionEn: 'Facebook Page Messenger channel via Meta Graph API.',
    kind: 'channel',
    apiBaseUrl: 'https://graph.facebook.com/v21.0',
    testPath: '/{pageId}?fields=id,name',
    authHeader: 'bearer',
    fields: [
      { key: 'apiBaseUrl', type: 'url', required: true, defaultValue: 'https://graph.facebook.com/v21.0' },
      { key: 'pageId', type: 'text', required: true },
      { key: 'accessToken', type: 'password', required: true, secret: true },
    ],
  },
  {
    marketplaceId: 'slack',
    name: 'Slack Connect',
    descriptionAr: 'تحويل تذاكر أو قنوات دعم سلاك إلى محادثات موحدة.',
    descriptionEn: 'Connect Slack support channels directly into Axoz Inbox.',
    kind: 'channel',
    apiBaseUrl: 'https://slack.com/api',
    testPath: '/auth.test',
    authHeader: 'bearer',
    fields: [
      { key: 'apiBaseUrl', type: 'url', required: true, defaultValue: 'https://slack.com/api' },
      { key: 'accessToken', type: 'password', required: true, secret: true },
    ],
  },
  {
    marketplaceId: 'discord',
    name: 'Discord Support',
    descriptionAr: 'متابعة رسائل خادم ديسكورد وربطها بملفات العملاء.',
    descriptionEn: 'Discord bot channel for community support threads.',
    kind: 'channel',
    apiBaseUrl: 'https://discord.com/api/v10',
    testPath: '/users/@me',
    authHeader: 'bearer',
    fields: [
      { key: 'apiBaseUrl', type: 'url', required: true, defaultValue: 'https://discord.com/api/v10' },
      { key: 'accessToken', type: 'password', required: true, secret: true },
    ],
  },
  {
    marketplaceId: 'email',
    name: 'Email (Resend)',
    descriptionAr: 'فحص نطاقات البريد الإلكتروني واستقبال/إرسال رسائل الدعم.',
    descriptionEn: 'Domain verification and email messaging via Resend API.',
    kind: 'channel',
    apiBaseUrl: 'https://api.resend.com',
    testPath: '/domains',
    authHeader: 'bearer',
    fields: [
      { key: 'apiBaseUrl', type: 'url', required: true, defaultValue: 'https://api.resend.com' },
      { key: 'apiKey', type: 'password', required: true, secret: true },
    ],
  },
  {
    marketplaceId: 'webchat',
    name: 'Live Webchat Widget',
    descriptionAr: 'قناة دردشة مباشرة لموقعك الإلكتروني مرتبطة بـ Axoz SaaS.',
    descriptionEn: 'Embeddable live webchat channel endpoint for your website.',
    kind: 'channel',
    apiBaseUrl: 'https://api.example.com',
    testPath: '/health',
    authHeader: 'x-api-key',
    fields: [
      { key: 'endpointUrl', type: 'url', required: true, placeholder: 'https://chat.yourcompany.com' },
      { key: 'widgetKey', type: 'password', required: false, secret: true },
    ],
  },
  {
    marketplaceId: 'salla',
    name: 'Salla Store',
    descriptionAr: 'استيراد بيانات المتجر والطلبات من منصة سلة v2.',
    descriptionEn: 'Sync store metadata and orders from Salla Admin v2.',
    kind: 'commerce',
    apiBaseUrl: 'https://api.salla.dev',
    testPath: '/admin/v2/store/info',
    authHeader: 'bearer',
    fields: [
      { key: 'storeUrl', type: 'url', required: true, defaultValue: 'https://api.salla.dev' },
      { key: 'accessToken', type: 'password', required: true, secret: true },
    ],
  },
  {
    marketplaceId: 'shopify',
    name: 'Shopify Store',
    descriptionAr: 'مزامنة الطلبات والعملاء من متجر شوبيفاي.',
    descriptionEn: 'Connect Shopify Admin API to view customer orders.',
    kind: 'commerce',
    apiBaseUrl: 'https://your-store.myshopify.com',
    testPath: '/admin/api/2025-01/shop.json',
    authHeader: 'x-api-key',
    fields: [
      { key: 'storeUrl', type: 'url', required: true, placeholder: 'https://your-store.myshopify.com' },
      { key: 'accessToken', type: 'password', required: true, secret: true },
    ],
  },
  {
    marketplaceId: 'store',
    name: 'Custom Store API',
    descriptionAr: 'ربط متجر خاص عبر نقطة اتصال HTTP ومفتاح X-API-Key.',
    descriptionEn: 'Connect any custom commerce backend via HTTP + X-API-Key.',
    kind: 'commerce',
    apiBaseUrl: '',
    testPath: '',
    authHeader: 'x-api-key',
    fields: [
      { key: 'endpointUrl', type: 'url', required: true, placeholder: 'https://store.yourcompany.com/api/health' },
      { key: 'apiKey', type: 'password', required: false, secret: true },
    ],
  },
  {
    marketplaceId: 'crm',
    name: 'Custom CRM Sync',
    descriptionAr: 'مزامنة ملفات العملاء الموحدة مع نظام CRM خارجي.',
    descriptionEn: 'Sync unified customer records with your external CRM.',
    kind: 'crm',
    apiBaseUrl: '',
    testPath: '',
    authHeader: 'bearer',
    fields: [
      { key: 'endpointUrl', type: 'url', required: true, placeholder: 'https://crm.yourcompany.com/api/ping' },
      { key: 'apiKey', type: 'password', required: false, secret: true },
    ],
  },
  {
    marketplaceId: 'ai',
    name: 'AI Provider',
    descriptionAr: 'ربط مزود نماذج متوافق مع OpenAI لمساعد الردود.',
    descriptionEn: 'Connect an OpenAI-compatible provider for reply drafting.',
    kind: 'ai',
    apiBaseUrl: 'https://api.openai.com/v1',
    testPath: '/models',
    authHeader: 'bearer',
    fields: [
      { key: 'apiBaseUrl', type: 'url', required: true, defaultValue: 'https://api.openai.com/v1' },
      { key: 'apiKey', type: 'password', required: true, secret: true },
      { key: 'model', type: 'text', required: false, placeholder: 'gpt-4o-mini' },
    ],
  },
];

function trimBase(value: string): string {
  return String(value || '').trim().replace(/\/+$/, '');
}

export function createInitialConnectorState(channel: ImportedChannelRecord): ConnectorState {
  const config: Record<string, string> = {};
  for (const field of channel.fields) {
    config[field.key] = field.defaultValue ?? '';
  }
  return {
    status: 'disconnected',
    config,
    lastCheckedAt: null,
    lastLatencyMs: null,
    lastStatus: null,
    lastError: null,
  };
}

export function isChannelConfigured(
  channel: ImportedChannelRecord,
  config: Record<string, string>
): boolean {
  return channel.fields.every((field) => {
    if (!field.required) return true;
    return Boolean(String(config[field.key] ?? '').trim());
  });
}

export function buildChannelTestRequest(
  channel: ImportedChannelRecord,
  config: Record<string, string>
): { url: string; method: 'GET' | 'HEAD'; headers: Record<string, string> } {
  const rawBase =
    config.apiBaseUrl || config.storeUrl || config.endpointUrl || channel.apiBaseUrl || '';
  const base = trimBase(rawBase);

  let resolvedPath = channel.testPath || '';
  resolvedPath = resolvedPath.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key: string) =>
    encodeURIComponent(String(config[key] ?? '').trim())
  );

  const url = resolvedPath
    ? `${base}${resolvedPath.startsWith('/') ? '' : '/'}${resolvedPath}`
    : base;

  const secret = String(config.accessToken || config.apiKey || config.widgetKey || '').trim();
  const headers: Record<string, string> = {};
  if (secret && channel.authHeader === 'bearer') {
    headers.Authorization = `Bearer ${secret}`;
  } else if (secret && channel.authHeader === 'x-api-key') {
    headers['X-API-Key'] = secret;
  }

  return { url, method: 'GET', headers };
}

export function parseMarketplaceManifestJson(
  rawJson: string
):
  | {
      ok: true;
      payload: Omit<ImportedChannelRecord, 'id' | 'importedAt'>;
    }
  | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax' };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Manifest must be a JSON object' };
  }
  const obj = parsed as Record<string, unknown>;
  const marketplaceId = String(obj.id || obj.marketplaceId || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '');
  const name = String(obj.name || '').trim().slice(0, 80);
  if (!marketplaceId || !name) {
    return { ok: false, error: 'Manifest requires "id" and "name"' };
  }
  const validKinds: ConnectorKind[] = ['channel', 'commerce', 'ai', 'crm'];
  const kind: ConnectorKind = validKinds.includes(obj.kind as ConnectorKind)
    ? (obj.kind as ConnectorKind)
    : 'channel';
  const apiBaseUrl = String(obj.apiBaseUrl || obj.endpointUrl || '').trim();
  if (apiBaseUrl && !/^https?:\/\//i.test(apiBaseUrl)) {
    return { ok: false, error: 'apiBaseUrl must use http or https' };
  }

  const fields: ConnectorFieldDef[] = Array.isArray(obj.fields)
    ? obj.fields
        .slice(0, 10)
        .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
        .map((f): ConnectorFieldDef => {
          const fieldType: ConnectorFieldDef['type'] =
            f.type === 'url' || f.type === 'password' ? f.type : 'text';
          return {
            key: String(f.key || '').trim().replace(/[^a-zA-Z0-9_]/g, ''),
            label: typeof f.label === 'string' ? f.label.trim().slice(0, 60) : undefined,
            type: fieldType,
            required: Boolean(f.required),
            secret: Boolean(f.secret || f.type === 'password'),
            defaultValue: typeof f.defaultValue === 'string' ? f.defaultValue : undefined,
            placeholder: typeof f.placeholder === 'string' ? f.placeholder : undefined,
          };
        })
        .filter((f) => Boolean(f.key))
    : [
        {
          key: 'endpointUrl',
          type: 'url',
          required: true,
          defaultValue: apiBaseUrl || undefined,
        },
        { key: 'apiKey', type: 'password', required: false, secret: true },
      ];

  const authHeader: 'bearer' | 'x-api-key' | 'none' =
    obj.authHeader === 'x-api-key' || obj.authHeader === 'none' ? obj.authHeader : 'bearer';

  return {
    ok: true,
    payload: {
      marketplaceId,
      name,
      description: String(obj.description || '').trim().slice(0, 240),
      kind,
      apiBaseUrl,
      testPath: String(obj.testPath || '').trim().slice(0, 160),
      authHeader,
      fields,
      source: 'manifest-import',
    },
  };
}
