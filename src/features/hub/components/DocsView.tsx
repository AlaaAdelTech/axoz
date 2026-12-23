import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Blocks,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Code2,
  Copy,
  FileCode2,
  Home,
  Info,
  Layers,
  Lock,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Locale } from '../types';
import { AxozLogoAnimated } from './BrandMarks';

const DOC_MCP_URL = 'https://docs.axoz.local/mcp/v1';

type DocGroupId = 'getting-started' | 'connectors' | 'security' | 'reference';

interface CodeTab {
  id: string;
  label: string;
  code: string;
}

interface ParamRow {
  name: string;
  type: string;
  defaultVal: string;
  description: { en: string; ar: string };
}

interface EndpointSpec {
  id: string;
  method: 'GET' | 'POST' | 'PATCH';
  path: string;
  summary: { en: string; ar: string };
  sampleResponse: string;
}

interface DocBlock {
  id: string;
  heading: { en: string; ar: string };
  body: { en: string; ar: string };
  diagram?: Array<{
    step: string;
    label: { en: string; ar: string };
    sub: { en: string; ar: string };
  }>;
  table?: ParamRow[];
  endpoints?: EndpointSpec[];
  callout?: {
    tone: 'info' | 'security';
    title: { en: string; ar: string };
    text: { en: string; ar: string };
  };
  steps?: Array<{
    title: { en: string; ar: string };
    detail: { en: string; ar: string };
  }>;
  codeTabs?: CodeTab[];
}

interface DocPage {
  id: string;
  group: DocGroupId;
  title: { en: string; ar: string };
  shortTitle: { en: string; ar: string };
  readMinutes: number;
  summary: { en: string; ar: string };
  blocks: DocBlock[];
  faqs?: Array<{ q: { en: string; ar: string }; a: { en: string; ar: string } }>;
}

const GROUP_META: Record<
  DocGroupId,
  { label: { en: string; ar: string }; desc: { en: string; ar: string }; icon: React.ComponentType<{ className?: string }> }
> = {
  'getting-started': {
    label: { en: 'Getting Started', ar: 'البداية السريعة' },
    desc: {
      en: 'Architecture overview, quickstart setup, and host language sync.',
      ar: 'نظرة معمارية شاملة، خطوات الإعداد الأولى، والتكامل مع النظام الأم.',
    },
    icon: Layers,
  },
  connectors: {
    label: { en: 'Connectors & MCP', ar: 'أدوات الربط (MCP)' },
    desc: {
      en: 'Register raw HTTP/SSE/stdio MCP servers and ClawHub packages.',
      ar: 'إضافة خوادم MCP الخام عبر HTTP وSSE وstdio والتوافق مع ClawHub.',
    },
    icon: Server,
  },
  security: {
    label: { en: 'Security & Governance', ar: 'الأمان والحوكمة' },
    desc: {
      en: 'Sandbox isolation, least-privilege scopes, and audit controls.',
      ar: 'سياسات العزل، مصفوفة الصلاحيات، ومراقبة السجل وإيقاف الأدوات.',
    },
    icon: ShieldCheck,
  },
  reference: {
    label: { en: 'API Reference', ar: 'مرجع API' },
    desc: {
      en: 'Interactive REST endpoints, payloads, and configuration schemas.',
      ar: 'نقاط النهاية التفاعلية، صيغ الطلبات والاستجابات، وملفات الإعداد.',
    },
    icon: Code2,
  },
};

const GROUP_ORDER: DocGroupId[] = ['getting-started', 'connectors', 'security', 'reference'];

