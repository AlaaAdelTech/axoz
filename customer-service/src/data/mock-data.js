/**
 * Sample CRM data used by the standalone customer-service workspace.
 *
 * توثيق عربي:
 * - بيانات العملاء والمحادثات والطلبات تجريبية لعرض الواجهة دون اتصال بأي خدمة.
 * - نصوص الواجهة لا تُقرأ من هنا؛ الترجمة تأتي من `src/i18n/index.js`.
 *
 * English documentation:
 * - Customers, conversations and orders are sample data for the standalone UI.
 * - UI labels are not stored here; they come from `src/i18n/index.js`.
 */
export const CHANNELS = [
  { id: "whatsapp", label: "واتساب", icon: "whatsapp", color: "#25d366", connected: true },
  { id: "instagram", label: "إنستغرام", icon: "instagram", color: "#d946ef", connected: true },
  { id: "salla", label: "سلة", icon: "cart", color: "#f59e0b", connected: true },
  { id: "store", label: "المتجر", icon: "store", color: "#4c8dff", connected: true },
  { id: "email", label: "البريد", icon: "mail", color: "#22d3ee", connected: true },
];

export const AGENTS = [
  { id: "me", name: "أنت", role: "وكيل الدعم", color: "#1f9d7a" },
  { id: "ai", name: "الوكيل الذكي", role: "مساعد الذكاء الاصطناعي", color: "#7c5cff" },
  { id: "team", name: "فريق الدعم", role: "مشرف", color: "#4c8dff" },
];

export const POLICIES = [
  {
    id: "shipping",
    title: "سياسة الشحن",
    summary:
      "الشحن داخل القاهرة يستغرق من يومين إلى 3 أيام عمل. المحافظات من 3 إلى 5 أيام عمل. يتم إرسال رقم التتبع فور خروج الطلب من المستودع.",
  },
  {
    id: "returns",
    title: "سياسة الاستبدال والاسترجاع",
    summary:
      "يمكن الاستبدال خلال 14 يوماً من الاستلام بشرط بقاء المنتج بحالته الأصلية مع الفاتورة. تُتحمل تكلفة الاسترجاع في حالات العيب المصنعي فقط.",
  },
  {
    id: "orders",
    title: "سياسة الطلبات",
    summary:
      "يمكن تعديل أو إلغاء الطلب قبل خروجه من المستودع. بعد الشحن يتم التعامل مع الطلب عبر حالة الشحنة ورقم التتبع.",
  },
];

const EXTRA_NAMES = [
  "منى عبدالله",
  "طارق السيد",
  "هبة مصطفى",
  "عمر خالد",
  "نورهان علي",
  "محمود حسن",
  "ياسمين فؤاد",
  "خالد إبراهيم",
  "دينا سمير",
  "أمير ناصر",
  "سلمى رشاد",
  "زياد عاطف",
  "إيمان صبري",
  "وليد جمال",
  "رنا إسماعيل",
  "حسام الدين",
  "ليلى محسن",
  "عادل شعبان",
];

