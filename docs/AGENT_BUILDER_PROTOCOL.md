# بروتوكول بناء الأتمتة بواسطة الوكلاء (`AGENT_BUILDER_PROTOCOL`)

يمكّن هذا البروتوكول وكلاء **Axoz / OpenClaw** من اكتشاف العقد والأدوات المتاحة، وبناء التدفقات أو تعديلها، والتحقق منها ذرياً، ثم تنفيذها مباشرة عبر `AxozAgentBuilder` دون أي تدخل هش في واجهة المستخدم.

---

## 1. دورة حياة بناء الأتمتة بالوكيل

```text
1. Discover   ──▶  engine.agentBuilder.getAvailableCapabilities()
2. Plan       ──▶  الوكيل يحول هدف المستخدم إلى قائمة AgentGraphOperation[]
3. Apply      ──▶  engine.agentBuilder.applyOperations(...) [تحقق ذري]
4. Repair     ──▶  إن فشل التحقق، يقرأ الوكيل validationIssues ويعيد الإرسال
5. Execute    ──▶  engine.executeWorkflowById(...) أو buildAndRun(...)
6. Stream     ──▶  الأحداث تصل حية عبر AxozEventBus → WebSocket → UI
```

---

## 2. العمليات المدعومة (`AgentGraphOperation`)

| العملية (`op`) | الحقول | الوظيفة |
|---|---|---|
| `addNode` | `id`, `nodeType`, `label`, `position?`, `params?`, `settings?` | إضافة عقدة جديدة ودمج `defaultParams` تلقائياً |
| `updateNode` | `id`, `label?`, `params?`, `settings?`, `disabled?` | تعديل خصائص أو معاملات عقدة قائمة |
| `removeNode` | `id` | حذف عقدة مع إزالة جميع روابطها الواردة والصادرة |
| `connect` | `id?`, `source`, `sourceHandle?`, `target`, `targetHandle?`, `label?` | ربط مخرج عقدة بمدخل عقدة أخرى |
| `disconnect` | `edgeId` | إزالة رابط محدد |

---

## 3. أكواد التحقق المرتجعة (`ValidationIssue.code`)

عند تفعيل `strictValidation: true` (وهو الإعداد الافتراضي)، لا يُحفظ أي تعديل يحتوي على خطأ واحد على الأقل، ويعيد المحرك قائمة منظمة تساعد الوكيل على إصلاح المخطط ذاتياً:

- `EMPTY_WORKFLOW` — لا توجد عقد قابلة للتنفيذ.
- `MISSING_NODE_ID` / `DUPLICATE_NODE_ID` / `DUPLICATE_EDGE_ID` — تعارض أو فقدان معرفات.
- `UNKNOWN_NODE_TYPE` — نوع العقدة غير مسجل في `AxozNodeRegistry` (قد تكون إضافة غير مثبّتة أو خادم MCP غير متصل).
- `MISSING_REQUIRED_PARAM` — حقل مطلوب غير معبأ (يحتوي على `nodeId` و `field`).
- `UNSAFE_HTTP_URL` — رابط ثابت في عقدة `httpRequest` ينتهك سياسة الروابط الصادرة.
- `DANGLING_EDGE_SOURCE` / `DANGLING_EDGE_TARGET` — رابط يشير إلى عقدة غير موجودة.
- `DAG_CYCLE_DETECTED` — حلقة دائرية في الرسم البياني تمنع التنفيذ الآمن.

---

## 4. أحداث البث الحي (`EngineEvent`)

| الحدث | متى يُبث؟ |
|---|---|
| `agent:mutated` | بعد حفظ تعديل ناجح أجراه وكيل على تدفق |
| `run:queued` | عند إضافة تشغيل إلى `AxozJobQueue` |
| `run:started` | عند بدء تنفيذ خطوات التدفق |
| `node:started` | عند بدء محاولة تنفيذ عقدة |
| `node:retrying` | قبل إعادة محاولة عقدة فاشلة (يتضمن `attempt`, `delayMs`, `error`) |
| `node:completed` | عند نجاح أو تخطي أو تحذير عقدة (`continueOnFail`) |
| `node:failed` | عند فشل عقدة بعد استنفاد المحاولات |
| `edge:activated` | عند تفعيل رابط نشط أو تخطي فرع غير مختار |
| `run:completed` / `run:failed` / `run:cancelled` | عند نهاية التشغيل |
| `registry:updated` | عند إضافة/حذف عقدة أو تفعيل إضافة أو خادم MCP |

---

## 5. مثال كامل للوكيل

```ts
const { build, run } = await engine.agentBuilder.buildAndRun(
  {
    agentId: 'agent-architect',
    workflowId: 'wf-vip-orders',
    workflowName: 'تصنيف وتوجيه الطلبات',
    operations: [
      { op: 'addNode', id: 'n1', nodeType: 'webhookTrigger', label: 'استقبال الطلب' },
      { op: 'addNode', id: 'n2', nodeType: 'codeTransform', label: 'تصنيف العميل' },
      { op: 'addNode', id: 'n3', nodeType: 'ifCondition', label: 'VIP؟', params: { leftValue: '{{ $json.amount }}', operator: 'gte', rightValue: '5000' } },
      { op: 'addNode', id: 'n4', nodeType: 'ext:ext-slack', label: 'إشعار Slack', params: { channel: '#vip', message: 'طلب {{ $json.orderId }}' } },
      { op: 'addNode', id: 'n5', nodeType: 'mcp:mcp-postgres:insert_order', label: 'حفظ في DB', params: { orderId: '{{ $json.orderId }}', tier: '{{ $json.tier }}' } },
      { op: 'connect', source: 'n1', target: 'n2' },
      { op: 'connect', source: 'n2', target: 'n3' },
      { op: 'connect', source: 'n3', sourceHandle: 'true', target: 'n4', label: 'True' },
      { op: 'connect', source: 'n3', sourceHandle: 'false', target: 'n5', label: 'False' },
    ],
  },
  { initialInput: { orderId: 'ORD-100', amount: 12000 } }
);
```