const DOC_PAGES: DocPage[] = [
  {
    id: 'introduction',
    group: 'getting-started',
    title: { en: 'Introduction to Axoz Hub', ar: 'مقدمة إلى Axoz Hub' },
    shortTitle: { en: 'Introduction', ar: 'المقدمة' },
    readMinutes: 3,
    summary: {
      en: 'Unified integration gateway connecting Verified by Axoz connectors, ClawHub packages, and governed MCP servers inside one isolated workspace.',
      ar: 'بوابة التكامل الموحدة لإدارة الأدوات الموثّقة من Axoz، وحزم ClawHub، وأدوات الربط (MCP) ضمن بيئة عمل معزولة ومحكومة بالصلاحيات.',
    },
    blocks: [
      {
        id: 'pipeline',
        heading: { en: 'Request & Isolation Architecture', ar: 'مسار الطلب وطبقة العزل' },
        body: {
          en: 'Every integration call passes through scoped middleware before reaching any external service. Verified connectors carry tenant guarantees while external tools default to Sandbox.',
          ar: 'يمر كل طلب عبر طبقة تحقق وصلاحيات قبل الوصول لأي خدمة خارجية، مع بدء الأدوات الخارجية تلقائياً في وضع العزل (Sandbox).',
        },
        diagram: [
          {
            step: '01',
            label: { en: 'Client Request', ar: 'طلب الأداة' },
            sub: { en: 'Skill / MCP invoke', ar: 'استدعاء مهارة أو MCP' },
          },
          {
            step: '02',
            label: { en: 'Policy Guard', ar: 'فحص الصلاحيات' },
            sub: { en: 'Scopes & allowlist', ar: 'النطاقات والقوائم' },
          },
          {
            step: '03',
            label: { en: 'Sandbox Runtime', ar: 'بيئة العزل' },
            sub: { en: 'Isolated execution', ar: 'تشغيل محمي' },
          },
          {
            step: '04',
            label: { en: 'Audit Trail', ar: 'سجل النشاط' },
            sub: { en: 'Logged & reversible', ar: 'موثّق وقابل للتراجع' },
          },
        ],
        callout: {
          tone: 'info',
          title: { en: 'Read-only Docs MCP endpoint', ar: 'خادم MCP للقراءة فقط' },
          text: {
            en: 'Connect your personal agent using the Docs MCP URL in the side panel to query every page, schema, and policy automatically.',
            ar: 'اربط وكيلك الشخصي برابط Docs MCP من اللوحة الجانبية لقراءة جميع الصفحات والسياسات تلقائياً.',
          },
        },
      },
      {
        id: 'quickstart-steps',
        heading: { en: 'Quickstart in 3 Steps', ar: 'البدء خلال 3 خطوات' },
        body: {
          en: 'Set up your first verified connector or raw MCP server cleanly.',
          ar: 'اتبع الخطوات التالية لإضافة أول أداة موثّقة أو أداة ربط خام.',
        },
        steps: [
          {
            title: { en: 'Select a source tier', ar: 'اختر مصدر الأداة' },
            detail: {
              en: 'Start with Verified by Axoz for audited first-party connectors, or browse ClawHub for compatible packages.',
              ar: 'ابدأ بقسم «موثّق من Axoz» للأدوات المراجعة، أو تصفّح ClawHub للأدوات المتوافقة.',
            },
          },
          {
            title: { en: 'Inspect scopes & mode', ar: 'راجع الصلاحيات ووضع العزل' },
            detail: {
              en: 'External and custom tools launch in Sandbox mode with explicit write approvals enabled.',
              ar: 'تعمل الأدوات الخارجية والمخصصة في وضع العزل مع الموافقة الصريحة على عمليات الكتابة.',
            },
          },
          {
            title: { en: 'Govern from Settings & Access', ar: 'راقب وتحكّم من الإعدادات والصلاحيات' },
            detail: {
              en: 'Review audit events, configure timeouts, or pause all non-verified extensions in one click.',
              ar: 'راجع السجل واضبط المهلة أو أوقف جميع الأدوات غير الموثّقة بضغطة واحدة.',
            },
          },
        ],
      },
    ],
  },
  {
    id: 'host-sync',
    group: 'getting-started',
    title: { en: 'Embedding & Host Language Sync', ar: 'التكامل مع النظام الأم واللغة' },
    shortTitle: { en: 'Host Integration', ar: 'الربط مع النظام الأم' },
    readMinutes: 2,
    summary: {
      en: 'Axoz Hub inherits language and layout direction (RTL / LTR) directly from the parent OpenClaw platform with zero manual toggles.',
      ar: 'يرث Axoz Hub اللغة واتجاه الواجهة (RTL / LTR) تلقائياً من منصة OpenClaw الأم دون أزرار تبديل يدوية.',
    },
    blocks: [
      {
        id: 'locale-table',
        heading: { en: 'Resolution Priority', ar: 'ترتيب تحديد اللغة' },
        body: {
          en: 'The hub resolves locale deterministically in the order listed below.',
          ar: 'يتم تحديد اللغة وفق الأولوية الموضحة في الجدول التالي.',
        },
        table: [
          {
            name: '?lang=ar | en',
            type: 'query param',
            defaultVal: '—',
            description: { en: 'Highest priority override passed by host frame URL.', ar: 'أعلى أولوية عند تمريرها من رابط المنصة الأم.' },
          },
          {
            name: '__OPENCLAW_LOCALE__',
            type: 'window global',
            defaultVal: 'undefined',
            description: { en: 'Runtime locale injected directly by the OpenClaw container.', ar: 'قيمة اللغة المُمرّرة وقت التشغيل من بيئة OpenClaw.' },
          },
          {
            name: '<html lang="...">',
            type: 'DOM attribute',
            defaultVal: 'en',
            description: { en: 'Inherited document language when embedded inline.', ar: 'قراءة وسم اللغة مباشرة من المستند المضيف.' },
          },
          {
            name: 'navigator.language',
            type: 'browser API',
            defaultVal: 'en-US',
            description: { en: 'Fallback when running standalone outside the host shell.', ar: 'الاعتماد على لغة المتصفح عند التشغيل المستقل.' },
          },
        ],
        codeTabs: [
          {
            id: 'url',
            label: 'URL Param',
            code: `https://hub.axoz.ai/?lang=ar   // Arabic (RTL)\nhttps://hub.axoz.ai/?lang=en   // English (LTR)`,
          },
          {
            id: 'iframe',
            label: 'Host Embed',
            code: `<iframe\n  src="https://hub.axoz.ai/?lang=ar"\n  title="Axoz Hub"\n  allow="clipboard-write"\n/>`,
          },
        ],
      },
    ],
  },
  {
    id: 'mcp-connectors',
    group: 'connectors',
    title: { en: 'Registering Raw MCP Connectors', ar: 'إضافة أدوات الربط الخام (MCP)' },
    shortTitle: { en: 'Raw MCP Setup', ar: 'إعداد MCP الخام' },
    readMinutes: 4,
    summary: {
      en: 'Connect any Model Context Protocol server over Streamable HTTP, SSE, or local stdio using a guided form or raw mcp.json.',
      ar: 'اربط أي خادم MCP عبر Streamable HTTP أو SSE أو stdio المحلي باستخدام النموذج المنظم أو لصق إعداد mcp.json.',
    },
    blocks: [
      {
        id: 'mcp-schema',
        heading: { en: 'Configuration Schema', ar: 'مخطط الإعداد القياسي' },
        body: {
          en: 'All registered MCP servers validate against the fields below before activation.',
          ar: 'تتم مطابقة كل خادم MCP مضاف مع الحقول القياسية الموضحة أدناه.',
        },
        table: [
          {
            name: 'transport',
            type: '"http" | "sse" | "stdio"',
            defaultVal: '"http"',
            description: { en: 'Wire transport protocol used to invoke tools.', ar: 'بروتوكول الاتصال المستخدم لاستدعاء الأدوات.' },
          },
          {
            name: 'url',
            type: 'string (HTTPS)',
            defaultVal: 'required*',
            description: { en: 'Endpoint URL for HTTP or SSE transports.', ar: 'رابط نقطة النهاية لبروتوكولي HTTP وSSE.' },
          },
          {
            name: 'scopes',
            type: 'string[]',
            defaultVal: '["mcp:invoke"]',
            description: { en: 'Least-privilege scope allowlist granted to the connector.', ar: 'قائمة الصلاحيات الممنوحة للأداة.' },
          },
          {
            name: 'accessMode',
            type: '"sandbox" | "restricted" | "workspace"',
            defaultVal: '"sandbox"',
            description: { en: 'Isolation tier assigned on registration.', ar: 'مستوى العزل المطبق عند التسجيل.' },
          },
        ],
        codeTabs: [
          {
            id: 'mcp-json',
            label: 'mcp.json',
            code: JSON.stringify(
              {
                mcpServers: {
                  'orders-service': {
                    transport: 'http',
                    url: 'https://mcp.example.com/v1',
                    scopes: ['orders:read', 'mcp:invoke'],
                    accessMode: 'sandbox',
                  },
                },
              },
              null,
              2
            ),
          },
          {
            id: 'ts',
            label: 'TypeScript',
            code: `await fetch('/api/hub/installed', {\n  method: 'POST',\n  headers: { 'Content-Type': 'application/json' },\n  body: JSON.stringify({\n    id: 'custom:mcp:orders-service',\n    slug: 'orders-service',\n    displayName: 'Orders MCP',\n    source: 'custom',\n    kind: 'mcp-server',\n    scopes: ['orders:read'],\n    acceptedCommunityRisk: true,\n  }),\n});`,
          },
          {
            id: 'curl',
            label: 'cURL',
            code: `curl -X POST https://hub.axoz.local/api/hub/installed \\\n  -H "Content-Type: application/json" \\\n  -d '{"id":"custom:mcp:orders","slug":"orders","displayName":"Orders","source":"custom","kind":"mcp-server","acceptedCommunityRisk":true}'`,
          },
        ],
      },
      {
        id: 'mcp-secrets',
        heading: { en: 'Secret Handling', ar: 'إدارة المفاتيح السرية' },
        body: {
          en: 'Keep production API tokens in server-side environment variables rather than browser forms.',
          ar: 'احتفظ بمفاتيح الإنتاج السرية في متغيرات البيئة على الخادم بدلاً من إدخالها في المتصفح.',
        },
        callout: {
          tone: 'security',
          title: { en: 'Avoid pasting production keys', ar: 'لا تضع مفاتيح إنتاجية مباشرة' },
          text: {
            en: 'Use short-lived test headers in Sandbox mode and rotate tokens via your vault manager.',
            ar: 'استخدم ترويسات اختبار مؤقتة في وضع العزل واعتمد على مدير الأسرار لبيئة الإنتاج.',
          },
        },
      },
    ],
    faqs: [
      {
        q: { en: 'Why do custom MCP connectors default to Sandbox?', ar: 'لماذا تبدأ أدوات الربط الخام في وضع العزل؟' },
        a: {
          en: 'Non-verified connectors start sandboxed so administrators can inspect scopes and allowed domains before permitting write calls.',
          ar: 'تبدأ الأدوات غير الموثّقة داخل وضع العزل لمراجعة النطاقات والصلاحيات قبل السماح بأي عمليات تعديل.',
        },
      },
      {
        q: { en: 'Can I combine ClawHub skills with private MCP servers?', ar: 'هل يمكن الجمع بين مهارات ClawHub وخوادم MCP الخاصة؟' },
        a: {
          en: 'Yes. Both share the same permission matrix, audit trail, and rate-limit policies.',
          ar: 'نعم، تخضع جميع الأدوات لنفس مصفوفة الصلاحيات وسجل النشاط وحدود الطلبات.',
        },
      },
    ],
  },
  {
    id: 'clawhub-compat',
    group: 'connectors',
    title: { en: 'ClawHub Compatibility Layer', ar: 'التوافق مع ClawHub' },
    shortTitle: { en: 'ClawHub Compat', ar: 'توافق ClawHub' },
    readMinutes: 3,
    summary: {
      en: 'How Axoz Hub proxies ClawHub skills, plugins, and verified icons through allowlisted server routes with short-TTL caching.',
      ar: 'كيف يجلب Axoz Hub مهارات وإضافات ClawHub وأيقوناتها عبر وسيط خادم محمي وتخزين مؤقت سريع.',
    },
    blocks: [
      {
        id: 'proxy-rules',
        heading: { en: 'Allowlisted Proxy & Caching', ar: 'الوسيط الآمن والتخزين المؤقت' },
        body: {
          en: 'Client browsers never hit arbitrary third-party image or manifest origins directly. Requests pass through strict host allowlists, MIME checks, and payload size caps.',
          ar: 'لا يطلب المتصفح روابط خارجية غير مفحوصة؛ بل تمر جميع الصور والبيانات عبر فحص صارم للنطاق ونوع الملف والحجم.',
        },
        steps: [
          {
            title: { en: 'Domain validation', ar: 'التحقق من النطاق' },
            detail: {
              en: 'Only approved ClawHub and avatar hostnames are resolved by the server proxy.',
              ar: 'يتم السماح فقط بالنطاقات المعتمدة لـ ClawHub وأيقونات الناشرين.',
            },
          },
          {
            title: { en: 'Short-TTL caching', ar: 'تخزين مؤقت سريع' },
            detail: {
              en: 'Catalog responses stay fresh while keeping UI navigation instantaneous.',
              ar: 'تظل بيانات الفهرس محدّثة مع ضمان استجابة فورية أثناء التصفح.',
            },
          },
        ],
      },
    ],
  },
  {
    id: 'permissions-policy',
    group: 'security',
    title: { en: 'Permissions & Sandbox Policies', ar: 'سياسات الصلاحيات والعزل' },
    shortTitle: { en: 'Permissions', ar: 'الصلاحيات والعزل' },
    readMinutes: 4,
    summary: {
      en: 'Enforce least-privilege scopes, explicit write approvals, and one-click emergency pauses across your workspace.',
      ar: 'طبّق مبدأ أقل صلاحية ممكنة مع اشتراط الموافقة على عمليات الكتابة وإيقاف الأدوات الخارجية فوراً عند الحاجة.',
    },
    blocks: [
      {
        id: 'access-matrix',
        heading: { en: 'Access Mode Matrix', ar: 'مقارنة أوضاع الوصول' },
        body: {
          en: 'Assign the tightest isolation tier that fits each connector.',
          ar: 'اختر مستوى العزل الأنسب لكل أداة وفق طبيعة عملها.',
        },
        table: [
          {
            name: 'sandbox',
            type: 'default external',
            defaultVal: 'Read-only',
            description: { en: 'Dry-run isolation blocking destructive write mutations.', ar: 'بيئة اختبار معزولة تمنع التعديلات الحساسة.' },
          },
          {
            name: 'restricted',
            type: 'policy scoped',
            defaultVal: 'Allowlist',
            description: { en: 'Enforces explicit scope allowlists, timeouts, and rate limits.', ar: 'يفرض قائمة صلاحيات ومهلة تنفيذ وسقف طلبات.' },
          },
          {
            name: 'workspace',
            type: 'verified tier',
            defaultVal: 'Active',
            description: { en: 'Available across approved workflows with full audit logging.', ar: 'متاح للمسارات المعتمدة مع تسجيل كامل للعمليات.' },
          },
        ],
      },
    ],
  },
  {
    id: 'api-reference',
    group: 'reference',
    title: { en: 'REST API Reference', ar: 'مرجع REST API' },
    shortTitle: { en: 'API Reference', ar: 'مرجع API' },
    readMinutes: 3,
    summary: {
      en: 'Interactive catalog, installation, governance, and export endpoints exposed by Axoz Hub.',
      ar: 'نقاط النهاية التفاعلية لاستعراض الفهرس وإدارة التثبيت والحوكمة وتصدير الإعدادات.',
    },
    blocks: [
      {
        id: 'catalog-endpoints',
        heading: { en: 'Catalog & Governance Endpoints', ar: 'مسارات الفهرس والحوكمة' },
        body: {
          en: 'Click any endpoint card to inspect a sample response payload or copy the route path.',
          ar: 'انقر على أي مسار لعرض نموذج الاستجابة أو نسخ الرابط مباشرة.',
        },
        endpoints: [
          {
            id: 'ep-official',
            method: 'GET',
            path: '/api/hub/official',
            summary: { en: 'List Verified by Axoz first-party integrations.', ar: 'جلب قائمة التكاملات الموثّقة من Axoz.' },
            sampleResponse: JSON.stringify(
              { items: [{ id: 'official:slack', version: '2.4.0', status: 'verified' }], total: 12 },
              null,
              2
            ),
          },
          {
            id: 'ep-skills',
            method: 'GET',
            path: '/api/hub/clawhub/skills?sort=downloads&limit=15',
            summary: { en: 'Fetch ClawHub skills ordered by downloads with proxied icons.', ar: 'جلب مهارات ClawHub مرتبة حسب التنزيلات مع أيقونات محمية.' },
            sampleResponse: JSON.stringify(
              { items: [{ slug: 'web-research', version: '1.3.2', downloads: 14200 }], nextCursor: null },
              null,
              2
            ),
          },
          {
            id: 'ep-install',
            method: 'POST',
            path: '/api/hub/installed',
            summary: { en: 'Install or register a verified, ClawHub, or raw MCP tool.', ar: 'تثبيت أداة موثّقة أو مستوردة من ClawHub أو أداة MCP خام.' },
            sampleResponse: JSON.stringify(
              { id: 'custom:mcp:orders', enabled: true, accessMode: 'sandbox', scopes: ['mcp:invoke'] },
              null,
              2
            ),
          },
          {
            id: 'ep-pause',
            method: 'POST',
            path: '/api/hub/installed/pause-community',
            summary: { en: 'Emergency pause for all non-verified extensions.', ar: 'إيقاف طارئ لجميع الأدوات غير الموثّقة.' },
            sampleResponse: JSON.stringify({ pausedCount: 4, status: 'ok' }, null, 2),
          },
        ],
      },
    ],
  },
];

