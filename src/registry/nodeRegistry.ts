/**
 * @file src/registry/nodeRegistry.ts
 * @description Unified Node Registry merging:
 *   1. Core built-in automation nodes
 *   2. Installed Axoz Marketplace extensions (backed by OpenClaw host registry)
 *   3. Connected MCP Server tools
 *
 * Phase-2 Integration Note:
 * When the parent host refreshes extensions or MCP servers, call
 * `buildUnifiedNodeCatalog(extensions, mcpServers)` to dynamically expose
 * every new tool in the Add-Nodes drawer, Command Palette, and Canvas.
 */

import type {
  MarketplaceExtension,
  McpServerDefinition,
  NodeCategory,
  NodeDefinition,
  NodeParameterSchema,
} from '../types/automation';

export const CORE_NODE_DEFINITIONS: NodeDefinition[] = [
  {
    type: 'webhookTrigger',
    name: 'Webhook Trigger',
    shortDesc: 'يبدأ التدفق عند استقبال طلب HTTP وارد',
    category: 'trigger',
    source: 'core',
    icon: 'Webhook',
    accentColor: '#14866d',
    inputs: 0,
    outputs: [{ id: 'out', label: 'البيانات' }],
    parameters: [
      { key: 'path', label: 'المسار', type: 'string', defaultValue: '/hooks/incoming-lead', required: true },
      { key: 'method', label: 'HTTP Method', type: 'select', defaultValue: 'POST', options: [
        { label: 'POST', value: 'POST' },
        { label: 'GET', value: 'GET' },
        { label: 'PUT', value: 'PUT' },
      ]},
      { key: 'authMode', label: 'التحقق', type: 'select', defaultValue: 'bearer', options: [
        { label: 'Bearer Token', value: 'bearer' },
        { label: 'HMAC Signature', value: 'hmac' },
        { label: 'بدون مصادقة', value: 'none' },
      ]},
    ],
    defaultParams: { path: '/hooks/incoming-lead', method: 'POST', authMode: 'bearer' },
    mockOutput: {
      event: 'order.created',
      orderId: 'ORD-2026-418',
      customer: { name: 'شركة المدار التقنية', email: 'ops@madar.sa', tier: 'enterprise' },
      amount: 14500,
      currency: 'SAR',
      priority: 'high',
      summary: 'طلب مؤسسي جديد بقيمة 14,500 ر.س',
      timestamp: '2026-12-22T14:20:00Z',
    },
    version: '1.2',
  },
  {
    type: 'scheduleTrigger',
    name: 'Schedule (Cron)',
    shortDesc: 'تشغيل دوري وفق جدول زمني محدد',
    category: 'trigger',
    source: 'core',
    icon: 'Clock',
    accentColor: '#0d9488',
    inputs: 0,
    outputs: [{ id: 'out', label: 'تشغيل' }],
    parameters: [
      { key: 'cron', label: 'تعبير Cron', type: 'string', defaultValue: '0 */6 * * *', required: true },
      { key: 'timezone', label: 'المنطقة الزمنية', type: 'select', defaultValue: 'Asia/Riyadh', options: [
        { label: 'Asia/Riyadh (UTC+3)', value: 'Asia/Riyadh' },
        { label: 'Africa/Cairo (UTC+2)', value: 'Africa/Cairo' },
        { label: 'UTC', value: 'UTC' },
      ]},
    ],
    defaultParams: { cron: '0 */6 * * *', timezone: 'Asia/Riyadh' },
    mockOutput: {
      trigger: 'schedule',
      cron: '0 */6 * * *',
      scheduledAt: '2026-12-22T12:00:00Z',
      summary: 'تشغيل دوري مجدول',
    },
    version: '1.0',
  },
  {
    type: 'httpRequest',
    name: 'HTTP Request',
    shortDesc: 'استدعاء أي واجهة REST أو GraphQL خارجية',
    category: 'action',
    source: 'core',
    icon: 'Globe',
    accentColor: '#2563eb',
    inputs: 1,
    outputs: [{ id: 'out', label: 'استجابة' }],
    parameters: [
      { key: 'method', label: 'الطريقة', type: 'select', defaultValue: 'POST', options: [
        { label: 'GET', value: 'GET' },
        { label: 'POST', value: 'POST' },
        { label: 'PUT', value: 'PUT' },
        { label: 'PATCH', value: 'PATCH' },
        { label: 'DELETE', value: 'DELETE' },
      ]},
      // Default placeholder endpoint pointing to the underlying OpenClaw API host.
      { key: 'url', label: 'الرابط (URL)', type: 'string', defaultValue: 'https://api.openclaw.dev/v1/enrich', required: true, supportsExpression: true },
      { key: 'headers', label: 'Headers (JSON)', type: 'json', defaultValue: '{\n  "Content-Type": "application/json"\n}' },
      { key: 'body', label: 'Body (JSON)', type: 'json', defaultValue: '{\n  "orderId": "{{ $json.orderId }}"\n}', supportsExpression: true },
    ],
    defaultParams: {
      method: 'POST',
      url: 'https://api.openclaw.dev/v1/enrich',
      headers: '{\n  "Content-Type": "application/json"\n}',
      body: '{\n  "orderId": "{{ $json.orderId }}"\n}',
    },
    mockOutput: {
      statusCode: 200,
      ok: true,
      riskScore: 18,
      enrichedCompany: 'Madar Technologies LLC',
      country: 'SA',
      amount: 14500,
      priority: 'high',
      summary: 'تم إثراء بيانات العميل بنجاح',
    },
    version: '2.1',
  },
  {
    type: 'aiAgent',
    name: 'Axoz AI Agent',
    shortDesc: 'تشغيل وكيل Axoz لتحليل البيانات واتخاذ القرار',
    category: 'ai',
    source: 'core',
    icon: 'Bot',
    accentColor: '#7c3aed',
    inputs: 1,
    outputs: [{ id: 'out', label: 'النتيجة' }],
    parameters: [
      { key: 'agentId', label: 'الوكيل المرتبط', type: 'select', defaultValue: 'agent-architect', options: [
        { label: 'مهندس التدفقات', value: 'agent-architect' },
        { label: 'محلل البيانات', value: 'agent-data' },
        { label: 'مشرف DevOps', value: 'agent-ops' },
        { label: 'وكيل خدمة العملاء', value: 'agent-support' },
      ]},
      { key: 'prompt', label: 'التعليمات (Prompt)', type: 'textarea', defaultValue: 'حلّل الطلب {{ $json.orderId }} بقيمة {{ $json.amount }} وحدد الأولوية والخطوة التالية.', required: true, supportsExpression: true },
      { key: 'temperature', label: 'درجة الإبداع', type: 'number', defaultValue: 0.2 },
    ],
    defaultParams: {
      agentId: 'agent-data',
      prompt: 'حلّل البيانات الواردة واستخرج ملخصاً تنفيذياً قصيراً.',
      temperature: 0.2,
    },
    mockOutput: {
      decision: 'approve_fast_track',
      confidence: 0.94,
      priority: 'high',
      summary: 'طلب مؤسسي موثوق بمخاطر منخفضة — يُوصى بالتفعيل الفوري وإشعار فريق المبيعات.',
      tokensUsed: 312,
    },
    version: '2.0',
  },
  {
    type: 'ifCondition',
    name: 'IF Condition',
    shortDesc: 'تفريع المسار إلى True / False حسب شرط منطقي',
    category: 'logic',
    source: 'core',
    icon: 'GitFork',
    accentColor: '#d97706',
    inputs: 1,
    outputs: [
      { id: 'true', label: 'True' },
      { id: 'false', label: 'False' },
    ],
    parameters: [
      { key: 'leftValue', label: 'القيمة الأولى', type: 'string', defaultValue: '{{ $json.amount }}', required: true, supportsExpression: true },
      { key: 'operator', label: 'المقارنة', type: 'select', defaultValue: 'gte', options: [
        { label: 'أكبر أو يساوي (>=)', value: 'gte' },
        { label: 'أكبر من (>)', value: 'gt' },
        { label: 'يساوي (==)', value: 'eq' },
        { label: 'لا يساوي (!=)', value: 'neq' },
        { label: 'يحتوي على', value: 'contains' },
      ]},
      { key: 'rightValue', label: 'القيمة الثانية', type: 'string', defaultValue: '5000', required: true },
    ],
    defaultParams: { leftValue: '{{ $json.amount }}', operator: 'gte', rightValue: '5000' },
    mockOutput: { branch: 'true', conditionMatched: true },
    version: '1.3',
  },
  {
    type: 'switchNode',
    name: 'Switch Router',
    shortDesc: 'توجيه البيانات لعدة مسارات بناءً على قيمة حقل',
    category: 'logic',
    source: 'core',
    icon: 'Split',
    accentColor: '#ea580c',
    inputs: 1,
    outputs: [
      { id: 'case_0', label: 'عالي' },
      { id: 'case_1', label: 'عادي' },
      { id: 'fallback', label: 'افتراضي' },
    ],
    parameters: [
      { key: 'field', label: 'الحقل المستهدف', type: 'string', defaultValue: '{{ $json.priority }}', required: true, supportsExpression: true },
      { key: 'case0Value', label: 'قيمة المسار 1', type: 'string', defaultValue: 'high' },
      { key: 'case1Value', label: 'قيمة المسار 2', type: 'string', defaultValue: 'normal' },
    ],
    defaultParams: { field: '{{ $json.priority }}', case0Value: 'high', case1Value: 'normal' },
    mockOutput: { matchedRoute: 'case_0', value: 'high' },
    version: '1.1',
  },
  {
    type: 'codeTransform',
    name: 'Code (JS Transform)',
    shortDesc: 'معالجة وتشكيل البيانات بكود JavaScript مخصص',
    category: 'data',
    source: 'core',
    icon: 'Code2',
    accentColor: '#4f46e5',
    inputs: 1,
    outputs: [{ id: 'out', label: 'المخرجات' }],
    parameters: [
      { key: 'code', label: 'الشيفرة البرمجية', type: 'code', defaultValue: 'return {\n  ...item,\n  processedAt: new Date().toISOString(),\n  tier: Number(item.amount || 0) >= 5000 ? "VIP" : "Standard"\n};', required: true },
    ],
    defaultParams: {
      code: 'return {\n  ...item,\n  processedAt: new Date().toISOString(),\n  tier: Number(item.amount || 0) >= 5000 ? "VIP" : "Standard"\n};',
    },
    mockOutput: { transformed: true, tier: 'VIP' },
    version: '1.4',
  },
  {
    type: 'mergeNode',
    name: 'Merge Branches',
    shortDesc: 'دمج نتائج مسارين أو أكثر في كائن واحد',
    category: 'logic',
    source: 'core',
    icon: 'Merge',
    accentColor: '#0891b2',
    inputs: 1,
    outputs: [{ id: 'out', label: 'مدمج' }],
    parameters: [
      { key: 'mode', label: 'وضع الدمج', type: 'select', defaultValue: 'combine', options: [
        { label: 'Combine Objects', value: 'combine' },
        { label: 'Append Array', value: 'append' },
        { label: 'Keep Latest', value: 'latest' },
      ]},
    ],
    defaultParams: { mode: 'combine' },
    mockOutput: { merged: true, mode: 'combine' },
    version: '1.0',
  },
  {
    type: 'waitNode',
    name: 'Wait / Delay',
    shortDesc: 'إيقاف التنفيذ مؤقتاً لفترة أو انتظار إشارة خارجية',
    category: 'logic',
    source: 'core',
    icon: 'Timer',
    accentColor: '#64748b',
    inputs: 1,
    outputs: [{ id: 'out', label: 'متابعة' }],
    parameters: [
      { key: 'durationMs', label: 'المدة (ms)', type: 'number', defaultValue: 800, required: true },
      { key: 'resumeOn', label: 'الاستئناف عند', type: 'select', defaultValue: 'timer', options: [
        { label: 'انتهاء المؤقت', value: 'timer' },
        { label: 'Webhook استئناف', value: 'webhook' },
      ]},
    ],
    defaultParams: { durationMs: 800, resumeOn: 'timer' },
    mockOutput: { waitedMs: 800, resumed: true },
    version: '1.0',
  },
  {
    type: 'setFields',
    name: 'Edit Fields (Set)',
    shortDesc: 'إنشاء أو تعديل حقول JSON بشكل مباشر قبل تمريرها',
    category: 'data',
    source: 'core',
    icon: 'Edit3',
    accentColor: '#0f766e',
    inputs: 1,
    outputs: [{ id: 'out', label: 'المخرجات' }],
    parameters: [
      { key: 'mode', label: 'وضع التحرير', type: 'select', defaultValue: 'merge', options: [
        { label: 'دمج مع البيانات السابقة', value: 'merge' },
        { label: 'استبدال كامل', value: 'replace' },
      ]},
      { key: 'assignments', label: 'تعيين الحقول (JSON)', type: 'json', defaultValue: '{\n  "status": "normalized",\n  "owner": "axoz-ops"\n}', supportsExpression: true },
    ],
    defaultParams: {
      mode: 'merge',
      assignments: '{\n  "status": "normalized",\n  "owner": "axoz-ops"\n}',
    },
    mockOutput: { status: 'normalized', owner: 'axoz-ops' },
    version: '2.0',
  },
  {
    type: 'filterNode',
    name: 'Filter Items',
    shortDesc: 'تمرير العناصر المطابقة فقط وتصفية الباقي بدقة',
    category: 'logic',
    source: 'core',
    icon: 'Filter',
    accentColor: '#b45309',
    inputs: 1,
    outputs: [
      { id: 'kept', label: 'مطابق' },
      { id: 'discarded', label: 'مرفوض' },
    ],
    parameters: [
      { key: 'field', label: 'الحقل', type: 'string', defaultValue: '{{ $json.priority }}', supportsExpression: true },
      { key: 'operator', label: 'الشرط', type: 'select', defaultValue: 'eq', options: [
        { label: 'يساوي', value: 'eq' },
        { label: 'لا يساوي', value: 'neq' },
        { label: 'يحتوي على', value: 'contains' },
      ]},
      { key: 'value', label: 'القيمة', type: 'string', defaultValue: 'high' },
    ],
    defaultParams: { field: '{{ $json.priority }}', operator: 'eq', value: 'high' },
    mockOutput: { filtered: true, keptCount: 1 },
    version: '1.2',
  },
  {
    type: 'splitInBatches',
    name: 'Loop Over Items',
    shortDesc: 'معالجة القوائم الضخمة على دفعات متسلسلة كما في n8n',
    category: 'logic',
    source: 'core',
    icon: 'Repeat',
    accentColor: '#9333ea',
    inputs: 1,
    outputs: [
      { id: 'loop', label: 'دفعة' },
      { id: 'done', label: 'اكتمل' },
    ],
    parameters: [
      { key: 'batchSize', label: 'حجم الدفعة', type: 'number', defaultValue: 10, required: true },
      { key: 'reset', label: 'إعادة ضبط المؤشر', type: 'select', defaultValue: 'false', options: [
        { label: 'لا', value: 'false' },
        { label: 'نعم', value: 'true' },
      ]},
    ],
    defaultParams: { batchSize: 10, reset: 'false' },
    mockOutput: { batchIndex: 1, batchSize: 10, remaining: 0 },
    version: '3.0',
  },
];

