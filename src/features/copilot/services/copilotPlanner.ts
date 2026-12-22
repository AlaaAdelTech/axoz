/**
 * @file src/features/copilot/services/copilotPlanner.ts
 * @description Phase-1 frontend planner that translates user prompts into
 * structured step-by-step workflow graph mutations with calibrated thinking traces.
 *
 * Phase-2 Integration Note (OpenClaw Host):
 * Replace `defaultCopilotAdapter.planTurn` with an SSE/WebSocket call to the
 * underlying OpenClaw agent runtime (`req.agent.runtimeKey`), forwarding `req.thinkingLevel`.
 */

import type {
  CopilotBackendAdapter,
  CopilotPlannedNodeSpec,
  CopilotTurnPlan,
  CopilotTurnRequest,
  ThinkingLevel,
} from '../types/copilot';

function findAvailableType(catalogTypes: Set<string>, candidates: string[]): string | null {
  for (const c of candidates) {
    if (catalogTypes.has(c)) return c;
  }
  return null;
}

function buildReasoningTrace(
  level: ThinkingLevel,
  agentName: string,
  workflowName: string,
  nodeCount: number,
  plannedLabels: string[]
): string | undefined {
  if (level === 'off') return undefined;
  if (level === 'low') {
    return `• مراجعة سريعة لتدفق "${workflowName}" (${nodeCount} عقد).\n• اختيار الإجراء الأنسب عبر ${agentName}.`;
  }
  if (level === 'medium') {
    const planLine = plannedLabels.length
      ? `• الخطة المقترحة: ${plannedLabels.join(' ← ')}.`
      : '• الإجابة الاستشارية أنسب من تعديل اللوحة حالياً.';
    return `• تحليل بنية "${workflowName}" (${nodeCount} عقد حالية).\n• فحص توافق العقد والأدوات المتصلة.\n${planLine}`;
  }
  const detailLine = plannedLabels.length
    ? `• ترتيب الخطوات وفق الاعتمادية: ${plannedLabels.join(' ← ')}.\n• التحقق من عدم وجود حلقات مغلقة وضبط معاملات الربط التلقائي.`
    : '• تقييم نقاط الموثوقية (Retry / Timeout) وإمكانية تقليل زمن الاستجابة.';
  return `• تحليل معمّق للطلب بواسطة "${agentName}" (مستوى تفكير: مرتفع).\n• مسح مخطط "${workflowName}" (${nodeCount} عقد قائمة) والتحقق من المسارات الحرجة.\n${detailLine}\n• مطابقة المخرجات مع معايير بنية Axoz.`;
}

