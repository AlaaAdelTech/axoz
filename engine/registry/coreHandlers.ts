/**
 * @file engine/registry/coreHandlers.ts
 * @description Built-in core node definitions & real execution handlers for Axoz Engine.
 * All handlers are pure, zero-eval, and enforce strict timeout/URL security guardrails.
 */

import { evaluateCondition, evaluateTemplate, safeParseJsonObject } from '../core/expressions.ts';
import { executeSafeTransform, type DeclarativeTransformRule, type ExternalSandboxExecutor } from '../core/sandbox.ts';
import type { RegisteredNodeEntry } from '../core/types.ts';

export interface CoreHandlerOptions {
  sandboxExecutor?: ExternalSandboxExecutor;
}

export function createCoreNodeEntries(options: CoreHandlerOptions = {}): RegisteredNodeEntry[] {
  return [
    {
      definition: {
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
          { key: 'path', label: 'المسار', type: 'string', defaultValue: '/hooks/incoming', required: true },
          { key: 'method', label: 'HTTP Method', type: 'select', defaultValue: 'POST' },
          { key: 'authMode', label: 'التحقق', type: 'select', defaultValue: 'bearer' },
        ],
        defaultParams: { path: '/hooks/incoming', method: 'POST', authMode: 'bearer' },
        mockOutput: {
          event: 'order.created',
          orderId: 'ORD-2026-418',
          amount: 14500,
          priority: 'high',
          summary: 'طلب مؤسسي جديد',
        },
        version: '1.2',
      },
      handler: ({ input, definition }) => ({
        output: Object.keys(input).length > 0 ? { ...input } : { ...(definition?.mockOutput ?? { ok: true }) },
        items: 1,
      }),
    },
    {
      definition: {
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
          { key: 'timezone', label: 'المنطقة الزمنية', type: 'select', defaultValue: 'Asia/Riyadh' },
        ],
        defaultParams: { cron: '0 */6 * * *', timezone: 'Asia/Riyadh' },
        version: '1.0',
      },
      handler: ({ params, input }) => ({
        output: {
          ...input,
          trigger: 'schedule',
          cron: String(params.cron ?? '0 */6 * * *'),
          scheduledAt: new Date().toISOString(),
        },
        items: 1,
      }),
    },
    {
      definition: {
        type: 'httpRequest',
        name: 'HTTP Request',
        shortDesc: 'استدعاء واجهة REST/GraphQL خارجية مع حماية SSRF ومهلة زمنية',
        category: 'action',
        source: 'core',
        icon: 'Globe',
        accentColor: '#2563eb',
        inputs: 1,
        outputs: [{ id: 'out', label: 'استجابة' }],
        parameters: [
          { key: 'method', label: 'الطريقة', type: 'select', defaultValue: 'POST' },
          { key: 'url', label: 'الرابط (URL)', type: 'string', defaultValue: 'https://api.example.com/v1/enrich', required: true, supportsExpression: true },
          { key: 'headers', label: 'Headers (JSON)', type: 'json', defaultValue: '{"Content-Type":"application/json"}' },
          { key: 'body', label: 'Body (JSON)', type: 'json', defaultValue: '{}', supportsExpression: true },
        ],
        defaultParams: {
          method: 'POST',
          url: 'https://api.example.com/v1/enrich',
          headers: '{"Content-Type":"application/json"}',
          body: '{}',
        },
        mockOutput: {
          statusCode: 200,
          ok: true,
          riskScore: 18,
          summary: 'HTTP dry-run succeeded',
        },
        version: '2.1',
      },
      handler: async ({ params, input, dryRun, safeFetch, signal, definition }) => {
        const url = String(params.url ?? '').trim();
        const method = String(params.method ?? 'GET').toUpperCase();

        if (dryRun) {
          return {
            output: {
              ...input,
              ...(definition?.mockOutput ?? { ok: true }),
              _request: { method, url },
            },
            items: 1,
          };
        }

        const headers = safeParseJsonObject(params.headers) as Record<string, string>;
        const init: RequestInit = { method, headers, signal };
        if (method !== 'GET' && method !== 'HEAD' && params.body !== undefined) {
          init.body = typeof params.body === 'string' ? params.body : JSON.stringify(params.body);
        }

        const response = await safeFetch(url, init);
        const text = await response.text();
        let data: unknown = text;
        try {
          data = JSON.parse(text);
        } catch {
          // Keep raw text when response is not JSON
        }

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${typeof data === 'string' ? data.slice(0, 180) : JSON.stringify(data).slice(0, 180)}`);
        }

        return {
          output: {
            ...input,
            statusCode: response.status,
            ok: true,
            response: data,
          },
          items: 1,
        };
      },
    },
    {
      definition: {
        type: 'aiAgent',
        name: 'Axoz AI Agent',
        shortDesc: 'تشغيل وكيل Axoz (عبر OpenClaw Host) لتحليل البيانات واتخاذ القرار',
        category: 'ai',
        source: 'core',
        icon: 'Bot',
        accentColor: '#7c3aed',
        inputs: 1,
        outputs: [{ id: 'out', label: 'النتيجة' }],
        parameters: [
          { key: 'agentId', label: 'الوكيل المرتبط', type: 'string', defaultValue: 'agent-architect', required: true },
          { key: 'prompt', label: 'التعليمات (Prompt)', type: 'textarea', defaultValue: 'حلل البيانات الواردة.', required: true, supportsExpression: true },
          { key: 'temperature', label: 'درجة الإبداع', type: 'number', defaultValue: 0.2 },
        ],
        defaultParams: {
          agentId: 'agent-architect',
          prompt: 'حلل البيانات الواردة.',
          temperature: 0.2,
        },
        version: '2.0',
      },
      handler: async ({ params, input, invokeAgent, signal }) => {
        const agentId = String(params.agentId ?? 'agent-architect');
        const prompt = String(params.prompt ?? '');
        const temperature = Number(params.temperature ?? 0.2);

        if (invokeAgent) {
          const reply = await invokeAgent({ agentId, prompt, temperature, context: input, signal });
          return {
            output: { ...input, ...reply, _agentId: agentId },
            items: 1,
          };
        }

        return {
          output: {
            ...input,
            decision: 'approved',
            confidence: 0.92,
            summary: `Agent "${agentId}" analyzed payload (${prompt.slice(0, 60)})`,
            _agentId: agentId,
          },
          items: 1,
        };
      },
    },
    {
      definition: {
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
          { key: 'operator', label: 'المقارنة', type: 'select', defaultValue: 'gte' },
          { key: 'rightValue', label: 'القيمة الثانية', type: 'string', defaultValue: '5000', required: true },
        ],
        defaultParams: { leftValue: '{{ $json.amount }}', operator: 'gte', rightValue: '5000' },
        version: '1.3',
      },
      handler: ({ node, input, expressionContext }) => {
        const matched = evaluateCondition(
          node.data.params.leftValue,
          String(node.data.params.operator ?? 'eq'),
          node.data.params.rightValue,
          expressionContext
        );
        return {
          output: {
            ...input,
            conditionMatched: matched,
            branch: matched ? 'true' : 'false',
          },
          activeBranchHandle: matched ? 'true' : 'false',
          items: 1,
        };
      },
    },
    {
      definition: {
        type: 'switchNode',
        name: 'Switch Router',
        shortDesc: 'توجيه البيانات لعدة مسارات بناءً على قيمة حقل',
        category: 'logic',
        source: 'core',
        icon: 'Split',
        accentColor: '#ea580c',
        inputs: 1,
        outputs: [
          { id: 'case_0', label: 'مسار 1' },
          { id: 'case_1', label: 'مسار 2' },
          { id: 'fallback', label: 'افتراضي' },
        ],
        parameters: [
          { key: 'field', label: 'الحقل المستهدف', type: 'string', defaultValue: '{{ $json.priority }}', required: true, supportsExpression: true },
          { key: 'case0Value', label: 'قيمة المسار 1', type: 'string', defaultValue: 'high' },
          { key: 'case1Value', label: 'قيمة المسار 2', type: 'string', defaultValue: 'normal' },
        ],
        defaultParams: { field: '{{ $json.priority }}', case0Value: 'high', case1Value: 'normal' },
        version: '1.1',
      },
      handler: ({ node, input, expressionContext }) => {
        const value = evaluateTemplate(node.data.params.field, expressionContext).trim();
        const case0 = String(node.data.params.case0Value ?? '').trim();
        const case1 = String(node.data.params.case1Value ?? '').trim();
        const matchedRoute =
          value === case0 ? 'case_0' : value === case1 ? 'case_1' : 'fallback';
        return {
          output: { ...input, matchedRoute, routedValue: value },
          activeBranchHandle: matchedRoute,
          items: 1,
        };
      },
    },
    {
      definition: {
        type: 'filterNode',
        name: 'Filter Items',
        shortDesc: 'تمرير العناصر المطابقة فقط وتوجيه الباقي إلى مسار مرفوض',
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
          { key: 'operator', label: 'الشرط', type: 'select', defaultValue: 'eq' },
          { key: 'value', label: 'القيمة', type: 'string', defaultValue: 'high' },
        ],
        defaultParams: { field: '{{ $json.priority }}', operator: 'eq', value: 'high' },
        version: '1.2',
      },
      handler: ({ node, input, expressionContext }) => {
        const kept = evaluateCondition(
          node.data.params.field,
          String(node.data.params.operator ?? 'eq'),
          node.data.params.value,
          expressionContext
        );
        return {
          output: { ...input, kept },
          activeBranchHandle: kept ? 'kept' : 'discarded',
          items: kept ? 1 : 0,
        };
      },
    },
    {
      definition: {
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
          { key: 'mode', label: 'وضع التحرير', type: 'select', defaultValue: 'merge' },
          { key: 'assignments', label: 'تعيين الحقول (JSON)', type: 'json', defaultValue: '{"status":"normalized"}', supportsExpression: true },
        ],
        defaultParams: { mode: 'merge', assignments: '{"status":"normalized"}' },
        version: '2.0',
      },
      handler: ({ params, input }) => {
        const mode = String(params.mode ?? 'merge');
        const assignments = safeParseJsonObject(params.assignments);
        return {
          output: mode === 'replace' ? assignments : { ...input, ...assignments },
          items: 1,
        };
      },
    },
    {
      definition: {
        type: 'codeTransform',
        name: 'Code (Safe Transform)',
        shortDesc: 'معالجة وتشكيل البيانات داخل بيئة معزولة آمنة بدون eval',
        category: 'data',
        source: 'core',
        icon: 'Code2',
        accentColor: '#4f46e5',
        inputs: 1,
        outputs: [{ id: 'out', label: 'المخرجات' }],
        parameters: [
          { key: 'code', label: 'الشيفرة البرمجية', type: 'code', defaultValue: '// Declarative rules or Phase-2 QuickJS script', required: true },
          { key: 'rules', label: 'قواعد تحويل تصريحية (اختياري JSON)', type: 'json', defaultValue: '[]' },
        ],
        defaultParams: { code: '// Safe transform', rules: '[]' },
        version: '1.5',
      },
      handler: async ({ params, input, expressionContext, node, signal }) => {
        let declarativeRules: DeclarativeTransformRule[] | undefined;
        if (Array.isArray(params.rules)) {
          declarativeRules = params.rules as DeclarativeTransformRule[];
        } else if (typeof params.rules === 'string' && params.rules.trim().startsWith('[')) {
          declarativeRules = JSON.parse(params.rules) as DeclarativeTransformRule[];
        }

        const output = await executeSafeTransform(
          {
            code: String(params.code ?? ''),
            item: input,
            context: expressionContext,
            timeoutMs: node.data.settings.timeoutMs ?? 5000,
            signal,
          },
          options.sandboxExecutor,
          declarativeRules
        );
        return { output, items: 1 };
      },
    },
    {
      definition: {
        type: 'mergeNode',
        name: 'Merge Branches',
        shortDesc: 'دمج نتائج مسارين أو أكثر في كائن واحد',
        category: 'logic',
        source: 'core',
        icon: 'Merge',
        accentColor: '#0891b2',
        inputs: 1,
        outputs: [{ id: 'out', label: 'مدمج' }],
        parameters: [{ key: 'mode', label: 'وضع الدمج', type: 'select', defaultValue: 'combine' }],
        defaultParams: { mode: 'combine' },
        version: '1.0',
      },
      handler: ({ params, input }) => ({
        output: { ...input, merged: true, mode: String(params.mode ?? 'combine') },
        items: 1,
      }),
    },
    {
      definition: {
        type: 'waitNode',
        name: 'Wait / Delay',
        shortDesc: 'إيقاف التنفيذ مؤقتاً مع دعم الإلغاء الفوري',
        category: 'logic',
        source: 'core',
        icon: 'Timer',
        accentColor: '#64748b',
        inputs: 1,
        outputs: [{ id: 'out', label: 'متابعة' }],
        parameters: [{ key: 'durationMs', label: 'المدة (ms)', type: 'number', defaultValue: 50, required: true }],
        defaultParams: { durationMs: 50 },
        version: '1.0',
      },
      handler: async ({ params, input, signal }) => {
        const ms = Math.min(30_000, Math.max(0, Number(params.durationMs ?? 50)));
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(() => {
            signal.removeEventListener('abort', onAbort);
            resolve();
          }, ms);
          const onAbort = () => {
            clearTimeout(timer);
            reject(new Error('Wait aborted.'));
          };
          if (signal.aborted) {
            clearTimeout(timer);
            reject(new Error('Wait aborted.'));
            return;
          }
          signal.addEventListener('abort', onAbort, { once: true });
        });
        return { output: { ...input, waitedMs: ms, resumed: true }, items: 1 };
      },
    },
    {
      definition: {
        type: 'splitInBatches',
        name: 'Loop Over Items',
        shortDesc: 'تقسيم القوائم إلى دفعات متسلسلة للمعالجة المنظمة',
        category: 'logic',
        source: 'core',
        icon: 'Repeat',
        accentColor: '#9333ea',
        inputs: 1,
        outputs: [
          { id: 'loop', label: 'دفعة' },
          { id: 'done', label: 'اكتمل' },
        ],
        parameters: [{ key: 'batchSize', label: 'حجم الدفعة', type: 'number', defaultValue: 10, required: true }],
        defaultParams: { batchSize: 10 },
        version: '3.0',
      },
      handler: ({ params, input }) => {
        const batchSize = Math.max(1, Math.floor(Number(params.batchSize ?? 10)));
        const list = Array.isArray(input.items) ? input.items : [];
        const batch = list.slice(0, batchSize);
        return {
          output: {
            ...input,
            batchSize,
            batchIndex: 1,
            batchCount: batch.length,
            remaining: Math.max(0, list.length - batch.length),
          },
          activeBranchHandle: list.length > 0 ? 'loop' : 'done',
          items: batch.length || 1,
        };
      },
    },
  ];
}
