/**
 * @file engine/core/validator.ts
 * @description Workflow graph & URL security validator for the Axoz Automation Engine.
 *
 * Validates:
 *   - Duplicate node / edge IDs
 *   - Dangling edges referencing non-existent nodes
 *   - Directed cycles via `planDagExecution`
 *   - Unknown node types not registered in the unified NodeRegistry
 *   - Required parameter presence
 *   - Safe outbound URLs (blocks private/loopback/metadata IP ranges against SSRF)
 */

import { planDagExecution } from './planner.ts';
import type {
  EngineNodeDefinition,
  EngineWorkflow,
  SecurityPolicy,
  ValidationIssue,
  ValidationResult,
} from './types.ts';

function isPrivateIpv4(hostname: string): boolean {
  const match = hostname.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!match) return false;
  const octets = match.slice(1).map(Number);
  if (octets.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;

  const [a, b] = octets;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

export function validateOutboundUrl(
  rawUrl: string,
  policy: SecurityPolicy = {}
): { ok: true; url: URL } | { ok: false; reason: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, reason: 'Invalid URL format.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, reason: `Disallowed URL protocol "${parsed.protocol}". Only http/https are permitted.` };
  }

  const host = parsed.hostname.toLowerCase();

  if (Array.isArray(policy.allowedHosts) && policy.allowedHosts.length > 0) {
    const allowed = policy.allowedHosts.map((h) => h.toLowerCase());
    const matches = allowed.some((h) => host === h || host.endsWith(`.${h}`));
    if (!matches) {
      return { ok: false, reason: `Host "${host}" is not in the configured allowlist.` };
    }
  }

  if (!policy.allowPrivateHosts) {
    const normalizedHost = host.replace(/^\[|\]$/g, '');
    let mappedIpv4 = normalizedHost;
    if (normalizedHost.startsWith('::ffff:')) {
      const rest = normalizedHost.slice('::ffff:'.length);
      const hexPair = rest.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
      if (hexPair) {
        const hi = parseInt(hexPair[1], 16);
        const lo = parseInt(hexPair[2], 16);
        mappedIpv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      } else {
        mappedIpv4 = rest;
      }
    }
    if (
      normalizedHost === 'localhost' ||
      normalizedHost === '::1' ||
      normalizedHost === '::' ||
      normalizedHost.startsWith('fc') ||
      normalizedHost.startsWith('fd') ||
      normalizedHost.startsWith('fe80:') ||
      normalizedHost.endsWith('.local') ||
      normalizedHost.endsWith('.internal') ||
      isPrivateIpv4(mappedIpv4)
    ) {
      return {
        ok: false,
        reason: `Outbound requests to loopback, private, or metadata host "${host}" are blocked by security policy.`,
      };
    }
  }

  return { ok: true, url: parsed };
}

export function validateWorkflow(
  workflow: EngineWorkflow,
  getDefinition: (nodeType: string) => EngineNodeDefinition | undefined,
  policy: SecurityPolicy = {}
): ValidationResult {
  const issues: ValidationIssue[] = [];

  if (!workflow || typeof workflow !== 'object') {
    return {
      ok: false,
      issues: [{ code: 'INVALID_WORKFLOW', severity: 'error', message: 'Workflow document must be an object.' }],
    };
  }

  const nodeIds = new Set<string>();
  const execNodes = workflow.nodes.filter((n) => n.type !== 'stickyNote');

  if (execNodes.length === 0) {
    issues.push({
      code: 'EMPTY_WORKFLOW',
      severity: 'error',
      message: 'Workflow must contain at least one executable node.',
    });
  }

  for (const node of workflow.nodes) {
    if (!node.id || !node.id.trim()) {
      issues.push({
        code: 'MISSING_NODE_ID',
        severity: 'error',
        message: 'Every node must have a non-empty id.',
      });
      continue;
    }

    if (nodeIds.has(node.id)) {
      issues.push({
        code: 'DUPLICATE_NODE_ID',
        severity: 'error',
        message: `Duplicate node id "${node.id}".`,
        nodeId: node.id,
      });
    }
    nodeIds.add(node.id);

    if (node.type === 'stickyNote') continue;

    const def = getDefinition(node.data.nodeType);
    if (!def) {
      issues.push({
        code: 'UNKNOWN_NODE_TYPE',
        severity: 'error',
        message: `Node type "${node.data.nodeType}" is not registered in the Axoz NodeRegistry.`,
        nodeId: node.id,
      });
      continue;
    }

    for (const param of def.parameters) {
      if (!param.required) continue;
      const val = node.data.params?.[param.key] ?? def.defaultParams?.[param.key];
      const isEmpty =
        val === undefined ||
        val === null ||
        (typeof val === 'string' && val.trim().length === 0);
      if (isEmpty) {
        issues.push({
          code: 'MISSING_REQUIRED_PARAM',
          severity: 'error',
          message: `Required parameter "${param.key}" is missing on node "${node.data.label}".`,
          nodeId: node.id,
          field: param.key,
        });
      }
    }

    // Warn when outbound HTTP nodes contain an unsafe static URL
    if (node.data.nodeType === 'httpRequest') {
      const url = node.data.params?.url;
      if (typeof url === 'string' && url.trim() && !url.includes('{{')) {
        const urlCheck = validateOutboundUrl(url.trim(), policy);
        if (!urlCheck.ok) {
          issues.push({
            code: 'UNSAFE_HTTP_URL',
            severity: 'error',
            message: urlCheck.reason,
            nodeId: node.id,
            field: 'url',
          });
        }
      }
    }
  }

  const edgeIds = new Set<string>();
  for (const edge of workflow.edges) {
    if (edgeIds.has(edge.id)) {
      issues.push({
        code: 'DUPLICATE_EDGE_ID',
        severity: 'error',
        message: `Duplicate edge id "${edge.id}".`,
        edgeId: edge.id,
      });
    }
    edgeIds.add(edge.id);

    if (!nodeIds.has(edge.source)) {
      issues.push({
        code: 'DANGLING_EDGE_SOURCE',
        severity: 'error',
        message: `Edge "${edge.id}" references missing source node "${edge.source}".`,
        edgeId: edge.id,
      });
    }
    if (!nodeIds.has(edge.target)) {
      issues.push({
        code: 'DANGLING_EDGE_TARGET',
        severity: 'error',
        message: `Edge "${edge.id}" references missing target node "${edge.target}".`,
        edgeId: edge.id,
      });
    }
  }

  const plan = planDagExecution(workflow.nodes, workflow.edges);
  if (plan.hasCycle) {
    issues.push({
      code: 'DAG_CYCLE_DETECTED',
      severity: 'error',
      message: `Cycle detected involving nodes: ${plan.cycleNodeIds.join(', ')}.`,
    });
  }

  return {
    ok: !issues.some((i) => i.severity === 'error'),
    issues,
  };
}