const DETAILED_CUSTOMERS = [
  {
    id: "c-sara",
    name: "سارة محمود",
    phone: "+20 100 123 4567",
    email: "sara.mahmoud@example.com",
    city: "القاهرة",
    country: "مصر",
    language: "العربية",
    timezone: "Africa/Cairo",
    joinedAt: "2025-11-02",
    tier: "ذهبي",
    color: "#1f9d7a",
    channels: [
      { type: "whatsapp", handle: "+20 100 123 4567", primary: true },
      { type: "instagram", handle: "@sara.mahmoud", primary: false },
    ],
    tags: ["VIP", "عميلة متكررة", "مهتمة بالشحن"],
    addresses: [
      {
        id: "addr-1",
        label: "المنزل",
        line: "15 شارع 9، المعادي، القاهرة",
        city: "القاهرة",
        default: true,
      },
      {
        id: "addr-2",
        label: "العمل",
        line: "برج النيل، كورنيش النيل، القاهرة",
        city: "القاهرة",
        default: false,
      },
    ],
    consents: { marketing: true, whatsapp: true, email: false },
    notes: [
      {
        id: "n-sara-1",
        author: "أنت",
        at: "أمس 21:20",
        text: "تفضل التواصل عبر واتساب، وتطلب معرفة موعد الشحن قبل الدفع.",
      },
      {
        id: "n-sara-2",
        author: "فريق الدعم",
        at: "قبل 3 أيام",
        text: "عميلة متكررة — إعطاء أولوية في تجهيز الطلبات.",
      },
    ],
    orders: [
      {
        id: "4812",
        date: "2026-12-20",
        status: "processing",
        total: 890,
        currency: "EGP",
        items: [{ name: "جاكيت جينز", variant: "مقاس M", qty: 1, price: 890 }],
        channel: "salla",
        tracking: null,
        eta: "2–3 أيام عمل",
      },
      {
        id: "4577",
        date: "2026-11-28",
        status: "delivered",
        total: 1250,
        currency: "EGP",
        items: [
          { name: "حقيبة جلدية", variant: "أسود", qty: 1, price: 850 },
          { name: "وشاح قطني", variant: "بيج", qty: 1, price: 400 },
        ],
        channel: "salla",
        tracking: "EG-TRK-90231",
        eta: "تم التسليم",
      },
      {
        id: "4390",
        date: "2026-10-14",
        status: "delivered",
        total: 650,
        currency: "EGP",
        items: [{ name: "سويت شيرت أوفرسايز", variant: "مقاس L", qty: 1, price: 650 }],
        channel: "instagram",
        tracking: "EG-TRK-77120",
        eta: "تم التسليم",
      },
    ],
    timeline: [
      { at: "اليوم 10:46", type: "message", title: "رسالة واردة", detail: "استفسار عن مدة الشحن للقاهرة" },
      { at: "اليوم 10:42", type: "order", title: "طلب جديد #4812", detail: "جاكيت جينز — 890 ج.م" },
      { at: "أمس 21:16", type: "message", title: "رد وكيل", detail: "تأكيد السعر وتوجيه للواتساب" },
      { at: "أمس 21:14", type: "message", title: "رسالة واردة", detail: "سؤال عن سعر الجاكيت من الستوري" },
      { at: "2026-11-28", type: "order", title: "طلب #4577", detail: "تم التسليم بنجاح" },
    ],
  },
  {
    id: "c-ahmed",
    name: "أحمد الشريف",
    phone: "+20 111 555 0198",
    email: "ahmed.sherif@example.com",
    city: "الإسكندرية",
    country: "مصر",
    language: "العربية",
    timezone: "Africa/Cairo",
    joinedAt: "2026-02-11",
    tier: "فضي",
    color: "#4c8dff",
    channels: [{ type: "whatsapp", handle: "+20 111 555 0198", primary: true }],
    tags: ["فاتورة", "عميل جديد"],
    addresses: [{ id: "addr-a1", label: "المنزل", line: "22 شارع فؤاد، الإسكندرية", city: "الإسكندرية", default: true }],
    consents: { marketing: false, whatsapp: true, email: false },
    notes: [{ id: "n-ahmed-1", author: "أنت", at: "اليوم 09:15", text: "تم إرسال الفاتورة وطلب تأكيد الاستلام." }],
    orders: [
      {
        id: "4795",
        date: "2026-12-18",
        status: "delivered",
        total: 1100,
        currency: "EGP",
        items: [{ name: "طقم قميص وبنطلون", variant: "مقاس L", qty: 1, price: 1100 }],
        channel: "whatsapp",
        tracking: "EG-TRK-90888",
        eta: "تم التسليم",
      },
    ],
    timeline: [
      { at: "اليوم 09:12", type: "message", title: "رسالة واردة", detail: "تم استلام الطلب، شكراً لكم" },
      { at: "2026-12-18", type: "order", title: "طلب #4795", detail: "تم التسليم" },
    ],
  },
  {
    id: "c-hassan",
    name: "حسن إبراهيم",
    phone: "+20 122 330 7741",
    email: "hassan.ibrahim@example.com",
    city: "الرياض",
    country: "السعودية",
    language: "العربية",
    timezone: "Asia/Riyadh",
    joinedAt: "2026-06-19",
    tier: "عادي",
    color: "#f59e0b",
    channels: [
      { type: "whatsapp", handle: "+966 55 330 7741", primary: true },
      { type: "email", handle: "hassan.ibrahim@example.com", primary: false },
    ],
    tags: ["شحن دولي"],
    addresses: [{ id: "addr-h1", label: "المنزل", line: "حي العليا، الرياض", city: "الرياض", default: true }],
    consents: { marketing: true, whatsapp: true, email: true },
    notes: [],
    orders: [
      {
        id: "4760",
        date: "2026-12-12",
        status: "shipped",
        total: 1450,
        currency: "EGP",
        items: [{ name: "جاكيت شتوي", variant: "مقاس XL", qty: 1, price: 1450 }],
        channel: "whatsapp",
        tracking: "INT-TRK-55109",
        eta: "4–7 أيام عمل",
      },
    ],
    timeline: [
      { at: "أمس 17:20", type: "message", title: "رسالة واردة", detail: "استفسار عن الشحن الدولي" },
      { at: "2026-12-12", type: "order", title: "طلب #4760", detail: "قيد الشحن الدولي" },
    ],
  },
  {
    id: "c-youssef",
    name: "يوسف علي",
    phone: "+20 109 882 4410",
    email: "youssef.ali@example.com",
    city: "الجيزة",
    country: "مصر",
    language: "العربية",
    timezone: "Africa/Cairo",
    joinedAt: "2026-01-08",
    tier: "فضي",
    color: "#a855f7",
    channels: [
      { type: "salla", handle: "youssef_ali", primary: true },
      { type: "whatsapp", handle: "+20 109 882 4410", primary: false },
    ],
    tags: ["متابعة طلب"],
    addresses: [{ id: "addr-y1", label: "المنزل", line: "10 شارع الهرم، الجيزة", city: "الجيزة", default: true }],
    consents: { marketing: false, whatsapp: true, email: false },
    notes: [{ id: "n-youssef-1", author: "فريق الدعم", at: "قبل يوم", text: "الطلب 4821 في مرحلة التجهيز." }],
    orders: [
      {
        id: "4821",
        date: "2026-12-19",
        status: "processing",
        total: 980,
        currency: "EGP",
        items: [{ name: "حذاء رياضي", variant: "مقاس 43", qty: 1, price: 980 }],
        channel: "salla",
        tracking: null,
        eta: "1–2 يوم عمل",
      },
    ],
    timeline: [
      { at: "اليوم 08:40", type: "message", title: "رسالة واردة", detail: "ممكن أعرف حالة طلب رقم 4821؟" },
      { at: "2026-12-19", type: "order", title: "طلب #4821", detail: "قيد التجهيز" },
    ],
  },
  {
    id: "c-samir",
    name: "سمير فتحي",
    phone: "+20 101 447 9203",
    email: "samir.fathy@example.com",
    city: "المنصورة",
    country: "مصر",
    language: "العربية",
    timezone: "Africa/Cairo",
    joinedAt: "2026-08-23",
    tier: "عادي",
    color: "#d946ef",
    channels: [{ type: "instagram", handle: "@samir.fathy", primary: true }],
    tags: ["تفاعل ستوري"],
    addresses: [{ id: "addr-s1", label: "المنزل", line: "8 شارع الجمهورية، المنصورة", city: "المنصورة", default: true }],
    consents: { marketing: true, whatsapp: false, email: false },
    notes: [],
    orders: [],
    timeline: [
      { at: "أمس 22:05", type: "message", title: "تفاعل إنستغرام", detail: "رد على ستوري: عايزة أعرف السعر" },
    ],
  },
  {
    id: "c-karim",
    name: "كريم عادل",
    phone: "+20 115 220 8876",
    email: "karim.adel@example.com",
    city: "طنطا",
    country: "مصر",
    language: "العربية",
    timezone: "Africa/Cairo",
    joinedAt: "2026-09-30",
    tier: "عادي",
    color: "#22d3ee",
    channels: [
      { type: "salla", handle: "karim_adel", primary: true },
      { type: "whatsapp", handle: "+20 115 220 8876", primary: false },
    ],
    tags: ["طلب جديد"],
    addresses: [{ id: "addr-k1", label: "المنزل", line: "شارع البحر، طنطا", city: "طنطا", default: true }],
    consents: { marketing: false, whatsapp: true, email: false },
    notes: [],
    orders: [
      {
        id: "4830",
        date: "2026-12-20",
        status: "processing",
        total: 730,
        currency: "EGP",
        items: [{ name: "قميص كتان", variant: "مقاس M", qty: 1, price: 730 }],
        channel: "salla",
        tracking: null,
        eta: "2–4 أيام عمل",
      },
    ],
    timeline: [
      { at: "اليوم 11:02", type: "order", title: "طلب جديد من سلة #4830", detail: "قميص كتان — 730 ج.م" },
    ],
  },
];

