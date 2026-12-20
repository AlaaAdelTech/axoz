# Customer Service Hub / مركز التواصل مع العملاء

إضافة مستقلة لبيئة خدمة العملاء تعمل داخل مستودع OpenClaw دون تعديل كود OpenClaw الأصلي. تُقدَّم الواجهة بالعربية والإنجليزية وتتبع لغة وثيم OpenClaw تلقائياً.

An isolated customer-service workspace that lives in the OpenClaw repository without modifying OpenClaw source code. The UI supports Arabic and English and follows OpenClaw's inherited language and theme.

---

## التشغيل / Run

```bash
cd customer-service
node server.mjs --port 5180
```

افتح `http://127.0.0.1:5180/`. لا توجد اعتماديات npm مطلوبة؛ الخادم يخدم الملفات وواجهة البيانات والوكلاء وفحص الموصلات، وتُحفظ بيانات العملاء والمحادثات في `data/workspace.json`.

Open `http://127.0.0.1:5180/`. No npm dependencies are required; the server handles static files, the data/agent API and connector checks, and persists customers/conversations in `data/workspace.json`.

---

## المزايا / Features

### العربية

- **الصندوق الموحّد**: محادثات متعددة القنوات، بحث، فلاتر، أولويات، ووسوم.
- **المحادثة**: رسائل واردة وصادرة، بطاقات طلبات، ملاحظات داخلية، ردود جاهزة، ومسودات الوكيل.
- **الوكيل الذكي**: اقتراحات، مسودات، ملخصات، استخراج بيانات الطلب، وسياق المحادثة.
- **ملف العميل الكامل**: يُفتح كصفحة كاملة داخل مساحة العمل، ويدعم إضافة عميل جديد وتعديل البيانات وإضافة/حذف الملاحظات والعناوين والطلبات وتحديث حالة الطلب.
- **وصول الوكلاء (API)**: مفاتيح ثابتة للوكلاء من `config/agent-keys.json` لقراءة وتعديل العملاء والملاحظات والعناوين والطلبات عبر `/api/v1/*`.
- **الموصلات الحقيقية**: إعداد لكل قناة/متجر/نظام، فحص اتصال فعلي عبر الخادم المحلي، حفظ الحالة، وسجل نشاط.
- **هوية هادئة واحترافية**: لوحة ألوان أزرق مخضر موحدة للوضعين الداكن والفاتح تتبدل مع ثيم OpenClaw، مع خلفيات الثيم كطبقة خفيفة.
- **لغة وثيم OpenClaw**: قراءة `openclaw.i18n.locale` وسمة `lang` وإعدادات الثيم `openclaw.control.settings.v1` دون مفتاح لغة أو ثيم خاص بالإضافة.
- **شريط تنقل واحد**: أيقونة مركز التواصل تنفتح لإظهار أقسام المركز، وبدون أزرار إشعارات أو إعادة تحميل منفصلة.
- **تصدير العملاء**: تصدير ملف CSV فعلي من عرض العملاء.

### English

- **Unified inbox**: multi-channel conversations with search, filters, priorities and tags.
- **Conversation thread**: inbound/outbound messages, order cards, internal notes, quick replies and copilot drafts.
- **AI copilot**: suggestions, editable drafts, summaries, order extraction and conversation context.
- **Full customer profile**: opens as a full workspace page with create/edit customer, add/delete notes, addresses and orders, and order status updates.
- **Agent access (API)**: fixed keys from `config/agent-keys.json` for reading and editing customers, notes, addresses and orders through `/api/v1/*`.
- **Real connectors**: per-integration configuration, actual connectivity checks through the local server, persisted state and an activity log.
- **Calm professional identity**: one teal-blue palette for dark and light modes that switches with OpenClaw's theme, with theme artwork as a subtle backdrop.
- **OpenClaw language & theme**: inherits `openclaw.i18n.locale`, the document `lang` attribute and `openclaw.control.settings.v1` appearance settings without a separate add-on language or theme key.
- **Single navigation icon**: one customer-hub icon expands to reveal the hub sections; no separate notification or reload controls.
- **Customer export**: a real CSV download from the customers view.

---

## واجهة الوكلاء / Agent API

تُقرأ المفاتيح الثابتة من `config/agent-keys.json` وتظهر أيضاً في تبويب **الموصلات** ضمن بطاقة «وصول الوكلاء». المصادقة عبر `Authorization: Bearer <key>` أو `X-API-Key`.

Fixed keys live in `config/agent-keys.json` and are shown in the Connectors view under **Agent access**. Authenticate with `Authorization: Bearer <key>` or `X-API-Key`.

المفاتيح الافتراضية / Default keys:

| الدور | المفتاح |
|---|---|
| Operations Agent | `csa_live_7f3a9c2e1b6d4a8f` |
| Support Automation | `csa_live_2d8e5b1c9f4a6e70` |

المسارات / Endpoints:

| الطريقة | المسار | الوظيفة |
|---|---|---|
| GET | `/api/v1/workspace` | كل البيانات |
| GET | `/api/v1/customers` | قراءة العملاء (`?q=` للبحث) |
| GET | `/api/v1/customers/:id` | قراءة عميل |
| POST | `/api/v1/customers` | إنشاء عميل |
| PATCH | `/api/v1/customers/:id` | تعديل بيانات العميل |
| DELETE | `/api/v1/customers/:id` | حذف عميل |
| POST | `/api/v1/customers/:id/notes` | إضافة ملاحظة |
| DELETE | `/api/v1/customers/:id/notes/:noteId` | حذف ملاحظة |
| POST | `/api/v1/customers/:id/addresses` | إضافة عنوان |
| DELETE | `/api/v1/customers/:id/addresses/:addressId` | حذف عنوان |
| POST | `/api/v1/customers/:id/orders` | إضافة طلب |
| PATCH | `/api/v1/customers/:id/orders/:orderId` | تحديث حالة/بيانات الطلب |
| DELETE | `/api/v1/customers/:id/orders/:orderId` | حذف طلب |
| GET | `/api/v1/conversations` | قراءة المحادثات |
| POST | `/api/v1/conversations/:id/messages` | إضافة رسالة/ملاحظة |

