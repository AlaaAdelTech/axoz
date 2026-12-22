# Axoz Internal Automation Engine (`engine/`)

محرك أتمتة داخلي خفيف جداً مبني بـ **TypeScript (ESM)** بدون اعتماديات ثقيلة خارجية، ومصمَّم ليعمل مباشرة داخل خادم **Node.js 22+ / OpenClaw Gateway** مع دعم:

- قراءة إضافات المنصة الأساسية مباشرةً (بدون سوق إضافات منفصل).
- تحويل أدوات **MCP** تلقائياً إلى عقد DAG قابلة للتنفيذ.
- تمكين **وكلاء الذكاء الاصطناعي** من اكتشاف القدرات وبناء التدفقات والتحقق منها وتنفيذها مباشرة.
- تنفيذ طوبولوجي حتمي مع إعادة المحاولة (Retries + Backoff)، المهل الزمنية (Timeouts)، الإلغاء، التفريع الشرطي، وبث الأحداث لحظياً.
- أمان افتراضي: بدون `eval` / `new Function`، حماية من تلوث النماذج الأولية، وفحص الروابط الخارجية لحماية الخادم.

---

## خريطة المجلدات والملفات

```text
engine/
├── index.ts                      # نقطة الدخول العامة (Barrel Export)
├── engine.ts                     # الواجهة المجمّعة AxozAutomationEngine
├── README.md                     # دليل سريع للمحرك
├── core/
│   ├── types.ts                  # العقود والأنواع الأساسية للتدفقات، العقد، التشغيل والأحداث
│   ├── planner.ts                # مخطط DAG طوبولوجي (Kahn) + كشف الحلقات + موجات التنفيذ المتوازية
│   ├── expressions.ts            # مقيّم تعبيرات وشروط آمن بدون eval ({{ $json.* }}, {{ $node["..."].json.* }})
│   ├── sandbox.ts                # منفذ تحويلات تصريحية آمنة + واجهة لربط QuickJS/IsolatedVM لاحقاً
│   ├── validator.ts              # مدقق المخطط والروابط الخارجية والحقول المطلوبة والحلقات
│   └── runner.ts                 # AxozDagRunner (Retries, Timeouts, Branching, Dry-Run, Single-Node Test)
├── registry/
│   ├── nodeRegistry.ts           # سجل العقد الموحد (Core + Platform Extensions + MCP + Custom)
│   └── coreHandlers.ts           # المعالجات الأساسية المدمجة (12 نوع عقدة جاهزة)
├── adapters/
│   ├── platformExtensions.ts     # محوّل إضافات المنصة المباشر (لا يوجد سوق منفصل)
│   ├── mcpBridge.ts              # جسر MCP لتحويل الأدوات إلى عقد وتنفيذها عبر بروكسي
│   └── hostBridge.ts             # محوّل يربط المحرك مباشرة بواجهة OpenClawHostBridge في الفرونت-إند
├── agent/
│   ├── protocol.ts               # بروتوكول عمليات بناء وتعديل التدفقات للوكلاء
│   └── builder.ts                # AxozAgentBuilder (اكتشاف، تعديل ذري، تحقق، وتشغيل مباشر)
├── storage/
│   ├── types.ts                  # واجهات المستودعات (WorkflowRepository / RunRepository)
│   └── memoryStore.ts            # مخزن ذاكرة خفيف بدون اعتماديات (جاهز للاستبدال بـ SQLite أو PostgreSQL)
├── runtime/
│   ├── eventBus.ts               # ناقل أحداث مُنَمّط (Typed EventBus) للبث الحي عبر WebSocket / SSE
│   ├── queue.ts                  # طابور مهام خفيف محدد التوازي (JobQueue)
│   └── scheduler.ts              # مجدول مهام دوري (Interval / Cron-ready)
└── tests/
    ├── engine.test.ts            # اختبارات الوحدة للنواة والأمان ووقت التشغيل
    └── agentScenario.test.ts     # اختبارات E2E لسيناريو الوكلاء الذين يبنون ويشغّلون الأتمتة
```

---

## البدء السريع (Quick Start)

```ts
import { createAxozEngine, createEngineHostBridge } from './engine/index.ts';

const engine = createAxozEngine({
  securityPolicy: {
    maxConcurrency: 4,
    maxNodeTimeoutMs: 15_000,
    maxNodeRetries: 3,
  },
  initialExtensions: platformExtensionsFromHost,
  initialMcpServers: connectedMcpServersFromHost,
  mcpInvoker: async ({ server, tool, arguments: args, signal }) => {
    // في المرحلة الثانية: اربطه بـ @modelcontextprotocol/sdk
    return await callMcpTool(server, tool, args, signal);
  },
});

// بث الأحداث لحظياً نحو واجهة Axoz عبر WebSocket
engine.eventBus.subscribe((event) => {
  wsBroadcast(event);
});

// تشغيل مباشر عبر وكيل الذكاء الاصطناعي
const { build, run } = await engine.agentBuilder.buildAndRun({
  agentId: 'agent-architect',
  workflowId: 'wf-orders',
  operations: [
    { op: 'addNode', id: 'start', nodeType: 'webhookTrigger', label: 'Order Webhook' },
    { op: 'addNode', id: 'check', nodeType: 'ifCondition', label: 'VIP?', params: { leftValue: '{{ $json.amount }}', operator: 'gte', rightValue: '5000' } },
    { op: 'connect', source: 'start', target: 'check' },
  ],
}, { initialInput: { orderId: 'ORD-101', amount: 9000 } });

// أو ربطه مباشرةً بواجهة الاستوديو بدون تعديل أي مكون UI
const hostBridge = createEngineHostBridge(engine, agentsFromHost);
```

## تشغيل الاختبارات

```bash
npx tsx --test engine/tests/engine.test.ts engine/tests/agentScenario.test.ts
```

## التوثيق التفصيلي

- [الهندسة المعمارية الكاملة](../docs/ARCHITECTURE.md)
- [دليل تطوير المحرك والإضافات والأمان](../docs/ENGINE_GUIDE.md)
- [بروتوكول بناء الأتمتة بواسطة الوكلاء](../docs/AGENT_BUILDER_PROTOCOL.md)
- [تقرير المراجعة الشاملة والاختبارات](../docs/REVIEW_AND_TEST_REPORT.md)
