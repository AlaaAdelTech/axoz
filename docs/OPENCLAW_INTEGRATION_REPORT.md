# تقرير الدمج المعماري مع OpenClaw (`openclaw` branch)

## 1. مرجع الكوميت الذي تم سحبه وفحصه

| البند | القيمة |
|---|---|
| **المستودع** | `https://github.com/AlaaAdelTech/axoz.git` |
| **الفرع** | `openclaw` |
| **الكوميت (SHA)** | `50b15c86100b2edf426d6cbfdf8dfbb8f9892bae` |
| **رسالة الكوميت** | `docs: add baseline documentation (Arabic/English)` |
| **ملف التحقق المحلي** | تم استنساخ الفرع بشكل معزول (shallow clone) في `/tmp/openclaw-upstream` دون المساس بنواة OpenClaw أو ببيئة المعاينة الحالية |
| **حالة `git status` داخل OpenClaw** | `?? extensions/customer-service/` (**صفر تعديلات على ملفات نواة OpenClaw الأصلية**) |

---

## 2. البنية المعمارية ذات الطبقتين (Enterprise Two-Layer Middleware)

تم فصل التكامل بالكامل إلى ثلاث طبقات قياسية تمنع كسر كود OpenClaw وتسمح بإضافة خدمات مستقبلية بجانب خدمة العملاء دون تكرار:

```text
┌────────────────────────────────────────────────────────────────────────────┐
│               المضيف الأساسي: OpenClaw Control UI (SolidJS 2.0.5)          │
│      src/plugin-sdk/control-ui.ts (ControlUiHost apiVersion: 1)            │
│      extensions/customer-service/ (Plugin Entry + HTTP + Gateway RPC)      │
└────────────────────────────────────┬───────────────────────────────────────┘
                                     │  defineControlUiPlugin / definePluginEntry
                                     ▼
┌────────────────────────────────────────────────────────────────────────────┐
│   الطبقة الوسيطة العامة (Layer 1): src/integration/openclaw-middleware/    │
│                                                                            │
│   • types.ts       — عقود قياسية تطابق ControlUiHost v1 + مرجع الكوميت     │
│   • transports.ts  — ناقلان قابلان للتبديل:                                │
│       1) OpenClawHostTransport (Gateway RPC + HTTP تحت host.basePath)      │
│       2) StandaloneHttpTransport (/api/ui/* للتشغيل المستقل)               │
│   • middleware.ts  — التحقق من apiVersion، إدارة دورة الحياة (AbortSignal) │
│                      سجل الخدمات، مزامنة حالة المضيف، الإشعارات، والتنقيح  │
└────────────────────────────────────┬───────────────────────────────────────┘
                                     │  registerService(module)
                                     ▼
┌────────────────────────────────────────────────────────────────────────────┐
│   طبقة تكامل خدمة العملاء حصراً (Layer 2):                                 │
│   src/integration/openclaw-middleware/services/customer-service/           │
│                                                                            │
│   • types.ts    — ثوابت القنوات، RPC methods (customer-service.*)، العقود  │
│   • hostSync.ts — تحويل وكلاء وجلسات OpenClaw إلى نموذج خدمة العملاء       │
│   • client.ts   — محوّل جميع عمليات الخدمة عبر النقل المزدوج (RPC / HTTP)  │
│   • runtime.ts  — ربط ديناميكي للعميل النشط (Hosted ↔ Standalone)          │
│   • mount.tsx   — محوّل DOM مستقل عن الإطار (mounts React 19 createRoot    │
│                   داخل حاوية صفحة OpenClaw SolidJS مع دعم RTL/LTR والتفكيك)│
│   • index.ts    — تسجيل الصفحة وعنصر القائمة الجانبية في Control UI        │
└────────────────────────────────────┬───────────────────────────────────────┘
                                     │  csApi Facade (api.ts)
                                     ▼
┌────────────────────────────────────────────────────────────────────────────┐
│         واجهة خدمة العملاء: src/features/customer-service/ (React 19)       │
│   المحادثات · ملف العميل الموحد · الطلبات · المجلدات · الإعدادات · الوكلاء │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. الخطوات التي تم تنفيذها بالتسلسل

1. **سحب وفحص فرع OpenClaw الفعلي (`50b15c86100b2edf426d6cbfdf8dfbb8f9892bae`):**
   - فحص `pnpm-workspace.yaml` و`ui/package.json` و`src/plugin-sdk/control-ui.ts` و`src/plugins/manifest-control-ui.ts` و`src/plugins/control-ui-assets.ts` و`packages/gateway-protocol/src/plugin-ui-capabilities.ts`.
   - فحص الإضافات الرسمية المرجعية داخل المستودع مثل `extensions/workboard/` و`extensions/admin-http-rpc/`.
2. **بناء الطبقة الوسيطة العامة (`src/integration/openclaw-middleware/`):**
   - التحقق الصارم من `apiVersion === 1` وربط دورة الحياة تلقائياً بـ `AbortSignal`.
   - دعم النقل المزدوج (OpenClaw Host RPC/HTTP مع `host.basePath`، أو HTTP مستقل `/api/ui/*`).
   - توفير واجهات موحدة لتسجيل الخدمات (`registerService`) والصفحات والقوائم الجانبية والإشعارات وتنقيح الأسرار (`redact`).
3. **بناء طبقة تكامل خدمة العملاء المخصصة (`src/integration/openclaw-middleware/services/customer-service/`):**
   - توجيه **جميع** عمليات خدمة العملاء عبر `createCustomerServiceClient(middleware)`.
   - تحويل وكلاء OpenClaw (`host.agents.rows`) إلى `AgentDirectoryRecord` مع وسم `source: 'host'` دون الكتابة فوق صلاحيات مساحة العمل المحلية.
   - بناء `mount.tsx` لتركيب تطبيق React 19 بالكامل داخل حاوية OpenClaw Control UI باستخدام `createRoot(container)` وتفكيكه بأمان عند الإغلاق.
4. **ربط الواجهة الحالية دون كسر أي مكون:**
   - تحويل `src/features/customer-service/services/api.ts` إلى واجهة رقيقة (Facade) تمرّر كل طلب حصراً عبر `getActiveCustomerServiceClient()`.
5. **إنشاء إضافة OpenClaw الرسمية الجاهزة (`openclaw-extension/customer-service/`):**
   - `openclaw.plugin.json`: بيان إضافة مطابق تماماً لمحققات OpenClaw الرسمية (`categories: ["inbox-collaboration"]`, `uiCapabilities: ["page", "navigation"]`).
   - `package.json`: بيانات حزمة `@openclaw/customer-service` متوافقة مع `scripts/build-plugin-control-ui.mts`.
   - `assets/navigation.svg`: أيقونة SVG نسبية مطلوبة من `normalizeManifestControlUi`.
   - `src/gatewayHandler.ts`: تسجيل مسار HTTP ببادئة `/api/customer-service` محمي بمصادقة `auth: "gateway"` وتسجيل طرق Gateway RPC (`customer-service.*`) بصلاحيات `operator.read` / `operator.write` مرتبطة بنفس `WorkspaceStore`.
   - `index.ts` و`browser/index.ts`: نقطتا الدخول القياسيتان للخادم والمتصفح.
6. **التركيب والتحقق الفعلي داخل نسخة OpenClaw المستنسخة:**
   - نسخ الإضافة إلى `/tmp/openclaw-upstream/extensions/customer-service/`.
   - تشغيل محققات OpenClaw الحقيقية (`validatePluginUiCapabilities` و`normalizeManifestControlUi`).
   - قياس حجم الحزمة المبنية مقابل حدود OpenClaw الصارمة.
   - التحقق من أن `git status` داخل OpenClaw لم يغيّر أي ملف أصلي.

---

## 4. التحديات الواقعية التي واجهناها وكيف تم حلها

| التحدي | السبب الجذري | الحل الهندسي |
|---|---|---|
| **اختلاف إطار الواجهة (React 19 مقابل SolidJS 2.0.5)** | واجهة OpenClaw (`openclaw-control-ui`) مبنية بـ SolidJS 2.0.5 بينما خدمة العملاء مبنية بـ React 19 + Tailwind CSS v4. | استخدام عقد OpenClaw القياسي `ControlUiView` الذي يقبل دالة تركيب DOM مجردة `(container, context)`، وتم تركيب تطبيق React 19 داخل `createRoot(container)` بدون لمس نواة SolidJS إطلاقاً. |
| **الحفاظ على بيئة التشغيل الحالية دون كسر المعاينة** | استبدال جذر مساحة العمل بمستودع pnpm الضخم لـ OpenClaw سيعطّل خادم المعاينة `port 3000` و`npm run build`. | الاحتفاظ بجذر المشروع قابلاً للبناء والتشغيل المستقل عبر `StandaloneHttpTransport`، وتجهيز الحزمة القابلة للتركيب داخل `openclaw-extension/customer-service/` مع التحقق منها داخل `/tmp/openclaw-upstream`. |
| **قيود `normalizeManifestControlUi` على `entry` و`navigationIcon`** | عند تشغيل محقق OpenClaw الفعلي ظهر خطأ: `controlUi.entry must be a JavaScript file in a dedicated dist subdirectory`، كما يشترط `navigationIcon` أن يكون مسار ملف `.svg` نسبي وليس اسم أيقونة نصي. | تحديث `controlUi.entry` إلى `dist/control-ui/customer-service/index.js` وإضافة `assets/navigation.svg` مع الإبقاء على `./browser/index.ts` داخل `package.json` (`openclaw.controlUi`) ليعيد سكربت OpenClaw بناءها بسلاسة. |
| **حدود حجم أصول Control UI في OpenClaw** | يفرض `src/plugins/control-ui-assets.ts` حدوداً صارمة: 4 MB للملف الواحد، 8 MB للحزمة الكاملة، 128 ملفاً كحد أقصى. | التحقق من الحزمة المبنية (`dist/`): إجمالي 20 ملفاً بحجم **2.33 MB** (وأكبر ملف **1.05 MB**)، أي أقل بكثير من حدود OpenClaw. |
| **إزالة الهوية المكررة (`Axoz`) وتوحيد الأشرطة** | عند دمج الخدمة داخل مشروع أكبر يجب ألا تكرر شعار المنصة الأم أو أزرار فتح النوافذ الجانبية. | إزالة شعار `Axoz` من الشريط العلوي والنصوص وعنوان الصفحة، وإزالة الأزرار المكررة من الشريط الأوسط مع تقليص سُمكه. |
| **خطأ `tsc` قديم في وحدة الأتمتة غير المرتبطة** | الملف `src/adapters/openclawHostBridge.ts` يشير إلى `../data/seedCatalog` المفقود مسبقاً. | لم يتم المساس به التزاماً بالتعديل الجراحي، في حين أن جميع ملفات خدمة العملاء والطبقة الوسيطة الجديدة تمر من البناء والاختبارات بنجاح. |

---

## 5. جدول طرق OpenClaw Gateway RPC ومسارات HTTP

| العملية | Gateway RPC Method | الصلاحية | مسار HTTP في OpenClaw |
|---|---|---|---|
| قراءة مساحة العمل | `customer-service.workspace.get` | `operator.read` | `GET /api/customer-service/workspace` |
| إنشاء عميل | `customer-service.customers.create` | `operator.write` | `POST /api/customer-service/customers` |
| تعديل عميل | `customer-service.customers.update` | `operator.write` | `PATCH /api/customer-service/customers/:id` |
| حذف عميل | `customer-service.customers.delete` | `operator.write` | `DELETE /api/customer-service/customers/:id` |
| إنشاء محادثة | `customer-service.conversations.create` | `operator.write` | `POST /api/customer-service/conversations` |
| تعديل محادثة | `customer-service.conversations.update` | `operator.write` | `PATCH /api/customer-service/conversations/:id` |
| حذف محادثة | `customer-service.conversations.delete` | `operator.write` | `DELETE /api/customer-service/conversations/:id` |
| إضافة رسالة / ملاحظة | `customer-service.messages.add` | `operator.write` | `POST /api/customer-service/conversations/:id/messages` |
| تحويل محادثة لزميل | `customer-service.conversations.transfer` | `operator.write` | `POST /api/customer-service/conversations/:id/transfer` |
| رد وكيل مع إسناد | `customer-service.conversations.agentReply` | `operator.write` | `POST /api/customer-service/conversations/:id/agent-reply` |
| إنشاء/تعديل/حذف مجلد | `customer-service.folders.*` | `operator.write` | `/api/customer-service/folders` |
| إعدادات إشارات المجلدات | `customer-service.folderSettings.update` | `operator.write` | `PATCH /api/customer-service/folder-settings` |
| قائمة أعضاء الفريق | `customer-service.team.list` | `operator.read` | `GET /api/customer-service/team` |
| قائمة الوكلاء | `customer-service.agents.list` | `operator.read` | `GET /api/customer-service/agents` |

---

## 6. خطوات النشر الفعلي داخل مستودع OpenClaw

1. انسخ `openclaw-extension/customer-service/` إلى `<openclaw>/extensions/customer-service/`.
2. أتح وحدات `src/integration/openclaw-middleware/` و`src/features/customer-service/` و`server/workspaceStore.ts` داخل مساحة العمل (أو كحزمة داخلية في `packages/`).
3. نفّذ بناء أصول Control UI عبر سكربت OpenClaw الرسمي:
   ```bash
   node --import ./scripts/tsx.mjs scripts/build-plugin-control-ui.mts extensions/customer-service
   ```
4. فعّل الإضافة (إن لم تكن مفعّلة افتراضياً عبر `enabledByDefault: true`) في إعدادات OpenClaw:
   ```json
   {
     "plugins": {
       "entries": {
         "customer-service": {
           "enabled": true,
           "config": { "preferRpc": true }
         }
       }
     }
   }
   ```
5. شغّل Gateway وافتح صفحة **Customer Service** من القائمة الجانبية في Control UI.

---

## 7. ملخص نتائج التحقق والاختبارات

- **اختبارات الوحدة والتكامل (`npx tsx --test`):** نجاح كامل لجميع الاختبارات (**13 / 13**) بما فيها:
  - التحقق من `apiVersion` ودورة حياة `AbortSignal` للطبقة الوسيطة.
  - تحويل وكلاء وجلسات OpenClaw والتوجيه المزدوج (RPC مقابل HTTP تحت `host.basePath` والوضع المستقل).
  - تسجيل وتشغيل Gateway RPC ومسار HTTP الفعلي داخل `WorkspaceStore` مؤقت.
  - توافق `openclaw.plugin.json` ومجلدات العملاء والمفاتيح المشفرة.
- **التحقق من محققات OpenClaw الحقيقية داخل `/tmp/openclaw-upstream`:**
  - `validatePluginUiCapabilities` → `{ ok: true, capabilities: ["page", "navigation"] }`
  - `normalizeManifestControlUi` → `{ ok: true, ... }`
  - `git status -s` → `?? extensions/customer-service/` (صفر تعديلات على نواة OpenClaw).
- **بناء الواجهة (`compile_applet`):** نجح دون أخطاء.