const METHOD_BADGE: Record<EndpointSpec['method'], string> = {
  GET: 'border-[#5C9E82]/35 bg-[#5C9E82]/12 text-[#6EB094]',
  POST: 'border-[#C84B31]/35 bg-[#C84B31]/12 text-[#DC5B40]',
  PATCH: 'border-[#C98F3A]/35 bg-[#C98F3A]/12 text-[#D4A04A]',
};

export function DocsView({ locale }: { locale: Locale }) {
  const isRtl = locale === 'ar';
  // 'overview' opens the structured multi-section landing page; any page id opens that article
  const [activeId, setActiveId] = useState<'overview' | string>('overview');
  const [openGroups, setOpenGroups] = useState<Record<DocGroupId, boolean>>({
    'getting-started': true,
    connectors: true,
    security: true,
    reference: true,
  });
  const [search, setSearch] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [selectedTab, setSelectedTab] = useState<Record<string, number>>({});
  const [openEndpoint, setOpenEndpoint] = useState<string | null>('ep-official');
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const [helpful, setHelpful] = useState<'yes' | 'no' | null>(null);

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // clipboard unavailable
    }
  };

  const toggleGroup = (g: DocGroupId) => {
    setOpenGroups((prev) => ({ ...prev, [g]: !prev[g] }));
  };

  const navigateTo = (id: 'overview' | string) => {
    setActiveId(id);
    setHelpful(null);
    if (id !== 'overview') {
      const target = DOC_PAGES.find((p) => p.id === id);
      if (target) {
        setOpenGroups((prev) => ({ ...prev, [target.group]: true }));
      }
    }
  };

  const mcpSnippet = JSON.stringify(
    {
      mcpServers: {
        'axoz-docs': {
          url: DOC_MCP_URL,
          transport: 'streamable-http',
          readOnly: true,
        },
      },
    },
    null,
    2
  );

  const agentPrompt = isRtl
    ? `استخدم خادم التوثيق Axoz Docs MCP على الرابط التالي لقراءة جميع الأدلة والبنية القياسية وسياسات الصلاحيات قبل التنفيذ:\n${DOC_MCP_URL}`
    : `Use the Axoz Docs MCP server below to read all guides, API schemas, and permission policies before implementing:\n${DOC_MCP_URL}`;

  const filteredPages = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return DOC_PAGES;
    return DOC_PAGES.filter(
      (p) =>
        p.title.en.toLowerCase().includes(q) ||
        p.title.ar.toLowerCase().includes(q) ||
        p.summary.en.toLowerCase().includes(q) ||
        p.summary.ar.toLowerCase().includes(q) ||
        p.blocks.some(
          (b) =>
            b.heading.en.toLowerCase().includes(q) ||
            b.heading.ar.toLowerCase().includes(q)
        )
    );
  }, [search]);

  const activePage =
    activeId === 'overview'
      ? null
      : filteredPages.find((p) => p.id === activeId) ||
        DOC_PAGES.find((p) => p.id === activeId) ||
        null;

  const activeIndex = activePage ? DOC_PAGES.findIndex((p) => p.id === activePage.id) : -1;
  const prevPage = activeIndex > 0 ? DOC_PAGES[activeIndex - 1] : null;
  const nextPage = activeIndex >= 0 && activeIndex < DOC_PAGES.length - 1 ? DOC_PAGES[activeIndex + 1] : null;

  return (
    <section className="space-y-5">
      {/* Compact Header — Strictly titled "Docs" only */}
      <div className="relative overflow-hidden rounded-2xl border border-[#EAE6DD]/[0.085] bg-[#101012] px-5 py-4 sm:px-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#EAE6DD]/[0.18] to-transparent"
        />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigateTo('overview')}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#EAE6DD]/[0.12] bg-[#19191C] text-[#EAE6DD] transition-colors hover:border-[#EAE6DD]/[0.26]"
              title="Docs"
            >
              <BookOpen className="h-4.5 w-4.5" />
            </button>
            <h1 className="text-lg font-bold tracking-[-0.02em] text-[#EAE6DD]">Docs</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => copy('top-mcp-url', DOC_MCP_URL)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#EAE6DD] px-3 text-xs font-semibold text-[#0D0D0E] transition-colors hover:bg-[#F5F2EC]"
            >
              {copiedKey === 'top-mcp-url' ? <Check className="h-3.5 w-3.5" /> : <Server className="h-3.5 w-3.5" />}
              <span>
                {copiedKey === 'top-mcp-url'
                  ? isRtl ? 'تم النسخ' : 'Copied'
                  : isRtl ? 'نسخ رابط MCP' : 'Copy MCP URL'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => copy('top-mcp-json', mcpSnippet)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#EAE6DD]/[0.12] bg-[#19191C] px-3 text-xs font-medium text-[#D4CFC4] transition-colors hover:border-[#EAE6DD]/[0.26]"
            >
              {copiedKey === 'top-mcp-json' ? (
                <Check className="h-3.5 w-3.5 text-[#5C9E82]" />
              ) : (
                <Code2 className="h-3.5 w-3.5 text-[#9E9A92]" />
              )}
              <span dir="ltr">mcp.json</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3-Column Documentation Portal */}
      <div className="grid gap-5 lg:grid-cols-[248px_minmax(0,1fr)] xl:grid-cols-[248px_minmax(0,1fr)_264px]">
        {/* Column 1: Collapsible Multi-Section Navigation Tree */}
        <aside className="h-fit rounded-2xl border border-[#EAE6DD]/[0.085] bg-[#101012] p-3.5 lg:sticky lg:top-4">
          <div className="relative mb-3.5">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#75716A]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isRtl ? 'ابحث في الصفحات...' : 'Search pages...'}
              className="h-8 w-full rounded-lg border border-[#EAE6DD]/[0.09] bg-[#161619] ps-8 pe-2.5 text-xs text-[#EAE6DD] placeholder:text-[#75716A] focus:border-[#EAE6DD]/[0.28] focus:outline-none"
            />
          </div>

          {/* Overview Link */}
          <button
            type="button"
            onClick={() => navigateTo('overview')}
            className={`relative mb-3 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-start text-xs font-medium transition-colors ${
              activeId === 'overview'
                ? 'bg-[#EAE6DD]/[0.09] text-[#EAE6DD]'
                : 'text-[#9E9A92] hover:bg-[#EAE6DD]/[0.04] hover:text-[#EAE6DD]'
            }`}
          >
            <Home className="h-3.5 w-3.5 shrink-0" />
            <span>{isRtl ? 'الصفحة الرئيسية' : 'Overview'}</span>
          </button>

          {/* Expandable / Collapsible Sections */}
          <nav className="space-y-2 border-t border-[#EAE6DD]/[0.06] pt-3">
            {GROUP_ORDER.map((groupId) => {
              const items = filteredPages.filter((p) => p.group === groupId);
              if (items.length === 0) return null;
              const isOpen = search.trim().length > 0 || openGroups[groupId];
              const GroupIcon = GROUP_META[groupId].icon;

              return (
                <div key={groupId} className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => toggleGroup(groupId)}
                    className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-start text-[11.5px] font-semibold text-[#D4CFC4] transition-colors hover:bg-[#EAE6DD]/[0.04]"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <GroupIcon className="h-3.5 w-3.5 shrink-0 text-[#9E9A92]" />
                      <span className="truncate">{GROUP_META[groupId].label[locale]}</span>
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 text-[#6F6C66] transition-transform duration-150 ${
                        isOpen ? 'rotate-0' : isRtl ? 'rotate-90' : '-rotate-90'
                      }`}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="ms-3.5 space-y-0.5 border-s border-[#EAE6DD]/[0.08] ps-2.5 py-1">
                          {items.map((page) => {
                            const active = activePage?.id === page.id;
                            return (
                              <button
                                key={page.id}
                                type="button"
                                onClick={() => navigateTo(page.id)}
                                className={`relative flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-start text-xs transition-colors ${
                                  active
                                    ? 'bg-[#EAE6DD]/[0.09] font-medium text-[#EAE6DD]'
                                    : 'text-[#9E9A92] hover:bg-[#EAE6DD]/[0.04] hover:text-[#EAE6DD]'
                                }`}
                              >
                                <span className="truncate">{page.shortTitle[locale]}</span>
                                {active && (
                                  <ChevronRight
                                    className={`h-3 w-3 shrink-0 text-[#C84B31] ${
                                      isRtl ? 'rotate-180' : ''
                                    }`}
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </nav>
        </aside>

        {/* Column 2: Main Multi-Page Content Area */}
        <main className="min-w-0 rounded-2xl border border-[#EAE6DD]/[0.085] bg-[#101012] p-6 sm:p-8">
          <AnimatePresence mode="wait">
            {!activePage ? (
              /* ── OVERVIEW / DIRECTORY LANDING PAGE ───────────────────── */
              <motion.div
                key="docs-overview"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-8"
              >
                <div className="border-b border-[#EAE6DD]/[0.08] pb-6">
                  <div className="inline-flex items-center gap-2 text-[11px] font-medium text-[#9E9A92]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#C84B31]" />
                    <span>{isRtl ? 'تصفح الأقسام والصفحات' : 'Browse sections & pages'}</span>
                  </div>
                  <h2 className="mt-2.5 text-2xl font-bold tracking-[-0.02em] text-[#EAE6DD] sm:text-[28px]">
                    {isRtl ? 'أدلة التكامل والمرجع' : 'Guides & Reference'}
                  </h2>
                  <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-[#9E9A92]">
                    {isRtl
                      ? 'اختر قسماً أو افتح صفحة محددة للاطلاع على بنية أدوات الربط (MCP)، وصيغ الإعداد، وسياسات العزل، ونقاط النهاية التفاعلية.'
                      : 'Open any section or page below for MCP schemas, configuration examples, sandbox policies, and interactive API endpoints.'}
                  </p>
                </div>

                {/* Section Directory Cards */}
                <div className="grid gap-4 sm:grid-cols-2">
                  {GROUP_ORDER.map((groupId) => {
                    const meta = GROUP_META[groupId];
                    const Icon = meta.icon;
                    const pages = DOC_PAGES.filter((p) => p.group === groupId);
                    return (
                      <div
                        key={groupId}
                        className="flex flex-col justify-between rounded-xl border border-[#EAE6DD]/[0.085] bg-[#141416] p-5 transition-colors hover:border-[#EAE6DD]/[0.2]"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#EAE6DD]/[0.1] bg-[#1A1A1D] text-[#EAE6DD]">
                              <Icon className="h-4 w-4" />
                            </div>
                            <span className="font-mono text-[10.5px] text-[#6F6C66]">
                              {pages.length} {isRtl ? 'صفحات' : pages.length === 1 ? 'page' : 'pages'}
                            </span>
                          </div>
                          <h3 className="mt-4 text-[15px] font-semibold text-[#EAE6DD]">
                            {meta.label[locale]}
                          </h3>
                          <p className="mt-1 text-xs leading-relaxed text-[#9E9A92]">
                            {meta.desc[locale]}
                          </p>
                        </div>

                        <div className="mt-4 space-y-1 border-t border-[#EAE6DD]/[0.07] pt-3">
                          {pages.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => navigateTo(p.id)}
                              className="group flex w-full items-center justify-between rounded-md px-2 py-1.5 text-start text-xs font-medium text-[#C5C0B6] transition-colors hover:bg-[#EAE6DD]/[0.05] hover:text-[#EAE6DD]"
                            >
                              <span className="truncate">{p.shortTitle[locale]}</span>
                              <ArrowRight
                                className={`h-3.5 w-3.5 shrink-0 text-[#6F6C66] transition-transform group-hover:text-[#EAE6DD] ${
                                  isRtl ? 'rotate-180 group-hover:-translate-x-0.5' : 'group-hover:translate-x-0.5'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Quick Jump Cards */}
                <div className="grid gap-3 border-t border-[#EAE6DD]/[0.08] pt-6 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => navigateTo('mcp-connectors')}
                    className="flex items-center gap-3 rounded-xl border border-[#EAE6DD]/[0.08] bg-[#141416] p-3.5 text-start transition-colors hover:border-[#C84B31]/45"
                  >
                    <Server className="h-4 w-4 shrink-0 text-[#C84B31]" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-[#EAE6DD]">mcp.json</div>
                      <div className="truncate text-[11px] text-[#75716A]">
                        {isRtl ? 'مخطط الربط الخام' : 'Raw setup schema'}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('permissions-policy')}
                    className="flex items-center gap-3 rounded-xl border border-[#EAE6DD]/[0.08] bg-[#141416] p-3.5 text-start transition-colors hover:border-[#5C9E82]/45"
                  >
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#5C9E82]" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-[#EAE6DD]">
                        {isRtl ? 'مصفوفة الصلاحيات' : 'Access Matrix'}
                      </div>
                      <div className="truncate text-[11px] text-[#75716A]">
                        {isRtl ? 'العزل والتحكم' : 'Sandbox tiers'}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('api-reference')}
                    className="flex items-center gap-3 rounded-xl border border-[#EAE6DD]/[0.08] bg-[#141416] p-3.5 text-start transition-colors hover:border-[#EAE6DD]/[0.24]"
                  >
                    <Blocks className="h-4 w-4 shrink-0 text-[#EAE6DD]" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-[#EAE6DD]">REST API</div>
                      <div className="truncate text-[11px] text-[#75716A]">
                        {isRtl ? 'نقاط النهاية' : 'Endpoints & JSON'}
                      </div>
                    </div>
                  </button>
                </div>
              </motion.div>
            ) : (
              /* ── INDIVIDUAL STRUCTURED DOC PAGE ─────────────────────── */
              <motion.article
                key={activePage.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-8"
              >
                {/* Breadcrumbs + Header */}
                <div className="border-b border-[#EAE6DD]/[0.08] pb-5">
                  <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
                    <button
                      type="button"
                      onClick={() => navigateTo('overview')}
                      className="font-medium text-[#9E9A92] transition-colors hover:text-[#EAE6DD]"
                    >
                      Docs
                    </button>
                    <span className="text-[#595650]">/</span>
                    <span className="text-[#9E9A92]">{GROUP_META[activePage.group].label[locale]}</span>
                    <span className="text-[#595650]">/</span>
                    <span className="font-medium text-[#EAE6DD]">{activePage.shortTitle[locale]}</span>
                  </div>

                  <h2 className="mt-3 text-2xl font-bold tracking-[-0.02em] text-[#EAE6DD] sm:text-[28px]">
                    {activePage.title[locale]}
                  </h2>
                  <p className="mt-2.5 text-[14px] leading-relaxed text-[#B0ABA2]">
                    {activePage.summary[locale]}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center gap-4 text-[11px] text-[#75716A]">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      {isRtl
                        ? `${activePage.readMinutes} دقائق للقراءة`
                        : `${activePage.readMinutes} min read`}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <FileCode2 className="h-3.5 w-3.5" />
                      <span dir="ltr">Spec v1</span>
                    </span>
                  </div>
                </div>

                {/* Rich Page Content Blocks */}
                {activePage.blocks.map((block) => {
                  const tabIdx = selectedTab[block.id] || 0;
                  const activeCode = block.codeTabs?.[tabIdx];
                  return (
                    <section key={block.id} id={`doc-${block.id}`} className="scroll-mt-6 space-y-4">
                      <h3 className="text-lg font-semibold text-[#EAE6DD]">
                        {block.heading[locale]}
                      </h3>
                      <p className="text-[13.5px] leading-[1.75] text-[#B8B4AC]">
                        {block.body[locale]}
                      </p>

                      {/* Architecture Flow Diagram */}
                      {block.diagram && (
                        <div className="grid gap-2.5 pt-1 sm:grid-cols-4">
                          {block.diagram.map((node, nIdx) => (
                            <div
                              key={node.step}
                              className="relative rounded-xl border border-[#EAE6DD]/[0.09] bg-[#141416] p-3.5"
                            >
                              <div className="flex items-center justify-between">
                                <span dir="ltr" className="font-mono text-[10.5px] font-semibold text-[#C84B31]">
                                  {node.step}
                                </span>
                                {nIdx < block.diagram!.length - 1 && (
                                  <ArrowRight
                                    className={`hidden h-3 w-3 text-[#595650] sm:block ${
                                      isRtl ? 'rotate-180' : ''
                                    }`}
                                  />
                                )}
                              </div>
                              <div className="mt-2 text-xs font-semibold text-[#EAE6DD]">
                                {node.label[locale]}
                              </div>
                              <div className="mt-0.5 text-[11px] text-[#75716A]">
                                {node.sub[locale]}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Structured Parameter Table */}
                      {block.table && (
                        <div className="overflow-x-auto rounded-xl border border-[#EAE6DD]/[0.09] bg-[#141416]">
                          <table className="w-full min-w-[520px] border-collapse text-start text-xs">
                            <thead>
                              <tr className="border-b border-[#EAE6DD]/[0.08] text-[#75716A]">
                                <th className="px-4 py-2.5 text-start font-medium">
                                  {isRtl ? 'المعامل' : 'Field'}
                                </th>
                                <th className="px-4 py-2.5 text-start font-medium">
                                  {isRtl ? 'النوع' : 'Type'}
                                </th>
                                <th className="px-4 py-2.5 text-start font-medium">
                                  {isRtl ? 'الافتراضي' : 'Default'}
                                </th>
                                <th className="px-4 py-2.5 text-start font-medium">
                                  {isRtl ? 'الوصف' : 'Description'}
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EAE6DD]/[0.06]">
                              {block.table.map((row) => (
                                <tr key={row.name}>
                                  <td dir="ltr" className="px-4 py-3 font-mono text-[11.5px] font-medium text-[#EAE6DD]">
                                    {row.name}
                                  </td>
                                  <td dir="ltr" className="px-4 py-3 font-mono text-[11px] text-[#C84B31]">
                                    {row.type}
                                  </td>
                                  <td dir="ltr" className="px-4 py-3 font-mono text-[11px] text-[#9E9A92]">
                                    {row.defaultVal}
                                  </td>
                                  <td className="px-4 py-3 text-[#B8B4AC]">
                                    {row.description[locale]}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {/* Interactive REST Endpoints */}
                      {block.endpoints && (
                        <div className="space-y-2.5">
                          {block.endpoints.map((ep) => {
                            const expanded = openEndpoint === ep.id;
                            return (
                              <div
                                key={ep.id}
                                className="overflow-hidden rounded-xl border border-[#EAE6DD]/[0.09] bg-[#141416]"
                              >
                                <button
                                  type="button"
                                  onClick={() => setOpenEndpoint(expanded ? null : ep.id)}
                                  className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-start transition-colors hover:bg-[#EAE6DD]/[0.03]"
                                >
                                  <div className="flex min-w-0 items-center gap-2.5">
                                    <span
                                      dir="ltr"
                                      className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${METHOD_BADGE[ep.method]}`}
                                    >
                                      {ep.method}
                                    </span>
                                    <code dir="ltr" className="truncate font-mono text-xs text-[#EAE6DD]">
                                      {ep.path}
                                    </code>
                                  </div>
                                  <ChevronDown
                                    className={`h-4 w-4 shrink-0 text-[#75716A] transition-transform ${
                                      expanded ? 'rotate-180' : ''
                                    }`}
                                  />
                                </button>
                                <AnimatePresence initial={false}>
                                  {expanded && (
                                    <motion.div
                                      initial={{ opacity: 0, height: 0 }}
                                      animate={{ opacity: 1, height: 'auto' }}
                                      exit={{ opacity: 0, height: 0 }}
                                      transition={{ duration: 0.16 }}
                                      className="overflow-hidden border-t border-[#EAE6DD]/[0.07]"
                                    >
                                      <div className="space-y-2.5 p-4">
                                        <div className="flex items-center justify-between gap-3">
                                          <p className="text-xs text-[#9E9A92]">{ep.summary[locale]}</p>
                                          <button
                                            type="button"
                                            onClick={() => copy(`ep-${ep.id}`, ep.path)}
                                            className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#D4CFC4] hover:text-white"
                                          >
                                            {copiedKey === `ep-${ep.id}` ? (
                                              <Check className="h-3 w-3 text-[#5C9E82]" />
                                            ) : (
                                              <Copy className="h-3 w-3" />
                                            )}
                                            <span>{isRtl ? 'نسخ المسار' : 'Copy path'}</span>
                                          </button>
                                        </div>
                                        <pre
                                          dir="ltr"
                                          className="overflow-x-auto rounded-lg border border-[#EAE6DD]/[0.07] bg-[#0B0B0C] p-3 font-mono text-[11.5px] leading-relaxed text-[#D4CFC4]"
                                        >
                                          {ep.sampleResponse}
                                        </pre>
                                      </div>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {block.callout && (
                        <div
                          className={`flex items-start gap-3 rounded-xl border p-4 text-xs leading-relaxed ${
                            block.callout.tone === 'security'
                              ? 'border-[#C98F3A]/28 bg-[#C98F3A]/[0.06] text-[#E5C585]'
                              : 'border-[#EAE6DD]/[0.12] bg-[#EAE6DD]/[0.04] text-[#D4CFC4]'
                          }`}
                        >
                          {block.callout.tone === 'security' ? (
                            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#C98F3A]" />
                          ) : (
                            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#9E9A92]" />
                          )}
                          <div>
                            <div className="font-semibold">{block.callout.title[locale]}</div>
                            <p className="mt-1 opacity-90">{block.callout.text[locale]}</p>
                          </div>
                        </div>
                      )}

                      {block.steps && (
                        <ol className="space-y-3 pt-1">
                          {block.steps.map((st, sIdx) => (
                            <li
                              key={sIdx}
                              className="flex items-start gap-3.5 rounded-xl border border-[#EAE6DD]/[0.075] bg-[#141416] p-4"
                            >
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#EAE6DD]/[0.14] bg-[#1C1C1F] font-mono text-xs font-bold text-[#EAE6DD]">
                                {sIdx + 1}
                              </span>
                              <div>
                                <div className="text-sm font-semibold text-[#EAE6DD]">
                                  {st.title[locale]}
                                </div>
                                <p className="mt-1 text-xs leading-relaxed text-[#9E9A92]">
                                  {st.detail[locale]}
                                </p>
                              </div>
                            </li>
                          ))}
                        </ol>
                      )}

                      {block.codeTabs && activeCode && (
                        <div className="overflow-hidden rounded-xl border border-[#EAE6DD]/[0.1] bg-[#0B0B0C]">
                          <div className="flex items-center justify-between gap-2 border-b border-[#EAE6DD]/[0.08] bg-[#141416] px-3 py-1.5">
                            <div className="flex items-center gap-1 overflow-x-auto">
                              {block.codeTabs.map((t, i) => (
                                <button
                                  key={t.id}
                                  type="button"
                                  onClick={() => setSelectedTab((prev) => ({ ...prev, [block.id]: i }))}
                                  className={`whitespace-nowrap rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                                    tabIdx === i
                                      ? 'bg-[#EAE6DD] text-[#0D0D0E]'
                                      : 'text-[#9E9A92] hover:text-white'
                                  }`}
                                >
                                  {t.label}
                                </button>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() => copy(`code-${block.id}-${activeCode.id}`, activeCode.code)}
                              className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#9E9A92] hover:text-white"
                            >
                              {copiedKey === `code-${block.id}-${activeCode.id}` ? (
                                <Check className="h-3.5 w-3.5 text-[#5C9E82]" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {copiedKey === `code-${block.id}-${activeCode.id}`
                                  ? isRtl ? 'نُسخ' : 'Copied'
                                  : isRtl ? 'نسخ' : 'Copy'}
                              </span>
                            </button>
                          </div>
                          <pre dir="ltr" className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-[#D4CFC4]">
                            {activeCode.code}
                          </pre>
                        </div>
                      )}
                    </section>
                  );
                })}

                {/* FAQ Accordion */}
                {activePage.faqs && activePage.faqs.length > 0 && (
                  <div className="space-y-2.5 border-t border-[#EAE6DD]/[0.08] pt-6">
                    <h3 className="text-base font-semibold text-[#EAE6DD]">
                      {isRtl ? 'أسئلة شائعة' : 'Frequently Asked'}
                    </h3>
                    {activePage.faqs.map((faq, idx) => {
                      const key = `${activePage.id}-faq-${idx}`;
                      const open = openFaq === key;
                      return (
                        <div key={key} className="overflow-hidden rounded-xl border border-[#EAE6DD]/[0.08] bg-[#141416]">
                          <button
                            type="button"
                            onClick={() => setOpenFaq(open ? null : key)}
                            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-start text-xs font-semibold text-[#EAE6DD]"
                          >
                            <span>{faq.q[locale]}</span>
                            <ChevronDown className={`h-4 w-4 shrink-0 text-[#75716A] transition-transform ${open ? 'rotate-180' : ''}`} />
                          </button>
                          {open && (
                            <div className="border-t border-[#EAE6DD]/[0.06] px-4 py-3 text-xs leading-relaxed text-[#9E9A92]">
                              {faq.a[locale]}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Feedback + Prev / Next Cards */}
                <div className="space-y-4 border-t border-[#EAE6DD]/[0.08] pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-[#75716A]">
                      {isRtl ? 'هل كانت هذه الصفحة مفيدة؟' : 'Was this page helpful?'}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setHelpful('yes')}
                        className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs transition-colors ${
                          helpful === 'yes'
                            ? 'border-[#5C9E82]/40 bg-[#5C9E82]/15 text-[#5C9E82]'
                            : 'border-[#EAE6DD]/[0.1] text-[#9E9A92] hover:text-white'
                        }`}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                        <span>{isRtl ? 'نعم' : 'Yes'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setHelpful('no')}
                        className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs transition-colors ${
                          helpful === 'no'
                            ? 'border-[#C98F3A]/40 bg-[#C98F3A]/15 text-[#D4A04A]'
                            : 'border-[#EAE6DD]/[0.1] text-[#9E9A92] hover:text-white'
                        }`}
                      >
                        <ThumbsDown className="h-3.5 w-3.5" />
                        <span>{isRtl ? 'لا' : 'No'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {prevPage ? (
                      <button
                        type="button"
                        onClick={() => navigateTo(prevPage.id)}
                        className="flex flex-col items-start rounded-xl border border-[#EAE6DD]/[0.08] bg-[#141416] p-3.5 text-start transition-colors hover:border-[#EAE6DD]/[0.22]"
                      >
                        <span className="inline-flex items-center gap-1 text-[10.5px] text-[#75716A]">
                          <ArrowLeft className={`h-3 w-3 ${isRtl ? 'rotate-180' : ''}`} />
                          {isRtl ? 'السابق' : 'Previous'}
                        </span>
                        <span className="mt-1 text-xs font-semibold text-[#EAE6DD]">
                          {prevPage.shortTitle[locale]}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => navigateTo('overview')}
                        className="flex flex-col items-start rounded-xl border border-[#EAE6DD]/[0.08] bg-[#141416] p-3.5 text-start transition-colors hover:border-[#EAE6DD]/[0.22]"
                      >
                        <span className="inline-flex items-center gap-1 text-[10.5px] text-[#75716A]">
                          <ArrowLeft className={`h-3 w-3 ${isRtl ? 'rotate-180' : ''}`} />
                          {isRtl ? 'العودة' : 'Back'}
                        </span>
                        <span className="mt-1 text-xs font-semibold text-[#EAE6DD]">
                          {isRtl ? 'الصفحة الرئيسية' : 'Overview'}
                        </span>
                      </button>
                    )}

                    {nextPage && (
                      <button
                        type="button"
                        onClick={() => navigateTo(nextPage.id)}
                        className="flex flex-col items-end rounded-xl border border-[#EAE6DD]/[0.08] bg-[#141416] p-3.5 text-end transition-colors hover:border-[#EAE6DD]/[0.22]"
                      >
                        <span className="inline-flex items-center gap-1 text-[10.5px] text-[#75716A]">
                          {isRtl ? 'التالي' : 'Next'}
                          <ArrowRight className={`h-3 w-3 ${isRtl ? 'rotate-180' : ''}`} />
                        </span>
                        <span className="mt-1 text-xs font-semibold text-[#EAE6DD]">
                          {nextPage.shortTitle[locale]}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </motion.article>
            )}
          </AnimatePresence>
        </main>

        {/* Column 3: Docs MCP Widget (no star icon!) + On-This-Page TOC */}
        <aside className="hidden h-fit space-y-4 xl:sticky xl:top-4 xl:block">
          <div className="rounded-2xl border border-[#EAE6DD]/[0.1] bg-[#141416] p-4 shadow-[inset_0_1px_0_rgba(234,230,221,0.045)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AxozLogoAnimated size={18} />
                <span className="text-xs font-bold text-[#EAE6DD]">
                  {isRtl ? 'خادم Docs MCP' : 'Docs MCP Server'}
                </span>
              </div>
              <Lock className="h-3.5 w-3.5 text-[#5C9E82]" />
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-[#9E9A92]">
              {isRtl
                ? 'امنح هذا الرابط لوكيلك الشخصي لتصفح التوثيق كاملاً تلقائياً.'
                : 'Share this read-only endpoint so your agent can read every page directly.'}
            </p>
            <code
              dir="ltr"
              className="mt-2.5 block truncate rounded-lg border border-[#EAE6DD]/[0.09] bg-[#0D0D0E] px-2.5 py-2 font-mono text-[10.5px] text-[#D4CFC4]"
            >
              {DOC_MCP_URL}
            </code>
            <div className="mt-2.5 space-y-1.5">
              <button
                type="button"
                onClick={() => copy('side-mcp-url', DOC_MCP_URL)}
                className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-[#EAE6DD] text-[11.5px] font-semibold text-[#0D0D0E] transition-colors hover:bg-[#F5F2EC]"
              >
                {copiedKey === 'side-mcp-url' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>
                  {copiedKey === 'side-mcp-url'
                    ? isRtl ? 'تم النسخ' : 'Copied'
                    : isRtl ? 'نسخ رابط MCP' : 'Copy MCP URL'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => copy('side-agent-prompt', agentPrompt)}
                className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-[#EAE6DD]/[0.12] bg-[#19191C] text-[11px] font-medium text-[#D4CFC4] transition-colors hover:border-[#EAE6DD]/[0.26]"
              >
                {copiedKey === 'side-agent-prompt' ? (
                  <Check className="h-3.5 w-3.5 text-[#5C9E82]" />
                ) : (
                  <Terminal className="h-3.5 w-3.5 text-[#9E9A92]" />
                )}
                <span>
                  {copiedKey === 'side-agent-prompt'
                    ? isRtl ? 'تم نسخ التوجيه' : 'Prompt copied'
                    : isRtl ? 'نسخ أمر للوكيل الشخصي' : 'Copy agent prompt'}
                </span>
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-[#EAE6DD]/[0.085] bg-[#101012] p-4">
            <div className="mb-2.5 text-[11px] font-semibold text-[#9E9A92]">
              {activePage
                ? isRtl ? 'في هذه الصفحة' : 'On this page'
                : isRtl ? 'أقسام التوثيق' : 'Sections'}
            </div>
            {activePage ? (
              <ul className="space-y-1.5 border-s border-[#EAE6DD]/[0.09] ps-3">
                {activePage.blocks.map((block) => (
                  <li key={block.id}>
                    <a
                      href={`#doc-${block.id}`}
                      className="block text-[11.5px] text-[#75716A] transition-colors hover:text-[#EAE6DD]"
                    >
                      {block.heading[locale]}
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="space-y-1.5 border-s border-[#EAE6DD]/[0.09] ps-3">
                {GROUP_ORDER.map((g) => (
                  <li key={g}>
                    <button
                      type="button"
                      onClick={() => {
                        const first = DOC_PAGES.find((p) => p.group === g);
                        if (first) navigateTo(first.id);
                      }}
                      className="block text-start text-[11.5px] text-[#75716A] transition-colors hover:text-[#EAE6DD]"
                    >
                      {GROUP_META[g].label[locale]}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4 flex items-center gap-1.5 border-t border-[#EAE6DD]/[0.07] pt-3 text-[10.5px] text-[#75716A]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#5C9E82]" />
              <span>{isRtl ? 'موثّق من Axoz' : 'Verified by Axoz'}</span>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