export const defaultCopilotAdapter: CopilotBackendAdapter = {
  async planTurn(req: CopilotTurnRequest): Promise<CopilotTurnPlan> {
    const prompt = req.prompt.toLowerCase();
    const types = new Set(req.catalog.map((c) => c.type));
    const nodesToAdd: CopilotPlannedNodeSpec[] = [];
    const activeNodesCount = req.workflow.nodes.filter((n) => n.type !== 'stickyNote').length;

    // Slight realistic latency scaling by reasoning effort
    const thinkDelay =
      req.thinkingLevel === 'high' ? 420 : req.thinkingLevel === 'medium' ? 240 : req.thinkingLevel === 'low' ? 120 : 40;
    await new Promise((r) => setTimeout(r, thinkDelay));

    // Explicit advisory/explain question
    if (
      (prompt.includes('اشرح') ||
        prompt.includes('explain') ||
        prompt.includes('كيف') ||
        prompt.includes('review') ||
        prompt.includes('راجع') ||
        prompt.includes('حلل')) &&
      !prompt.includes('أضف') &&
      !prompt.includes('ابني') &&
      !prompt.includes('build')
    ) {
      const nodeNames = req.workflow.nodes
        .filter((n) => n.type !== 'stickyNote')
        .map((n) => n.data.label)
        .join(' ← ');
      return {
        replyText: `بصفتي "${req.agent.name}" (${req.agent.role}): يحتوي التدفق الحالي "${req.workflow.name}" على ${activeNodesCount} عقد و${req.workflow.edges.length} روابط (${nodeNames}). يُوصى بتفعيل خيار Retry للعقد الخارجية مثل HTTP وSlack لضمان الموثوقية داخل محرك Axoz.`,
        summaryTitle: 'تحليل التدفق الحالي',
        mode: 'advise',
        reasoningTrace: buildReasoningTrace(
          req.thinkingLevel,
          req.agent.name,
          req.workflow.name,
          activeNodesCount,
          []
        ),
        nodesToAdd: [],
      };
    }

    const wantsSchedule = prompt.includes('جدول') || prompt.includes('يوم') || prompt.includes('cron') || prompt.includes('schedule');
    const wantsWebhook = prompt.includes('webhook') || prompt.includes('استقبل') || prompt.includes('طلب');
    const wantsSql = prompt.includes('sql') || prompt.includes('postgres') || prompt.includes('بيانات') || prompt.includes('قاعدة');
    const wantsSlack = prompt.includes('slack') || prompt.includes('سلاك') || prompt.includes('تنبيه') || prompt.includes('إشعار');
    const wantsEmail = prompt.includes('بريد') || prompt.includes('email') || prompt.includes('تقرير');
    const wantsGithub = prompt.includes('github') || prompt.includes('تذكرة') || prompt.includes('issue');
    const wantsAi = prompt.includes('ذكاء') || prompt.includes('ai') || prompt.includes('حلل') || prompt.includes('لخص') || prompt.includes('وكيل');
    const wantsCondition = prompt.includes('شرط') || prompt.includes('إذا') || prompt.includes('if') || prompt.includes('صنّف') || prompt.includes('فلتر');

    if (wantsSchedule && types.has('scheduleTrigger')) {
      nodesToAdd.push({
        nodeType: 'scheduleTrigger',
        label: 'جدولة دورية (Cron)',
        connectToPrev: false,
      });
    } else if (wantsWebhook && types.has('webhookTrigger')) {
      nodesToAdd.push({
        nodeType: 'webhookTrigger',
        label: 'مستقبل Webhook جديد',
        connectToPrev: false,
      });
    }

    if (wantsSql) {
      const sqlType = findAvailableType(types, ['mcp:mcp-postgres:query_readonly', 'ext:ext-postgres-sync', 'codeTransform']);
      if (sqlType) {
        nodesToAdd.push({
          nodeType: sqlType,
          label: 'استعلام قاعدة البيانات',
          connectToPrev: true,
        });
      }
    }

    if (wantsAi || nodesToAdd.length === 0) {
      const aiType = findAvailableType(types, ['aiAgent', 'codeTransform']);
      if (aiType) {
        nodesToAdd.push({
          nodeType: aiType,
          label: `تحليل (${req.agent.name})`,
          connectToPrev: true,
          params: {
            agentId: req.agent.id,
            prompt: `نفّذ المهمة المطلوبة: ${req.prompt}`,
            temperature: req.thinkingLevel === 'high' ? 0.15 : 0.25,
          },
        });
      }
    }

    if (wantsCondition && types.has('ifCondition')) {
      nodesToAdd.push({
        nodeType: 'ifCondition',
        label: 'فحص شرط التوجيه',
        connectToPrev: true,
      });
    }

    if (wantsGithub) {
      const ghType = findAvailableType(types, ['mcp:mcp-github:create_issue', 'httpRequest']);
      if (ghType) {
        nodesToAdd.push({
          nodeType: ghType,
          label: 'فتح تذكرة GitHub',
          connectToPrev: true,
          sourceHandle: wantsCondition ? 'true' : undefined,
        });
      }
    }

    if (wantsSlack) {
      const slackType = findAvailableType(types, ['ext:ext-slack', 'httpRequest']);
      if (slackType) {
        nodesToAdd.push({
          nodeType: slackType,
          label: 'إرسال تنبيه Slack',
          connectToPrev: true,
          sourceHandle: wantsCondition ? 'true' : undefined,
        });
      }
    }

    if (wantsEmail) {
      const mailType = findAvailableType(types, ['ext:ext-email', 'httpRequest']);
      if (mailType) {
        nodesToAdd.push({
          nodeType: mailType,
          label: 'إرسال تقرير عبر البريد',
          connectToPrev: true,
        });
      }
    }

    return {
      replyText: `تم إعداد وتنفيذ الخطة بواسطة "${req.agent.name}" (${req.agent.model}). أضفت ${nodesToAdd.length} عقدة مترابطة على اللوحة مباشرة ويمكنك تعديل معاملاتها أو اختبارها الآن.`,
      summaryTitle: `بناء ${nodesToAdd.length} خطوات`,
      mode: req.workflow.nodes.length > 0 ? 'extend_flow' : 'build_flow',
      reasoningTrace: buildReasoningTrace(
        req.thinkingLevel,
        req.agent.name,
        req.workflow.name,
        activeNodesCount,
        nodesToAdd.map((n) => n.label)
      ),
      nodesToAdd,
    };
  },
};
