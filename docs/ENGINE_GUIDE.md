# دليل تطوير وتشغيل محرك Axoz (`ENGINE_GUIDE`)

## 1. العقد الأساسية المدمجة (12 نوعاً)

| النوع (`nodeType`) | التصنيف | المخارج | الوصف |
|---|---|---|---|
| `webhookTrigger` | `trigger` | `out` | نقطة انطلاق عند استقبال حدث أو Payload خارجي |
| `scheduleTrigger` | `trigger` | `out` | نقطة انطلاق للجدولة الدورية |
| `httpRequest` | `action` | `out` | استدعاء HTTP/HTTPS مع حماية روابط ومهلة زمنية ووضع `dryRun` |
| `aiAgent` | `ai` | `out` | استدعاء وكيل الذكاء الاصطناعي عبر خطاف `invokeAgent` |
| `ifCondition` | `logic` | `true`, `false` | تفريع شرطي مع تخطٍ تلقائي للمسار غير النشط |
| `switchNode` | `logic` | `case_0`, `case_1`, `fallback` | توجيه متعدد المسارات حسب قيمة حقل |
| `filterNode` | `logic` | `kept`, `discarded` | تصفية البيانات وتوجيه المطابق والمرفوض |
| `setFields` | `data` | `out` | دمج أو استبدال حقول JSON |
| `codeTransform` | `data` | `out` | تحويل آمن بدون `eval` (تحويلات تصريحية أو مشغّل QuickJS خارجي) |
| `mergeNode` | `logic` | `out` | دمج مخرجات المسارات |
| `waitNode` | `logic` | `out` | تأخير زمني قابل للإلغاء الفوري عبر `AbortSignal` |
| `splitInBatches` | `logic` | `loop`, `done` | تقسيم القوائم إلى دفعات متسلسلة |

---

## 2. تسجيل عقدة مخصصة

```ts
engine.registerCustomNode(
  {
    type: 'custom.sms_gateway',
    name: 'SMS Gateway',
    shortDesc: 'إرسال رسائل SMS فورية',
    category: 'action',
    source: 'custom',
    icon: 'MessageSquare',
    accentColor: '#0f766e',
    inputs: 1,
    outputs: [{ id: 'out', label: 'النتيجة' }],
    parameters: [
      { key: 'to', label: 'الرقم', type: 'string', required: true, supportsExpression: true },
      { key: 'text', label: 'النص', type: 'textarea', required: true, supportsExpression: true },
    ],
    defaultParams: { to: '', text: '' },
  },
  async ({ params, input, getSecret, safeFetch, signal }) => {
    const apiKey = getSecret('SMS_API_KEY');
    if (!apiKey) throw new Error('Missing SMS_API_KEY secret');
    const res = await safeFetch('https://api.sms-provider.example/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: params.to, text: params.text }),
      signal,
    });
    return { output: { ...input, sent: res.ok, status: res.status }, items: 1 };
  }
);
```

---

## 3. ربط إضافات المنصة مباشرة (بدون سوق خاص)

```ts
engine.extensions.syncFromPlatform(hostExtensions);

// عند تثبيت أو إلغاء تثبيت إضافة داخل المنصة الرئيسية:
engine.extensions.setInstalled('ext-slack', true);   // تظهر فوراً في NodeRegistry وللوكلاء
engine.extensions.setInstalled('ext-slack', false);  // تختفي فوراً من NodeRegistry
```

في وضع `dryRun: true` لا يُستدعى المعالج الحقيقي `ext.execute` لتجنب أي آثار جانبية (مثل إرسال رسائل حقيقية أو تعديل قواعد البيانات)، ويُعاد `mockOutput` مع الوسم `_dryRun: true`.

---

## 4. ربط خوادم MCP الحقيقية (`@modelcontextprotocol/sdk`)

```ts
const engine = createAxozEngine({
  initialMcpServers: serversFromHost,
  mcpInvoker: async ({ server, tool, arguments: args, signal }) => {
    const client = await getConnectedMcpClient(server);
    return await client.callTool({ name: tool.name, arguments: args }, { signal });
  },
});
```

- يتم توليد تعريف العقدة `mcp:<serverId>:<toolName>` تلقائياً من `tool.inputSchema`.
- عند فصل الخادم (`engine.mcp.setConnected(id, false)`) تُزال جميع أدواته فوراً من `NodeRegistry`.

---

## 5. الترقية للإنتاج (Phase-2 Storage & Sandbox)

| المكون | الوضع الافتراضي الحالي | الترقية المقترحة للإنتاج |
|---|---|---|
| **التخزين** | `createMemoryStorageAdapter()` | تطبيق واجهة `EngineStorageAdapter` فوق `SQLite` (`node:sqlite` / `better-sqlite3`) للخفة، أو `PostgreSQL` للتوسع |
| **الطابور والجدولة** | `AxozJobQueue` + `AxozScheduler` | `pg-boss` فوق PostgreSQL (Cron + Retries بدون Redis) أو `BullMQ + Redis` لآلاف العمال |
| **تشغيل كود JS** | تحويلات تصريحية آمنة بدون `eval` | حقن `sandboxExecutor` مبني على `quickjs-emscripten` أو `isolated-vm` بحدود ذاكرة وزمن صارمة |
| **المفاتيح والأسرار** | خطاف `getSecret(name)` | قراءة من `process.env` أو مخزن أسرار الخادم فقط (لا تُخزّن داخل JSON التدفقات أبداً) |
| **البث الحي** | `AxozEventBus` | تمرير الأحداث مباشرة عبر WebSocket Gateway إلى واجهة Axoz |

---

## 6. الضمانات الأمنية المطبّقة في المحرك

- **تقييم تعبيرات آمن:** لا يوجد `eval` أو `new Function` أو تنفيذ أوامر Shell، مع حظر الوصول إلى مفاتيح `__proto__` و `constructor` و `prototype`.
- **فحص الروابط الصادرة:** `validateOutboundUrl` يقيد البروتوكولات على `http:` و `https:` فقط، ويحظر العناوين المحلية والخاصة ونطاقات `.local`/`.internal` وعناوين بيانات السحابة الوصفية (مع دعم `allowedHosts` عند الحاجة).
- **حدود التنفيذ:** مهلة زمنية صارمة عبر `AbortController`، سقف أقصى لعدد المحاولات والمهلة والتوازي عبر `SecurityPolicy`.
- **التحقق الذري قبل الحفظ:** `AxozAgentBuilder` يرفض حفظ أي تعديل غير صالح (عقد مفقودة، حلقات دائرية، حقول مطلوبة ناقصة، روابط غير آمنة).
- **عزل أخطاء المستمعين:** خطأ في أحد مستمعي `AxozEventBus` لا يعطل تنفيذ التدفق أو بقية المستمعين.