const extraCustomers = EXTRA_NAMES.map((name, index) => ({
  id: `c-extra-${index + 1}`,
  name,
  phone: `+20 10${index % 9} ${String(200 + index * 7).padStart(3, "0")} ${String(1000 + index * 37).slice(-4)}`,
  email: `customer${index + 1}@example.com`,
  city: ["القاهرة", "الإسكندرية", "الجيزة", "المنصورة", "أسيوط"][index % 5],
  country: "مصر",
  language: "العربية",
  timezone: "Africa/Cairo",
  joinedAt: `2026-${String((index % 11) + 1).padStart(2, "0")}-${String((index % 25) + 1).padStart(2, "0")}`,
  tier: index % 4 === 0 ? "فضي" : "عادي",
  color: ["#4c8dff", "#1f9d7a", "#f59e0b", "#a855f7", "#d946ef", "#22d3ee"][index % 6],
  channels: [
    {
      type: ["whatsapp", "instagram", "salla", "store", "email"][index % 5],
      handle: `@${name.split(" ")[0]}_${index + 1}`,
      primary: true,
    },
  ],
  tags: [],
  addresses: [],
  consents: { marketing: false, whatsapp: true, email: false },
  notes: [],
  orders: [],
  timeline: [],
}));

export const CUSTOMERS = [...DETAILED_CUSTOMERS, ...extraCustomers];

