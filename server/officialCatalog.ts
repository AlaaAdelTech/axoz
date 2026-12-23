export type HubCategory =
  | 'channels'
  | 'commerce'
  | 'automation'
  | 'agents'
  | 'developer'
  | 'productivity';

export type HubKind = 'integration' | 'channel' | 'skill' | 'mcp-server' | 'plugin';

export interface OfficialIntegration {
  id: string;
  slug: string;
  name: string;
  displayName: { en: string; ar: string };
  summary: { en: string; ar: string };
  description: { en: string; ar: string };
  category: HubCategory;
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

export const OFFICIAL_INTEGRATIONS: OfficialIntegration[] = [
  {
    id: 'official:whatsapp-cloud',
    slug: 'whatsapp-business-cloud',
    name: 'whatsapp-business-cloud',
    displayName: {
      en: 'WhatsApp Business Cloud',
      ar: 'واتساب الأعمال الرسمي (Cloud API)',
    },
    summary: {
      en: 'Official Meta-compliant WhatsApp channel scoped strictly to your workspace and store context.',
      ar: 'قناة واتساب الرسمية المتوافقة مع سياسات Meta، مقيدة بسياق متجرك ومساحة عملك.',
    },
    description: {
      en: 'Connect your official Meta WhatsApp Business phone number directly to Axoz Unified Inbox and governed agents. Supports template messages, delivery webhooks, human handoffs, and transparent pass-through of Meta fees with zero markup (first 1,000 service messages/month free per number).',
      ar: 'اربط رقم واتساب الأعمال الرسمي مباشرةً بالصندوق الموحد والوكلاء المقيّدين بالصلاحيات. يدعم قوالب الرسائل، تنبيهات التسليم، التحويل للموظف البشري، وتمرير رسوم Meta بالتكلفة الفعلية بدون هامش ربح (أول 1,000 رسالة خدمة شهرياً مجانية لكل رقم).',
    },
    category: 'channels',
    kind: 'channel',
    source: 'official',
    status: 'available',
    version: '1.4.0',
    publisher: 'Axoz Core',
    license: 'Axoz Official',
    scopes: ['messages:read', 'messages:send', 'templates:read', 'webhooks:receive'],
    configFields: [
      { key: 'phoneNumberId', label: { en: 'Phone Number ID', ar: 'معرّف رقم الهاتف' }, placeholder: '10928374655', required: true },
      { key: 'wabaId', label: { en: 'WhatsApp Business Account ID', ar: 'معرّف حساب الأعمال (WABA)' }, placeholder: '28940123984', required: true },
      { key: 'verifyLabel', label: { en: 'Display Label', ar: 'اسم العرض داخل الصندوق' }, placeholder: 'Main Support Line', required: false },
    ],
    highlights: {
      en: ['Official Meta Cloud API (no Baileys ban risk)', 'Store-scoped service agent routing', 'Zero-markup fee pass-through'],
      ar: ['واجهة Meta الرسمية (تجنب مخاطر الحظر)', 'توجيه وكلاء خدمة مقيدين بسياق المتجر', 'تمرير رسوم Meta بدون هامش ربح'],
    },
    featured: true,
    accent: 'jade',
  },
  {
    id: 'official:salla',
    slug: 'salla-commerce-sync',
    name: 'salla-commerce-sync',
    displayName: {
      en: 'Salla Commerce Connector',
      ar: 'موصل متجر سلة (Salla)',
    },
    summary: {
      en: 'Read catalog, orders, and stock levels from Salla right beside every customer conversation.',
      ar: 'قراءة الكتالوج والطلبات ومستويات المخزون من سلة بجانب كل محادثة عميل.',
    },
    description: {
      en: 'Sync Salla orders, product catalog, and real-time available stock (Actual − Reserved − Damaged) into your optional commerce module. Enables instant order lookups with zero LLM tokens and low-stock deterministic alerts.',
      ar: 'مزامنة طلبات سلة وكتالوج المنتجات والمخزون المتاح الفعلي (الفعلي − المحجوز − التالف) داخل وحدة التجارة الاختيارية. يتيح فحص حالة الطلب بصفر توكن وتنبيهات انخفاض المخزون الحتمية.',
    },
    category: 'commerce',
    kind: 'integration',
    source: 'official',
    status: 'available',
    version: '1.2.0',
    publisher: 'Axoz Commerce',
    license: 'Axoz Official',
    scopes: ['orders:read', 'catalog:read', 'inventory:read', 'webhooks:orders'],
    configFields: [
      { key: 'storeDomain', label: { en: 'Store Domain', ar: 'رابط المتجر' }, placeholder: 'your-store.salla.sa', required: true },
      { key: 'storeLabel', label: { en: 'Store Name', ar: 'اسم المتجر الداخلي' }, placeholder: 'Riyadh Flagship', required: false },
    ],
    highlights: {
      en: ['Instant order status lookup for agents', 'Accurate reservation-aware inventory math', 'Optional read-only MVP safety'],
      ar: ['جلب فوري لحالة الطلب داخل المحادثة', 'حساب دقيق للمخزون مع المحجوز والتالف', 'وضع قراءة آمن اختياري لا يُفرض على غير التاجر'],
    },
    featured: true,
    accent: 'brass',
  },
  {
    id: 'official:zid',
    slug: 'zid-commerce-sync',
    name: 'zid-commerce-sync',
    displayName: {
      en: 'Zid Commerce Connector',
      ar: 'موصل متجر زد (Zid)',
    },
    summary: {
      en: 'Unify Zid orders, customer profiles, and SKU inventory inside your Axoz workspace.',
      ar: 'ربط طلبات زد وملفات العملاء ومخزون المنتجات مباشرةً داخل مساحة عمل Axoz.',
    },
    description: {
      en: 'Connect your Zid store to give support and sales agents accurate order context without switching tabs. Pair with deterministic flow triggers to alert your operations lead whenever stock drops below threshold.',
      ar: 'اربط متجرك في زد لتزويد وكلاء الخدمة والمبيعات بسياق الطلبات الحقيقي دون التنقل بين النوافذ، مع مشغّلات حتمية لتنبيه فريق العمليات عند انخفاض المخزون.',
    },
    category: 'commerce',
    kind: 'integration',
    source: 'official',
    status: 'available',
    version: '1.1.2',
    publisher: 'Axoz Commerce',
    license: 'Axoz Official',
    scopes: ['orders:read', 'catalog:read', 'customers:read'],
    configFields: [
      { key: 'storeDomain', label: { en: 'Zid Store URL', ar: 'رابط متجر زد' }, placeholder: 'store.zid.store', required: true },
      { key: 'branchName', label: { en: 'Default Branch', ar: 'الفرع الافتراضي' }, placeholder: 'Main Warehouse', required: false },
    ],
    highlights: {
      en: ['Side-by-side customer & order profile', 'Low-stock deterministic alerts', 'Arabic & English product context'],
      ar: ['ملف عميل وطلبات موحد بجانب الشات', 'تنبيهات حتمية لنقص المخزون', 'سياق منتجات عربي وإنجليزي'],
    },
    featured: true,
    accent: 'brass',
  },
  {
    id: 'official:scoped-mcp-gateway',
    slug: 'axoz-scoped-mcp-gateway',
    name: 'axoz-scoped-mcp-gateway',
    displayName: {
      en: 'Scoped MCP Gateway',
      ar: 'بوابة MCP المقيدة بالصلاحيات',
    },
    summary: {
      en: 'Run audited Model Context Protocol servers inside strict per-tenant permission boundaries.',
      ar: 'تشغيل خوادم MCP داخل حدود صلاحيات معزولة ومقيدة لكل مساحة عمل.',
    },
    description: {
      en: 'Expose internal tools and read-only endpoints to your AI agents through least-privilege MCP scopes, request quotas, timeout guardrails, and full audit logging. No agent can call an ungranted tool even if prompted.',
      ar: 'أتِح أدواتك الداخلية وواجهات القراءة للوكلاء عبر صلاحيات MCP بأقل امتياز ممكن، مع سقوف استخدام ومهل زمنية وسجل تدقيق كامل. لا يمكن للوكيل استدعاء أي أداة غير مصرح بها.',
    },
    category: 'developer',
    kind: 'mcp-server',
    source: 'official',
    status: 'available',
    version: '1.3.1',
    publisher: 'Axoz Security',
    license: 'Axoz Official',
    scopes: ['mcp:read', 'mcp:execute', 'audit:write'],
    configFields: [
      { key: 'serverLabel', label: { en: 'Gateway Label', ar: 'اسم البوابة' }, placeholder: 'Production MCP Proxy', required: true },
      { key: 'endpointUrl', label: { en: 'HTTPS Endpoint', ar: 'عنوان HTTPS' }, placeholder: 'https://mcp.example.com', required: true },
    ],
    highlights: {
      en: ['Per-tenant trust boundary', 'Tool-level allowlists & budgets', 'Exportable execution audit log'],
      ar: ['حد أمان منفصل لكل مستأجر', 'قوائم سماح على مستوى الأداة وميزانية', 'سجل تدقيق قابل للتصدير'],
    },
    featured: true,
    accent: 'orchid',
  },
  {
    id: 'official:telegram-bot',
    slug: 'telegram-bot-channel',
    name: 'telegram-bot-channel',
    displayName: {
      en: 'Telegram Bot Channel',
      ar: 'قناة بوت تليجرام',
    },
    summary: {
      en: 'Fast bidirectional Telegram messaging for customer support, lead capture, and internal ops alerts.',
      ar: 'قناة تليجرام ثنائية الاتجاه لدعم العملاء والتقاط الطلبات وتنبيهات العمليات الداخلية.',
    },
    description: {
      en: 'Route Telegram chats directly into Axoz folders, assign human teammates or governed agents, and send instant zero-token alerts to your operations group when orders stall or inventory drops.',
      ar: 'حوّل محادثات تليجرام إلى مجلدات Axoz، وزّعها على فريقك أو الوكلاء المقيّدين، وأرسل تنبيهات فورية بصفر توكن لمجموعة العمليات عند تعثّر طلب أو نقص مخزون.',
    },
    category: 'channels',
    kind: 'channel',
    source: 'official',
    status: 'available',
    version: '1.5.0',
    publisher: 'Axoz Core',
    license: 'Axoz Official',
    scopes: ['messages:read', 'messages:send', 'webhooks:receive'],
    configFields: [
      { key: 'botUsername', label: { en: 'Bot Username', ar: 'معرّف البوت' }, placeholder: '@YourStoreBot', required: true },
    ],
    highlights: {
      en: ['Instant webhook delivery', 'Works seamlessly with folders & routing', 'Great for internal ops alerts'],
      ar: ['استلام فوري عبر Webhook', 'تكامل سلس مع المجلدات والتوزيع', 'مثالي لتنبيهات فريق العمليات'],
    },
    accent: 'jade',
  },
  {
    id: 'official:webchat',
    slug: 'axoz-webchat-widget',
    name: 'axoz-webchat-widget',
    displayName: {
      en: 'WebChat Embed Widget',
      ar: 'ويدجت المحادثة للموقع (WebChat)',
    },
    summary: {
      en: 'Drop-in RTL/LTR customer chat widget for your storefront, landing page, or client portal.',
      ar: 'نافذة محادثة جاهزة بدعم RTL/LTR لمتجرك الإلكتروني أو موقعك أو بوابة العملاء.',
    },
    description: {
      en: 'Lightweight embeddable chat synced with your Unified Inbox and customer profiles. Automatically detects Arabic or English visitors and routes standard questions to deterministic answers first.',
      ar: 'ويدجت خفيف مرتبط مباشرةً بالصندوق الموحد وملفات العملاء. يتعرف تلقائياً على لغة الزائر (العربية أو الإنجليزية) ويوجه الأسئلة المتكررة للمسارات الحتمية أولاً.',
    },
    category: 'channels',
    kind: 'channel',
    source: 'official',
    status: 'available',
    version: '1.0.8',
    publisher: 'Axoz Core',
    license: 'Axoz Official',
    scopes: ['widget:embed', 'messages:read', 'messages:send'],
    configFields: [
      { key: 'allowedOrigin', label: { en: 'Website Origin', ar: 'نطاق الموقع المصرّح به' }, placeholder: 'https://yourstore.com', required: true },
    ],
    highlights: {
      en: ['Native Arabic RTL & English LTR', 'Zero per-seat widget markup', 'Links visitors to CRM profiles'],
      ar: ['دعم أصلي للعربية RTL والإنجليزية LTR', 'بدون رسوم إضافية لكل مقعد', 'ربط تلقائي بملفات العملاء'],
    },
    accent: 'jade',
  },
  {
    id: 'official:deterministic-flow-studio',
    slug: 'deterministic-flow-studio',
    name: 'deterministic-flow-studio',
    displayName: {
      en: 'Deterministic Flow Studio',
      ar: 'استوديو الأتمتة الحتمية',
    },
    summary: {
      en: '12 ready automation templates combining visual rules with optional agent steps—zero wasted tokens.',
      ar: '12 قالباً جاهزاً تجمع القواعد الحتمية المرئية بخطوات الوكيل الاختيارية دون إهدار التوكن.',
    },
    description: {
      en: 'Build workflows visually or describe them in plain Arabic/English. Every trigger, schedule, condition, tag, and alert executes deterministically at $0 model cost, calling an AI agent strictly when reasoning is required.',
      ar: 'ابنِ مساراتك بالسحب والإفلات أو بوصف عربي/إنجليزي طبيعي. كل محفز وجدولة وشرط ووسم وتنبيه يعمل بشكل حتمي بتكلفة ذكاء صفر، ولا يُستدعى الوكيل إلا عند الحاجة للفهم.',
    },
    category: 'automation',
    kind: 'plugin',
    source: 'official',
    status: 'available',
    version: '1.2.4',
    publisher: 'Axoz Automation',
    license: 'Axoz Official',
    scopes: ['flows:read', 'flows:write', 'schedules:manage'],
    configFields: [
      { key: 'defaultTimezone', label: { en: 'Timezone', ar: 'المنطقة الزمنية' }, placeholder: 'Asia/Riyadh', required: false },
    ],
    highlights: {
      en: ['12 launch templates included', 'Dry-run test mode before publish', 'Token savings tracked per flow'],
      ar: ['12 قالباً جاهزاً عند الإطلاق', 'وضع اختبار آمن قبل النشر', 'قياس التوكن الموفر لكل مسار'],
    },
    accent: 'orchid',
  },
  {
    id: 'official:agent-governance-suite',
    slug: 'agent-governance-suite',
    name: 'agent-governance-suite',
    displayName: {
      en: '5 Launch Agent Templates',
      ar: 'حزمة قوالب الوكلاء الخمسة',
    },
    summary: {
      en: 'Service, Sales, Content, Operations, and Analyst agents with Autonomy Levels 0/1/2 and kill-switch.',
      ar: 'وكلاء الخدمة والمبيعات والمحتوى والعمليات والمحلل مع مستويات الاستقلالية 0/1/2 وزر الإيقاف الفوري.',
    },
    description: {
      en: 'Deploy pre-configured roles tuned for SMB merchants and independent service providers. Sensitive actions like refunds, discounts, and bulk sends require human approval by default.',
      ar: 'شغّل وكلاء جاهزين للتجار والمستقلين بحدود واضحة. الإجراءات الحساسة كالاسترجاع والخصومات والرسائل الجماعية تتطلب موافقة بشرية افتراضياً.',
    },
    category: 'agents',
    kind: 'skill',
    source: 'official',
    status: 'available',
    version: '1.1.0',
    publisher: 'Axoz Core',
    license: 'Axoz Official',
    scopes: ['agents:configure', 'approvals:write', 'budgets:read'],
    configFields: [
      { key: 'defaultAutonomy', label: { en: 'Default Level (0–2)', ar: 'المستوى الافتراضي (0–2)' }, placeholder: '1', required: false },
    ],
    highlights: {
      en: ['Level 1 approval default on launch', 'Per-agent monthly spending caps', 'Instant kill-switch preserving logs'],
      ar: ['المستوى 1 افتراضياً للموافقة البشرية', 'سقف إنفاق شهري لكل وكيل', 'إيقاف فوري مع حفظ السجل'],
    },
    accent: 'orchid',
  },
  {
    id: 'official:signed-webhooks',
    slug: 'signed-webhooks-bridge',
    name: 'signed-webhooks-bridge',
    displayName: {
      en: 'Signed Webhooks Bridge',
      ar: 'جسر Webhooks الموقّع',
    },
    summary: {
      en: 'HMAC-verified inbound events with retries, idempotency, and per-tenant signature secrets.',
      ar: 'استقبال أحداث موقّعة بـ HMAC مع إعادة المحاولة ومنع التكرار ومفاتيح مستقلة لكل عميل.',
    },
    description: {
      en: 'Trigger deterministic flows or inbox updates from any external system using signed HTTPS webhooks. Includes payload schema validation, replay protection, and delivery tracing.',
      ar: 'أطلق مسارات الأتمتة أو تحديثات الصندوق من أي نظام خارجي عبر Webhooks موقّعة وآمنة، مع التحقق من البنية والحماية من التكرار وتتبع التسليم.',
    },
    category: 'developer',
    kind: 'integration',
    source: 'official',
    status: 'available',
    version: '1.0.5',
    publisher: 'Axoz Security',
    license: 'Axoz Official',
    scopes: ['webhooks:receive', 'audit:write'],
    configFields: [
      { key: 'sourceName', label: { en: 'Event Source Name', ar: 'اسم مصدر الأحداث' }, placeholder: 'CRM / Checkout', required: true },
    ],
    highlights: {
      en: ['HMAC signature verification', 'Idempotent retry queue', 'Per-tenant secret isolation'],
      ar: ['تحقق توقيع HMAC', 'إعادة محاولة ومنع تكرار', 'عزل أسرار كل عميل'],
    },
    accent: 'jade',
  },
  {
    id: 'official:customer-service-hub',
    slug: 'customer-service-hub-ext',
    name: 'customer-service-hub-ext',
    displayName: {
      en: 'Customer Service Hub Extension',
      ar: 'إضافة مركز خدمة العملاء',
    },
    summary: {
      en: 'Smart customer folders, unified profile panel, exclusive order scope, and agent handoffs.',
      ar: 'مجلدات عملاء ذكية، ملف عميل موحد، حصر الطلبات داخل المحادثة، وتحويلات الفريق.',
    },
    description: {
      en: 'The native Axoz customer operations workspace extension built to plug straight into OpenClaw-compatible Control UI hosts via clean middleware boundaries.',
      ar: 'إضافة مركز خدمة العملاء الرسمية المبنية للتكامل القياسي عبر طبقة وسيطة نظيفة دون تعديل نواة النظام المضيف.',
    },
    category: 'productivity',
    kind: 'plugin',
    source: 'official',
    status: 'available',
    version: '1.0.0',
    publisher: 'Axoz Core',
    license: 'Axoz Official',
    scopes: ['customers:read', 'conversations:write', 'folders:manage'],
    configFields: [
      { key: 'workspaceLabel', label: { en: 'Workspace Label', ar: 'اسم مساحة الخدمة' }, placeholder: 'Support Desk', required: false },
    ],
    highlights: {
      en: ['Folder unread glow indicators', 'Strict customer/order scoping', 'OpenClaw plugin manifest ready'],
      ar: ['تنبيه ضوئي للمجلدات عند الرسائل الجديدة', 'عزل عرض ملف العميل وطلباته', 'متوافقة مع بنية إضافات OpenClaw'],
    },
    accent: 'orchid',
  },
  {
    id: 'official:instagram-dm',
    slug: 'instagram-dm-channel',
    name: 'instagram-dm-channel',
    displayName: {
      en: 'Instagram DM Channel',
      ar: 'رسائل إنستغرام المباشرة (DM)',
    },
    summary: {
      en: 'Meta Graph API direct messaging for creators, marketers, and social-first stores.',
      ar: 'ربط رسائل إنستغرام عبر Meta Graph API لصناع المحتوى والمسوقين والمتاجر.',
    },
    description: {
      en: 'Planned for Phase 2 (H2 2027) once Meta app review completes. Unifies Instagram DMs, comment-to-DM triggers, and story replies inside Axoz Inbox.',
      ar: 'مخططة للمرحلة الثانية (النصف الثاني 2027) بعد استكمال مراجعة Meta، لجمع الرسائل الخاصة وردود التعليقات والقصص داخل الصندوق الموحد.',
    },
    category: 'channels',
    kind: 'channel',
    source: 'official',
    status: 'phase2',
    version: '0.9.0-beta',
    publisher: 'Axoz Core',
    license: 'Axoz Official',
    scopes: ['instagram:messages', 'webhooks:receive'],
    configFields: [],
    highlights: {
      en: ['Scheduled for H2 2027', 'Official Meta Graph API only', 'Ideal for marketers & creators'],
      ar: ['مجدولة للنصف الثاني 2027', 'عبر واجهة Meta الرسمية فقط', 'مثالية للمسوقين وصناع المحتوى'],
    },
    accent: 'brass',
  },
  {
    id: 'official:shopify-connector',
    slug: 'shopify-commerce-connector',
    name: 'shopify-commerce-connector',
    displayName: {
      en: 'Shopify Commerce Connector',
      ar: 'موصل شوبيفاي (Shopify)',
    },
    summary: {
      en: 'Global storefront sync for orders, SKUs, and fulfillment tracking inside Axoz.',
      ar: 'مزامنة الطلبات والمنتجات وتتبع الشحن لمتاجر شوبيفاي العالمية داخل Axoz.',
    },
    description: {
      en: 'Scheduled for Phase 2 (H2 2027) alongside two-way inventory synchronization and multi-store agency workflows.',
      ar: 'مجدولة للمرحلة الثانية (النصف الثاني 2027) بالتزامن مع مزامنة المخزون ثنائية الاتجاه ودعم الوكالات.',
    },
    category: 'commerce',
    kind: 'integration',
    source: 'official',
    status: 'phase2',
    version: '0.8.0-beta',
    publisher: 'Axoz Commerce',
    license: 'Axoz Official',
    scopes: ['orders:read', 'inventory:sync'],
    configFields: [],
    highlights: {
      en: ['Scheduled for H2 2027', 'Pairs with global USD billing', 'Multi-store ready'],
      ar: ['مجدولة للنصف الثاني 2027', 'متوافقة مع الفوترة العالمية USD', 'دعم تعدد المتاجر'],
    },
    accent: 'brass',
  },
];
