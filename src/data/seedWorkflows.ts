/**
 * @file src/data/seedWorkflows.ts
 * @description Pre-loaded realistic enterprise workflows so the studio opens
 * immediately ready to execute, inspect, and extend.
 */

import { DEFAULT_NODE_SETTINGS, type WorkflowDocument } from '../types/automation';

export const SEED_WORKFLOWS: WorkflowDocument[] = [
  {
    id: 'wf-enterprise-orders',
    name: 'معالجة وتصنيف الطلبات المؤسسية',
    description: 'يستقبل طلبات العملاء عبر Webhook، يثري البيانات عبر API، يحللها بوكيل OpenClaw ثم يوجهها شرطياً.',
    active: true,
    version: 3,
    tags: ['المبيعات', 'AI Agent', 'Slack'],
    defaultAgentId: 'agent-architect',
    createdAt: '2026-12-18T09:15:00Z',
    updatedAt: '2026-12-22T14:10:00Z',
    nodes: [
      {
        id: 'n-webhook-1',
        type: 'automationNode',
        position: { x: 60, y: 170 },
        data: {
          label: 'استقبال الطلب (Webhook)',
          nodeType: 'webhookTrigger',
          params: { path: '/hooks/enterprise-order', method: 'POST', authMode: 'hmac' },
          settings: { ...DEFAULT_NODE_SETTINGS },
        },
      },
      {
        id: 'n-http-1',
        type: 'automationNode',
        position: { x: 375, y: 170 },
        data: {
          label: 'إثراء بيانات العميل',
          nodeType: 'httpRequest',
          params: {
            method: 'POST',
            url: 'https://api.openclaw.dev/v1/crm/enrich',
            headers: '{\n  "Content-Type": "application/json"\n}',
            body: '{\n  "orderId": "{{ $json.orderId }}",\n  "email": "{{ $json.customer.email }}"\n}',
          },
          settings: { ...DEFAULT_NODE_SETTINGS, retryOnFail: true, maxRetries: 3 },
        },
      },
      {
        id: 'n-ai-1',
        type: 'automationNode',
        position: { x: 690, y: 170 },
        data: {
          label: 'تحليل الوكيل الذكي',
          nodeType: 'aiAgent',
          params: {
            agentId: 'agent-data',
            prompt: 'حلل الطلب {{ $json.orderId }} بقيمة {{ $json.amount }} ر.س وحدد المخاطر والأولوية.',
            temperature: 0.2,
          },
          settings: { ...DEFAULT_NODE_SETTINGS },
        },
      },
      {
        id: 'n-if-1',
        type: 'automationNode',
        position: { x: 1005, y: 170 },
        data: {
          label: 'هل القيمة ≥ 5,000؟',
          nodeType: 'ifCondition',
          params: {
            leftValue: '{{ $json.amount }}',
            operator: 'gte',
            rightValue: '5000',
          },
          settings: { ...DEFAULT_NODE_SETTINGS },
        },
      },
      {
        id: 'n-slack-1',
        type: 'automationNode',
        position: { x: 1335, y: 75 },
        data: {
          label: 'تنبيه قناة VIP في Slack',
          nodeType: 'ext:ext-slack',
          params: {
            channel: '#vip-orders',
            message: 'طلب مؤسسي {{ $json.orderId }} بقيمة {{ $json.amount }} — {{ $json.summary }}',
            priority: 'high',
          },
          settings: { ...DEFAULT_NODE_SETTINGS },
        },
      },
      {
        id: 'n-db-1',
        type: 'automationNode',
        position: { x: 1335, y: 265 },
        data: {
          label: 'تسجيل الطلب في PostgreSQL',
          nodeType: 'ext:ext-postgres-sync',
          params: {
            table: 'standard_orders',
            operation: 'upsert',
            payload: '{\n  "orderId": "{{ $json.orderId }}",\n  "amount": "{{ $json.amount }}"\n}',
          },
          settings: { ...DEFAULT_NODE_SETTINGS },
        },
      },
    ],
    edges: [
      { id: 'e-1', source: 'n-webhook-1', sourceHandle: 'out', target: 'n-http-1', targetHandle: 'in' },
      { id: 'e-2', source: 'n-http-1', sourceHandle: 'out', target: 'n-ai-1', targetHandle: 'in' },
      { id: 'e-3', source: 'n-ai-1', sourceHandle: 'out', target: 'n-if-1', targetHandle: 'in' },
      { id: 'e-4', source: 'n-if-1', sourceHandle: 'true', target: 'n-slack-1', targetHandle: 'in', label: 'True' },
      { id: 'e-5', source: 'n-if-1', sourceHandle: 'false', target: 'n-db-1', targetHandle: 'in', label: 'False' },
    ],
  },
  {
    id: 'wf-incident-triage',
    name: 'رصد الحوادث وفتح تذاكر GitHub',
    description: 'تشغيل دوري يستعلم عن السجلات عبر MCP، ثم يصنّف الخطورة ويرسل تقريراً للفريق.',
    active: false,
    version: 1,
    tags: ['DevOps', 'MCP'],
    defaultAgentId: 'agent-ops',
    createdAt: '2026-12-20T11:00:00Z',
    updatedAt: '2026-12-22T10:30:00Z',
    nodes: [
      {
        id: 'inc-cron',
        type: 'automationNode',
        position: { x: 80, y: 160 },
        data: {
          label: 'جدولة كل 6 ساعات',
          nodeType: 'scheduleTrigger',
          params: { cron: '0 */6 * * *', timezone: 'Asia/Riyadh' },
          settings: { ...DEFAULT_NODE_SETTINGS },
        },
      },
      {
        id: 'inc-sql',
        type: 'automationNode',
        position: { x: 400, y: 160 },
        data: {
          label: 'استعلام الأخطاء (MCP)',
          nodeType: 'mcp:mcp-postgres:query_readonly',
          params: {
            sql: "SELECT id, service, error_code FROM incidents WHERE status = 'open';",
            limit: 20,
          },
          settings: { ...DEFAULT_NODE_SETTINGS },
        },
      },
      {
        id: 'inc-gh',
        type: 'automationNode',
        position: { x: 720, y: 160 },
        data: {
          label: 'فتح تذكرة GitHub',
          nodeType: 'mcp:mcp-github:create_issue',
          params: {
            repo: 'openclaw/core',
            title: 'مراجعة حوادث الأتمتة المفتوحة',
            labels: 'incident,automation',
          },
          settings: { ...DEFAULT_NODE_SETTINGS },
        },
      },
      {
        id: 'inc-mail',
        type: 'automationNode',
        position: { x: 1040, y: 160 },
        data: {
          label: 'إرسال ملخص بريد',
          nodeType: 'ext:ext-email',
          params: {
            to: 'devops@openclaw.dev',
            subject: 'ملخص الحوادث الدوري',
            body: 'تم إنشاء التذكرة {{ $json.url }} بنجاح.',
          },
          settings: { ...DEFAULT_NODE_SETTINGS },
        },
      },
    ],
    edges: [
      { id: 'ie-1', source: 'inc-cron', sourceHandle: 'out', target: 'inc-sql', targetHandle: 'in' },
      { id: 'ie-2', source: 'inc-sql', sourceHandle: 'out', target: 'inc-gh', targetHandle: 'in' },
      { id: 'ie-3', source: 'inc-gh', sourceHandle: 'out', target: 'inc-mail', targetHandle: 'in' },
    ],
  },
];