const saraMessages = [
  { id: "m-s1", type: "date", label: "أمس · إنستغرام" },
  {
    id: "m-s2",
    type: "customer",
    text: "شفت الجاكيت الجينز في الستوري، بكام؟",
    time: "21:14",
  },
  {
    id: "m-s3",
    type: "agent",
    text: "أهلاً سارة، سعره 890 ج.م. ممكن نكمل معاك على واتساب أسهل؟",
    time: "21:16",
    status: "read",
  },
  {
    id: "m-s4",
    type: "customer",
    text: "تمام، وكم مدة الشحن للقاهرة؟",
    time: "21:18",
  },
  { id: "m-s5", type: "date", label: "اليوم · واتساب" },
  {
    id: "m-s6",
    type: "customer",
    text: "السلام عليكم، هل الجاكيت متوفر بمقاس M؟",
    time: "10:42",
  },
  {
    id: "m-s7",
    type: "order",
    orderId: "4812",
    title: "طلب جديد من سلة",
    item: "جاكيت جينز · مقاس M",
    price: 890,
    status: "processing",
    time: "10:43",
  },
  {
    id: "m-s8",
    type: "note",
    text: "العميلة تفضل التواصل عبر واتساب وتطلب تأكيد موعد الشحن.",
    author: "أنت",
    time: "10:44",
  },
  {
    id: "m-s9",
    type: "customer",
    text: "تمام، وكم مدة الشحن للقاهرة؟",
    time: "10:46",
  },
];

const shortMessages = (customerText, agentReply, time) => [
  { id: `m-${Math.random().toString(36).slice(2, 8)}`, type: "customer", text: customerText, time },
  ...(agentReply ? [{ id: `m-${Math.random().toString(36).slice(2, 8)}`, type: "agent", text: agentReply, time }] : []),
];

