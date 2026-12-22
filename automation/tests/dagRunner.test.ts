import { describe, expect, it } from 'vitest';
import { resolveExpressionValue } from '../src/engine/expressionEngine';
import { runWorkflowDag } from '../src/engine/dagRunner';
import type { AutomationEdge, AutomationNode, NodeBehaviorSettings } from '../src/types/workflow';

const defaultSettings: NodeBehaviorSettings = {
  onError: 'stopWorkflow',
  retryOnFail: false,
  maxRetries: 1,
  waitBetweenTriesMs: 500,
  timeoutMs: 5000,
  alwaysOutputData: false,
  notes: '',
};

describe('n8n-Parity Multi-Item DAG Runner & Expression Engine', () => {
  it('evaluates $json, $vars, and $node expressions cleanly', () => {
    const out = resolveExpressionValue(
      'Hi {{ $json.name }} ({{ $vars.ENV }}) via {{ $node["Trigger"].json.channel }}',
      {
        currentJson: { name: 'Omar' },
        itemIndex: 0,
        variables: { ENV: 'prod' },
        nodeOutputs: { Trigger: [{ json: { channel: 'OpenClaw' } }] },
      }
    );
    expect(out).toBe('Hi Omar (prod) via OpenClaw');
  });

  it('routes multi-item arrays across IF True/False branches accurately', async () => {
    const nodes: AutomationNode[] = [
      {
        id: 't1',
        type: 'automationNode',
        position: { x: 0, y: 0 },
        data: {
          nodeType: 'trigger_manual',
          label: 'Trigger',
          subtitle: '',
          category: 'trigger',
          color: '#f59e0b',
          iconName: 'Play',
          params: { samplePayload: '[{"status":"ok"},{"status":"fail"},{"status":"ok"}]' },
          settings: defaultSettings,
        },
      },
      {
        id: 'if1',
        type: 'automationNode',
        position: { x: 250, y: 0 },
        data: {
          nodeType: 'logic_if',
          label: 'IF',
          subtitle: '',
          category: 'logic',
          color: '#818cf8',
          iconName: 'GitBranch',
          params: { leftValue: '{{ $json.status }}', operator: 'equals', rightValue: 'ok' },
          settings: defaultSettings,
        },
      },
      {
        id: 'agg1',
        type: 'automationNode',
        position: { x: 500, y: 0 },
        data: {
          nodeType: 'data_aggregate',
          label: 'Aggregate Passed',
          subtitle: '',
          category: 'action',
          color: '#38bdf8',
          iconName: 'Layers',
          params: { destinationField: 'passedItems' },
          settings: defaultSettings,
        },
      },
    ];

    const edges: AutomationEdge[] = [
      { id: 'e1', source: 't1', target: 'if1', sourceHandle: 'main' },
      { id: 'e2', source: 'if1', target: 'agg1', sourceHandle: 'true' },
    ];

    const results = await runWorkflowDag(
      nodes,
      edges,
      { onNodeStart: () => {}, onNodeFinish: () => {} },
      { variables: {} }
    );

    expect(results['t1']?.itemCount).toBe(3);
    expect(results['agg1']?.outputItems?.[0]?.json.count).toBe(2);
  });
});
