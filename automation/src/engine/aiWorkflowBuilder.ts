import type { AutomationEdge, AutomationNode, NodeDefinition } from '../types/workflow';

export interface AiBuildPlan {
  summary: string;
  steps: Array<{
    log: string;
    node: AutomationNode;
    connectFrom?: { sourceId: string; sourceHandle?: string };
  }>;
}

function makeNode(
  id: string,
  def: NodeDefinition,
  x: number,
  y: number,
  overrides?: { label?: string; subtitle?: string; params?: Record<string, unknown> }
): AutomationNode {
  const defaultParams: Record<string, unknown> = {};
  def.paramsSchema.forEach((f) => {
    if (f.defaultValue !== undefined) defaultParams[f.key] = f.defaultValue;
  });

  return {
    id,
    type: 'automationNode',
    position: { x, y },
    data: {
      nodeType: def.type,
      label: overrides?.label || def.label,
      subtitle: overrides?.subtitle || def.description,
      category: def.category,
      color: def.color,
      iconName: def.iconName,
      params: { ...defaultParams, ...(overrides?.params || {}) },
      settings: { onError: 'stopWorkflow', retryOnFail: false, maxRetries: 2, waitBetweenTriesMs: 1000, timeoutMs: 30000, alwaysOutputData: false, notes: '' },
      pinnedData: null,
    },
  };
}

export function generateAiBuildPlan(prompt: string, catalog: NodeDefinition[]): AiBuildPlan {
  const q = prompt.toLowerCase();
  const find = (type: string) => catalog.find((c) => c.type === type) || catalog[0];

  const isWebhook = q.includes('webhook') || q.includes('api') || q.includes('ويب');
  const isCron = q.includes('schedule') || q.includes('cron') || q.includes('يومي') || q.includes('جدول');
  const wantsCondition = q.includes('if') || q.includes('condition') || q.includes('شرط') || q.includes('تحقق') || q.includes('فرع');
  const wantsMcp = q.includes('mcp') || q.includes('file') || q.includes('ملف') || q.includes('github');
  const wantsHttp = q.includes('http') || q.includes('slack') || q.includes('telegram') || q.includes('اشعار') || q.includes('إشعار');

  const triggerDef = isWebhook
    ? find('trigger_webhook')
    : isCron
    ? find('trigger_schedule')
    : find('trigger_manual');

  const tId = `ai_${Date.now()}_1`;
  const aId = `ai_${Date.now()}_2`;

  const steps: AiBuildPlan['steps'] = [
    {
      log: `1. Setting up entry trigger: ${triggerDef.label}`,
      node: makeNode(tId, triggerDef, 60, 180),
    },
    {
      log: `2. Adding AI processing stage (${find('ai_agent').label})`,
      node: makeNode(aId, find('ai_agent'), 360, 180, {
        label: 'OpenClaw AI Processor',
        subtitle: 'Analyze incoming payload',
        params: {
          systemPrompt: 'Process the incoming request and return structured JSON with a status field.',
          userPrompt: '{{ $json }}',
        },
      }),
      connectFrom: { sourceId: tId, sourceHandle: 'main' },
    },
  ];

  let lastId = aId;

  if (wantsMcp) {
    const mcpDef = catalog.find((c) => c.source === 'mcp') || find('action_code');
    const mId = `ai_${Date.now()}_mcp`;
    steps.push({
      log: `3. Attaching MCP Tool node: ${mcpDef.label}`,
      node: makeNode(mId, mcpDef, 660, 180),
      connectFrom: { sourceId: lastId, sourceHandle: 'main' },
    });
    lastId = mId;
  }

  if (wantsCondition) {
    const ifDef = find('logic_if');
    const ifId = `ai_${Date.now()}_if`;
    const trueNodeDef = wantsHttp ? find('action_http') : find('action_set');
    const falseNodeDef = find('action_code');
    const trueId = `ai_${Date.now()}_t`;
    const falseId = `ai_${Date.now()}_f`;

    const baseX = wantsMcp ? 960 : 660;
    steps.push({
      log: `Adding conditional router: ${ifDef.label}`,
      node: makeNode(ifId, ifDef, baseX, 180, {
        label: 'Validate Result',
        subtitle: 'Route True / False paths',
      }),
      connectFrom: { sourceId: lastId, sourceHandle: 'main' },
    });

    steps.push({
      log: `Creating True branch → ${trueNodeDef.label}`,
      node: makeNode(trueId, trueNodeDef, baseX + 310, 70, {
        label: wantsHttp ? 'Dispatch Notification' : 'Format Approved Output',
      }),
      connectFrom: { sourceId: ifId, sourceHandle: 'true' },
    });

    steps.push({
      log: `Creating False fallback branch → ${falseNodeDef.label}`,
      node: makeNode(falseId, falseNodeDef, baseX + 310, 300, {
        label: 'Handle Fallback',
        subtitle: 'Log or transform exception',
      }),
      connectFrom: { sourceId: ifId, sourceHandle: 'false' },
    });
  } else {
    const outDef = wantsHttp
      ? find('action_http')
      : catalog.find((c) => c.type === 'oc_ext_openclaw_session_reply') || find('action_set');
    const outId = `ai_${Date.now()}_out`;
    steps.push({
      log: `Finalizing pipeline output: ${outDef.label}`,
      node: makeNode(outId, outDef, wantsMcp ? 960 : 660, 180),
      connectFrom: { sourceId: lastId, sourceHandle: 'main' },
    });
  }

  return {
    summary: `Built a ${steps.length}-node workflow based on your instructions. You can inspect any node or click "Execute" to test the data flow.`,
    steps,
  };
}

export function createEdgeBetween(
  source: string,
  target: string,
  sourceHandle = 'main'
): AutomationEdge {
  return {
    id: `e_${source}_${target}_${Date.now()}`,
    source,
    target,
    sourceHandle,
    type: 'dataFlow',
    data: {},
  };
}