const BASE_CONVERSATIONS = [
  {
    id: "conv-sara",
    customerId: "c-sara",
    channel: "whatsapp",
    unread: 2,
    assignedToMe: true,
    priority: "high",
    status: "open",
    lastActivity: "10:46",
    dateGroup: "اليوم",
    preview: "تمام، وكم مدة الشحن للقاهرة؟",
    tags: ["VIP", "طلب 4812"],
    aiMode: "suggest",
    messages: saraMessages,
    aiSuggestion: {
      title: "اقترح رداً على سؤال الشحن",
      rationale:
        "بناءً على سياسة الشحن وعنوان العميلة في القاهرة، هذه مسودة مقترحة:",
      draft:
        "أهلاً سارة، الشحن للقاهرة يستغرق من يومين إلى 3 أيام عمل، وسنرسل لك رقم التتبع فور خروج الطلب من المخزن. هل تودين إتمام الطلب الآن؟",
      sources: [
        { id: "shipping", label: "سياسة الشحن", kind: "policy" },
        { id: "4812", label: "طلب 4812", kind: "order" },
      ],
      extractedOrder: {
        id: "4812",
        item: "جاكيت جينز — مقاس M",
        total: 890,
        city: "القاهرة",
        eta: "2–3 أيام عمل",
      },
    },
  },
  {
    id: "conv-ahmed",
    customerId: "c-ahmed",
    channel: "whatsapp",
    unread: 0,
    assignedToMe: true,
    priority: "normal",
    status: "open",
    lastActivity: "09:12",
    dateGroup: "اليوم",
    preview: "تم استلام الطلب، شكراً لكم",
    tags: ["فاتورة"],
    aiMode: "suggest",
    messages: shortMessages("تم استلام الطلب، شكراً لكم", "العفو أحمد، نورتنا دائماً.", "09:12"),
  },
  {
    id: "conv-hassan",
    customerId: "c-hassan",
    channel: "whatsapp",
    unread: 2,
    assignedToMe: true,
    priority: "normal",
    status: "open",
    lastActivity: "أمس 17:20",
    dateGroup: "أمس",
    preview: "استفسار عن الشحن الدولي",
    tags: ["شحن دولي"],
    aiMode: "approve",
    messages: shortMessages("استفسار عن الشحن الدولي", null, "17:20"),
  },
  {
    id: "conv-youssef",
    customerId: "c-youssef",
    channel: "salla",
    unread: 1,
    assignedToMe: true,
    priority: "normal",
    status: "open",
    lastActivity: "08:40",
    dateGroup: "اليوم",
    preview: "ممكن أعرف حالة طلب رقم 4821؟",
    tags: ["متابعة طلب"],
    aiMode: "suggest",
    messages: shortMessages("ممكن أعرف حالة طلب رقم 4821؟", null, "08:40"),
  },
  {
    id: "conv-samir",
    customerId: "c-samir",
    channel: "instagram",
    unread: 3,
    assignedToMe: false,
    priority: "normal",
    status: "open",
    lastActivity: "أمس 22:05",
    dateGroup: "أمس",
    preview: "رد على ستوري: عايزة أعرف السعر",
    tags: ["تفاعل ستوري"],
    aiMode: "suggest",
    messages: shortMessages("رد على ستوري: عايزة أعرف السعر", null, "22:05"),
  },
  {
    id: "conv-karim",
    customerId: "c-karim",
    channel: "salla",
    unread: 0,
    assignedToMe: true,
    priority: "high",
    status: "open",
    lastActivity: "11:02",
    dateGroup: "اليوم",
    preview: "طلب جديد من سلة #4830",
    tags: ["طلب جديد"],
    aiMode: "suggest",
    messages: [
      {
        id: "m-k1",
        type: "order",
        orderId: "4830",
        title: "طلب جديد من سلة",
        item: "قميص كتان · مقاس M",
        price: 730,
        status: "processing",
        time: "11:02",
      },
    ],
  },
];

const EXTRA_SNIPPETS = [
  "متى يوصل الطلب؟",
  "عايزة أستبدل المقاس",
  "هل متوفر بلون تاني؟",
  "تم تحويل المبلغ، برجاء التأكيد",
  "ممكن فاتورة الطلب؟",
  "الشحنة وصلت ناقصة قطعة",
  "عندكم فرع في الإسكندرية؟",
  "كم تكلفة الشحن للمحافظات؟",
  "عايز ألغي الطلب قبل الشحن",
  "هل يوجد خصم على الكمية؟",
];
const EXTRA_DATES = ["اليوم", "أمس", "هذا الأسبوع"];
const EXTRA_CHANNELS = ["whatsapp", "instagram", "salla", "store", "email"];