مثال / Example:

```bash
curl -H "Authorization: Bearer csa_live_7f3a9c2e1b6d4a8f" http://127.0.0.1:5180/api/v1/customers
```

> للإنتاج: انقل المفاتيح إلى متغيرات بيئة أو خزنة أسرار وبدّلها دورياً. الملف الحالي تصميمي/تشغيلي محلي.

> Production note: move keys to environment variables or a secrets vault and rotate them. The current file is for local operation.

---

## الموصلات / Connectors

كل موصل يعرّف حقوله وطلب الفحص الخاص به في `src/data/connectors.js`. الفحص ينفَّذ فعلياً عبر:

- `POST /api/connectors/test` في `server.mjs` (يتجاوز CORS)، أو
- `fetch` مباشر من المتصفح عند الاستضافة الثابتة.

لا يصبح أي موصل "متصل" إلا بعد نجاح فحص حقيقي. تُحفظ الإعدادات في `localStorage` داخل المتصفح فقط؛ للحماية الإنتاجية يُفضّل ربط التخزين بخزنة أسرار لاحقاً.

Each connector declares its fields and test request in `src/data/connectors.js`. Tests run through `POST /api/connectors/test` in `server.mjs` (avoiding CORS), or direct browser `fetch` on static hosting. A connector becomes connected only after a real successful check. Settings persist in browser `localStorage` only; production deployments should move secrets to a vault.

---

## الهوية والأصول / Identity & Assets

- **Lucide** (ISC License): أيقونات SVG مضمنة محلياً في `src/components/icons.js`.
- **shadcn/ui design conventions** (MIT): أنماط الحوارات والحقول والبطاقات والحالات الهادئة.
- **Instrument Sans** (SIL OFL): خط منسوخ في `src/assets/fonts/` مع ملف الترخيص.
- **OpenClaw theme tokens & artwork** (MIT): ألوان الواجهة الافتراضية وصور خلفيات الثيمات منسوخة في `src/styles/tokens.css` و`src/assets/themes/` لتشغيل الإضافة وحدها.

لا تستورد الإضافة أي JavaScript أو CSS من `ui/` أو `src/` أو `packages/` أثناء التشغيل. الأصول المذكورة أعلاه منسوخة محلياً فقط، وتُقرأ إعدادات المضيف من `localStorage`/`document` عند توفرها.

The add-on imports no JavaScript or CSS from `ui/`, `src/` or `packages/` at runtime. The assets above are copied locally; host preferences are read from `localStorage`/`document` when available.

---

## الاختصارات / Shortcuts

| الاختصار | الإجراء |
|---|---|
| `Enter` | إرسال الرسالة / تطبيق التعليمات / فحص حقل الموصل |
| `Shift+Enter` | سطر جديد |
| `Ctrl/Cmd+B` | فتح/إغلاق قائمة المحادثات |
| `Ctrl/Cmd+J` | فتح/إغلاق لوحة الوكيل |
| `Ctrl/Cmd+K` | التركيز على البحث |
| `Escape` | إغلاق النوافذ |

---

## البنية / Structure

```text
customer-service/
├── server.mjs                  # Static server + data/agent API + connector proxy
├── config/agent-keys.json      # Fixed agent API keys
├── data/workspace.json         # Shared customers + conversations store
├── index.html                  # Entry point
├── docs/reference/             # Reference screenshots
└── src/
    ├── main.js                 # Bootstrap + event wiring
    ├── host.js                 # OpenClaw theme/language host sync
    ├── i18n/index.js           # Arabic + English dictionaries
    ├── state/store.js          # State, persistence, connector actions
    ├── data/
    │   ├── mock-data.js        # Sample conversations/customers/orders
    │   └── connectors.js       # Connector catalog + test requests
    ├── services/
    │   ├── api.js              # UI -> server data API client
    │   ├── connectors.js       # Validation + real connectivity tests
    │   ├── ai-agent.js         # Local reply suggestions and summaries
    │   └── unified-profile.js  # Unified customer profile aggregation
    ├── components/             # Rail, inbox, chat, copilot, profile, views, connectors
    ├── utils/dom.js            # Formatting/localization/icon helpers
    ├── assets/                 # Copied fonts and OpenClaw theme artwork
    └── styles/                 # Tokens, base, layout, components, responsive
```

---

## ملاحظات / Notes

- الفتح عبر `file://` لا يعمل مع ES Modules؛ استخدم `node server.mjs` أو أي خادم ملفات ثابتة.
- بيانات العملاء والمحادثات تُحفظ على الخادم في `data/workspace.json`؛ تفضيلات الواجهة وإعدادات الموصلات في `localStorage` تحت `openclaw-customer-service-v1`.
- الصور المرجعية في `docs/reference/` مأخوذة من تصميم المشروع وتُستخدم كمرجع تطويري.

- Opening through `file://` will not work with ES Modules; use `node server.mjs` or any static server.
- Customers and conversations persist on the server in `data/workspace.json`; UI preferences and connector settings stay in `localStorage` under `openclaw-customer-service-v1`.
- Reference screenshots in `docs/reference/` are design references for development.
