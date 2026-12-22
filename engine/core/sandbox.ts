/**
 * @file engine/core/sandbox.ts
 * @description Safe transform executor for `codeTransform` nodes.
 *
 * Security principle:
 *   The default internal executor NEVER uses `eval`, `new Function`, or shell access.
 *   In Phase-2 production deployments on Node.js 22+, pass a QuickJS / IsolatedVM
 *   driver via `ExternalSandboxExecutor` to safely run arbitrary user JS inside
 *   strict memory and CPU limits.
 */

import { evaluateTemplate, safeGetByPath } from './expressions.ts';
import type { ExpressionContext } from './types.ts';

export interface SandboxExecutionRequest {
  code: string;
  item: Record<string, unknown>;
  context: ExpressionContext;
  timeoutMs: number;
  signal: AbortSignal;
}

export type ExternalSandboxExecutor = (
  request: SandboxExecutionRequest
) => Promise<Record<string, unknown>>;

export interface DeclarativeTransformRule {
  target: string;
  value?: string;
  from?: string;
  op?: 'copy' | 'upper' | 'lower' | 'number' | 'boolean' | 'template' | 'delete';
}

const FORBIDDEN_TARGET_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Applies a pure, zero-eval declarative transform specification safely.
 */
export function applyDeclarativeTransform(
  item: Record<string, unknown>,
  rules: DeclarativeTransformRule[],
  context: ExpressionContext
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...item };

  for (const rule of rules) {
    if (!rule.target || FORBIDDEN_TARGET_KEYS.has(rule.target)) continue;
    const op = rule.op ?? (rule.from ? 'copy' : 'template');

    if (op === 'delete') {
      delete result[rule.target];
      continue;
    }

    const rawValue = rule.from
      ? safeGetByPath(item, rule.from)
      : evaluateTemplate(rule.value ?? '', context);

    switch (op) {
      case 'upper':
        result[rule.target] = String(rawValue ?? '').toUpperCase();
        break;
      case 'lower':
        result[rule.target] = String(rawValue ?? '').toLowerCase();
        break;
      case 'number': {
        const n = Number(rawValue);
        result[rule.target] = Number.isFinite(n) ? n : 0;
        break;
      }
      case 'boolean':
        result[rule.target] =
          rawValue === true ||
          String(rawValue).trim().toLowerCase() === 'true' ||
          String(rawValue).trim() === '1';
        break;
      case 'copy':
      case 'template':
      default:
        result[rule.target] = rawValue;
        break;
    }
  }

  return result;
}

/**
 * Default zero-eval transform executor used when no QuickJS/VM driver is wired.
 * Supports optional declarative `rules` JSON or standard safe enrichment fields.
 */
export async function executeSafeTransform(
  request: SandboxExecutionRequest,
  externalExecutor?: ExternalSandboxExecutor,
  declarativeRules?: DeclarativeTransformRule[]
): Promise<Record<string, unknown>> {
  if (externalExecutor) {
    return externalExecutor(request);
  }

  if (Array.isArray(declarativeRules) && declarativeRules.length > 0) {
    return applyDeclarativeTransform(request.item, declarativeRules, request.context);
  }

  // Safe deterministic default transform matching the frontend studio contract
  const amount = Number(request.item.amount ?? 0);
  return {
    ...request.item,
    transformed: true,
    tier: amount >= 5000 ? 'VIP' : 'Standard',
    processedAt: new Date().toISOString(),
  };
}
