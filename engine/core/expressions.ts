/**
 * @file engine/core/expressions.ts
 * @description Safe, zero-eval expression & condition evaluator for Axoz workflows.
 *
 * Supports n8n-compatible syntax:
 *   - `{{ $json.field.nested }}`
 *   - `{{ $node["Node Label"].json.field }}`
 *   - `{{ $env.VAR_NAME }}` (read-only allowlisted env lookup if provided)
 *
 * Security:
 *   - Zero `eval` / `new Function` usage.
 *   - Explicitly blocks `__proto__`, `constructor`, and `prototype` segments.
 */

import type { ExpressionContext } from './types.ts';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function safeGetByPath(obj: unknown, path: string): unknown {
  if (!path || obj == null) return undefined;
  const segments = path
    .split('.')
    .map((s) => s.trim())
    .filter(Boolean);

  let cursor: unknown = obj;
  for (const segment of segments) {
    if (FORBIDDEN_KEYS.has(segment)) return undefined;
    if (cursor === null || typeof cursor !== 'object') return undefined;
    if (!Object.prototype.hasOwnProperty.call(cursor, segment)) return undefined;
    cursor = (cursor as Record<string, unknown>)[segment];
  }
  return cursor;
}

export function resolveExpression(expr: string, context: ExpressionContext): unknown {
  const cleaned = expr.trim();
  if (!cleaned) return '';

  // Match $node["Label"].json.path or $node['Label'].json.path
  const nodeMatch = cleaned.match(/^\$node\[\s*["']([^"']+)["']\s*\]\.json\.?(.*)$/);
  if (nodeMatch) {
    const label = nodeMatch[1];
    const restPath = nodeMatch[2];
    const nodeJson =
      context.nodeOutputsByLabel[label] ?? context.nodeOutputsById[label];
    if (!restPath) return nodeJson;
    return safeGetByPath(nodeJson, restPath);
  }

  // Match $json or $json.path
  if (cleaned === '$json') return context.currentJson;
  if (cleaned.startsWith('$json.')) {
    return safeGetByPath(context.currentJson, cleaned.slice(6));
  }

  // Match $env.KEY (only when explicitly supplied by the host)
  if (cleaned.startsWith('$env.') && context.env) {
    const key = cleaned.slice(5).trim();
    if (!FORBIDDEN_KEYS.has(key) && Object.prototype.hasOwnProperty.call(context.env, key)) {
      return context.env[key];
    }
    return undefined;
  }

  return cleaned;
}

export function evaluateTemplate(raw: unknown, context: ExpressionContext): string {
  if (raw === null || raw === undefined) return '';
  if (typeof raw !== 'string') return String(raw);

  return raw.replace(/\{\{([^}]+)\}\}/g, (_full, inner: string) => {
    const value = resolveExpression(inner, context);
    if (value === undefined || value === null) return '';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  });
}

export function hasExpressionSyntax(value: unknown): boolean {
  return typeof value === 'string' && /\{\{[^}]+\}\}/.test(value);
}

/**
 * Recursively resolves template strings inside params objects/arrays without
 * mutating the original node definition.
 */
export function resolveParams(
  params: Record<string, unknown>,
  context: ExpressionContext
): Record<string, unknown> {
  const resolveValue = (value: unknown): unknown => {
    if (typeof value === 'string') {
      return hasExpressionSyntax(value) ? evaluateTemplate(value, context) : value;
    }
    if (Array.isArray(value)) {
      return value.map(resolveValue);
    }
    if (value !== null && typeof value === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        if (FORBIDDEN_KEYS.has(k)) continue;
        out[k] = resolveValue(v);
      }
      return out;
    }
    return value;
  };

  return resolveValue(params) as Record<string, unknown>;
}

export type ComparisonOperator =
  | 'eq'
  | 'neq'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'contains'
  | 'not_contains'
  | 'exists'
  | 'empty';

export function evaluateCondition(
  leftRaw: unknown,
  operator: string,
  rightRaw: unknown,
  context: ExpressionContext
): boolean {
  const leftVal = evaluateTemplate(leftRaw, context);
  const rightVal = evaluateTemplate(rightRaw, context);

  if (operator === 'exists') {
    return leftVal.trim().length > 0;
  }
  if (operator === 'empty') {
    return leftVal.trim().length === 0;
  }

  const leftNum = Number(leftVal);
  const rightNum = Number(rightVal);
  const bothNumeric =
    leftVal.trim() !== '' &&
    rightVal.trim() !== '' &&
    !Number.isNaN(leftNum) &&
    !Number.isNaN(rightNum);

  switch (operator) {
    case 'gte':
      return bothNumeric ? leftNum >= rightNum : leftVal >= rightVal;
    case 'gt':
      return bothNumeric ? leftNum > rightNum : leftVal > rightVal;
    case 'lte':
      return bothNumeric ? leftNum <= rightNum : leftVal <= rightVal;
    case 'lt':
      return bothNumeric ? leftNum < rightNum : leftVal < rightVal;
    case 'eq':
      return bothNumeric ? leftNum === rightNum : leftVal === rightVal;
    case 'neq':
      return bothNumeric ? leftNum !== rightNum : leftVal !== rightVal;
    case 'contains':
      return leftVal.toLowerCase().includes(rightVal.toLowerCase());
    case 'not_contains':
      return !leftVal.toLowerCase().includes(rightVal.toLowerCase());
    default:
      return false;
  }
}

export function safeParseJsonObject(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(k)) continue;
      out[k] = v;
    }
    return out;
  }
  if (typeof raw !== 'string' || !raw.trim()) return {};
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Expected a JSON object payload.');
  }
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(k)) continue;
    clean[k] = v;
  }
  return clean;
}
