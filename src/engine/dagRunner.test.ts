import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateCondition,
  evaluateTemplate,
  extractSchemaPaths,
} from './expressionEngine';
import {
  buildTopologicalOrder,
  simulateNodeExecution,
  validateWorkflowDocumentJson,
} from './dagRunner';
import { DEFAULT_NODE_SETTINGS, type WorkflowNodeDTO } from '../types/automation';

test('evaluateTemplate resolves nested $json and $node expressions', () => {
  const ctx = {
    currentJson: { amount: 7500, customer: { name: 'المدار' } },
    nodeOutputsByLabel: {
      Webhook: { orderId: 'ORD-55' },
    },
  };
  assert.equal(
    evaluateTemplate('Order {{ $node["Webhook"].json.orderId }} for {{ $json.customer.name }}', ctx),
    'Order ORD-55 for المدار'
  );
});

test('evaluateCondition handles numeric and string comparisons', () => {
  const ctx = {
    currentJson: { amount: 14500, priority: 'high' },
    nodeOutputsByLabel: {},
  };
  assert.equal(evaluateCondition('{{ $json.amount }}', 'gte', '5000', ctx), true);
  assert.equal(evaluateCondition('{{ $json.amount }}', 'lt', '5000', ctx), false);
  assert.equal(evaluateCondition('{{ $json.priority }}', 'eq', 'high', ctx), true);
  assert.equal(evaluateCondition('Enterprise Order', 'contains', 'order', ctx), true);
});

test('extractSchemaPaths flattens nested objects and arrays', () => {
  const fields = extractSchemaPaths({
    id: '1',
    meta: { region: 'SA' },
    tags: ['vip'],
  });
  const paths = fields.map((f) => f.path);
  assert.ok(paths.includes('$json.id'));
  assert.ok(paths.includes('$json.meta.region'));
  assert.ok(paths.includes('$json.tags'));
});

test('buildTopologicalOrder sorts connected nodes and ignores sticky notes', () => {
  const mk = (id: string, type: 'automationNode' | 'stickyNote' = 'automationNode'): WorkflowNodeDTO => ({
    id,
    type,
    position: { x: 0, y: 0 },
    data: { label: id, nodeType: type === 'stickyNote' ? 'stickyNote' : 'httpRequest', params: {}, settings: { ...DEFAULT_NODE_SETTINGS } },
  });
  const res = buildTopologicalOrder(
    [mk('c'), mk('a'), mk('b'), mk('note', 'stickyNote')],
    [
      { id: 'e1', source: 'a', target: 'b' },
      { id: 'e2', source: 'b', target: 'c' },
    ]
  );
  assert.equal(res.hasCycle, false);
  assert.deepEqual(res.order, ['a', 'b', 'c']);
});

test('buildTopologicalOrder detects cycles cleanly', () => {
  const mk = (id: string): WorkflowNodeDTO => ({
    id,
    type: 'automationNode',
    position: { x: 0, y: 0 },
    data: { label: id, nodeType: 'httpRequest', params: {}, settings: { ...DEFAULT_NODE_SETTINGS } },
  });
  const res = buildTopologicalOrder(
    [mk('a'), mk('b')],
    [
      { id: 'e1', source: 'a', target: 'b' },
      { id: 'e2', source: 'b', target: 'a' },
    ]
  );
  assert.equal(res.hasCycle, true);
});

test('simulateNodeExecution routes IF node to true branch when matched', () => {
  const ifNode: WorkflowNodeDTO = {
    id: 'if1',
    type: 'automationNode',
    position: { x: 0, y: 0 },
    data: {
      label: 'Check Amount',
      nodeType: 'ifCondition',
      params: { leftValue: '{{ $json.amount }}', operator: 'gte', rightValue: '5000' },
      settings: { ...DEFAULT_NODE_SETTINGS },
    },
  };
  const sim = simulateNodeExecution(ifNode, undefined, { amount: 9000 }, {});
  assert.equal(sim.activeBranchHandle, 'true');
  assert.equal(sim.status, 'success');
});

test('validateWorkflowDocumentJson rejects invalid payloads', () => {
  assert.equal(validateWorkflowDocumentJson('{bad').ok, false);
  assert.equal(validateWorkflowDocumentJson('{"nodes":[]}').ok, false);
  assert.equal(validateWorkflowDocumentJson('{"nodes":[],"edges":[]}').ok, true);
});