const extraConversations = EXTRA_NAMES.map((_, index) => {
  const customer = extraCustomers[index];
  const time = `${String(8 + (index % 10)).padStart(2, "0")}:${String((index * 7) % 60).padStart(2, "0")}`;
  const snippet = EXTRA_SNIPPETS[index % EXTRA_SNIPPETS.length];
  return {
    id: `conv-extra-${index + 1}`,
    customerId: customer.id,
    channel: EXTRA_CHANNELS[index % EXTRA_CHANNELS.length],
    unread: 0,
    assignedToMe: false,
    priority: index % 6 === 0 ? "high" : "normal",
    status: "open",
    lastActivity: time,
    dateGroup: EXTRA_DATES[index % EXTRA_DATES.length],
    preview: snippet,
    tags: [],
    aiMode: "suggest",
    messages: shortMessages(snippet, null, time),
  };
});

export const CONVERSATIONS = [...BASE_CONVERSATIONS, ...extraConversations];

export const QUICK_REPLIES = [
  {
    id: "qr-shipping",
    title: "الشحن للقاهرة",
    text: "الشحن للقاهرة يستغرق من يومين إلى 3 أيام عمل، وسنرسل لك رقم التتبع فور خروج الطلب.",
    uses: 18,
  },
  {
    id: "qr-greeting",
    title: "ترحيب واستفسار عام",
    text: "أهلاً بك، كيف يمكننا مساعدتك اليوم؟",
    uses: 15,
  },
  {
    id: "qr-story-price",
    title: "رد على ستوري: عايزة أعرف السعر",
    text: "أهلاً بك! المنتج متوفر بسعر 890 ج.م، ومقاسات S وM متاحة حالياً. هل ترغبين بإتمام الطلب؟",
    uses: 12,
  },
  {
    id: "qr-sizes",
    title: "المقاسات المتاحة وتفاصيلها",
    text: "المقاسات المتاحة: S، M، L، XL. أخبرنا بالمقاس المطلوب وسنتأكد من توفره فوراً.",
    uses: 11,
  },
  {
    id: "qr-payment",
    title: "رابط الدفع الإلكتروني السريع",
    text: "يمكنك إتمام الطلب عبر رابط الدفع الإلكتروني الآمن، وسيصلك تأكيد الطلب مباشرة بعد الدفع.",
    uses: 9,
  },
  {
    id: "qr-address",
    title: "طلب العنوان وتفاصيل الشحن",
    text: "يرجى تزويدنا بالعنوان الكامل ورقم الهاتف لتأكيد بيانات الشحن قبل خروج الطلب.",
    uses: 8,
  },
  {
    id: "qr-return",
    title: "سياسة الاستبدال والاسترجاع",
    text: "يمكن الاستبدال خلال 14 يوماً من الاستلام بشرط بقاء المنتج بحالته الأصلية مع الفاتورة.",
    uses: 6,
  },
  {
    id: "qr-order-status",
    title: "حالة الطلب ورقم التتبع",
    text: "طلبك قيد التجهيز حالياً، وسنرسل لك رقم التتبع فور تسليمه لشركة الشحن.",
    uses: 5,
  },
];

export const AGENT_MODES = [
  {
    id: "suggest",
    title: "اقتراحات فقط",
    description: "أقترح ردوداً ولا أرسل شيئاً دون موافقتك.",
    icon: "sparkles",
  },
  {
    id: "approve",
    title: "رد بعد موافقتي",
    description: "أجهّز المسودة وأنتظر ضغطك على إدراج أو إرسال.",
    icon: "check",
  },
  {
    id: "auto",
    title: "الرد نيابة عني",
    description: "أرسل الردود التلقائية البسيطة ضمن ساعات العمل.",
    icon: "send",
  },
  {
    id: "summarize",
    title: "تلخيص المحادثة",
    description: "ألخّص النقاط والطلبات المفتوحة في بطاقة موجزة.",
    icon: "note",
  },
];