export function extensionToNodeDef(ext: MarketplaceExtension): NodeDefinition {
  return {
    type: `ext:${ext.id}`,
    name: ext.name,
    shortDesc: ext.description,
    category: 'extension',
    source: 'extension',
    providerId: ext.id,
    icon: ext.icon,
    accentColor: ext.accentColor,
    inputs: 1,
    outputs: ext.outputs ?? [{ id: 'out', label: 'النتيجة' }],
    parameters: ext.parameters,
    defaultParams: ext.defaultParams,
    mockOutput: ext.mockOutput,
    version: ext.version,
  };
}

export function mcpToolToNodeDef(
  server: McpServerDefinition,
  toolIndex: number
): NodeDefinition {
  const tool = server.tools[toolIndex];
  const parameters: NodeParameterSchema[] = Object.entries(tool.inputSchema).map(
    ([key, spec]) => ({
      key,
      label: spec.label,
      type: spec.type === 'json' ? 'json' : spec.type === 'boolean' ? 'boolean' : spec.type === 'number' ? 'number' : 'string',
      required: spec.required,
      placeholder: spec.placeholder,
      defaultValue: spec.defaultValue,
      supportsExpression: spec.type === 'string' || spec.type === 'json',
    })
  );
  const defaultParams: Record<string, unknown> = {};
  for (const [key, spec] of Object.entries(tool.inputSchema)) {
    defaultParams[key] = spec.defaultValue ?? '';
  }

  return {
    type: `mcp:${server.id}:${tool.name}`,
    name: tool.displayName,
    shortDesc: tool.description,
    category: 'mcp',
    source: 'mcp',
    providerId: server.id,
    toolName: tool.name,
    icon: server.icon,
    accentColor: server.accentColor,
    inputs: 1,
    outputs: [{ id: 'out', label: 'MCP Out' }],
    parameters,
    defaultParams,
    mockOutput: tool.mockOutput,
    version: server.version,
  };
}

export function buildUnifiedNodeCatalog(
  extensions: MarketplaceExtension[],
  mcpServers: McpServerDefinition[],
  customNodes: NodeDefinition[] = []
): NodeDefinition[] {
  const extDefs = extensions
    .filter((ext) => ext.installed)
    .map(extensionToNodeDef);

  const mcpDefs: NodeDefinition[] = [];
  for (const srv of mcpServers) {
    if (!srv.connected) continue;
    srv.tools.forEach((_tool, idx) => {
      mcpDefs.push(mcpToolToNodeDef(srv, idx));
    });
  }

  return [...CORE_NODE_DEFINITIONS, ...customNodes, ...extDefs, ...mcpDefs];
}

export function getNodeDefinition(
  nodeType: string,
  catalog: NodeDefinition[]
): NodeDefinition | undefined {
  return catalog.find((item) => item.type === nodeType);
}

export const CATEGORY_LABELS: Record<NodeCategory | 'all', string> = {
  all: 'الكل',
  trigger: 'المُشغّلات',
  logic: 'المنطق والتدفق',
  ai: 'وكلاء الذكاء',
  action: 'الإجراءات',
  data: 'تحويل البيانات',
  extension: 'إضافات Axoz',
  mcp: 'أدوات MCP',
};
