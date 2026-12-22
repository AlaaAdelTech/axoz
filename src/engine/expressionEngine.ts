import type { INodeExecutionData } from '../types/workflow';

export interface ExpressionContext {
  currentJson: Record<string, unknown>;
  itemIndex: number;
  nodeOutputs: Record<string, INodeExecutionData[]>;
  variables: Record<string, string>;
}

/**
 * Safely traverses a dot-notation path inside an arbitrary JS object.
 */
export function getByPath(obj: unknown, path: string): unknown {
  if (!obj || typeof obj !== 'object') return undefined;
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object' && key in (acc as Record<string, unknown>)) {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);
}

/**
 * Evaluates a single expression token inside `{{ ... }}`.
 * Supports `$json`, `$itemIndex`, `$now`, `$today`, `$vars.*`, and `$node["Name"].json.*`.
 */
export function evaluateSingleExpression(rawExpr: string, ctx: ExpressionContext): unknown {
  const expr = rawExpr.trim();

  if (expr === '$json') return ctx.currentJson;
  if (expr.startsWith('$json.')) return getByPath(ctx.currentJson, expr.slice(6));
  if (expr === '$itemIndex') return ctx.itemIndex;
  if (expr === '$now') return new Date().toISOString();
  if (expr === '$today') return new Date().toISOString().slice(0, 10);

  if (expr.startsWith('$vars.')) {
    return ctx.variables[expr.slice(6)] ?? '';
  }

  const nodeRef = expr.match(/^\$node\["(.+?)"\]\.json(?:\.(.+))?$/);
  if (nodeRef) {
    const items = ctx.nodeOutputs[nodeRef[1]] || [];
    const firstJson = items[0]?.json || {};
    return nodeRef[2] ? getByPath(firstJson, nodeRef[2]) : firstJson;
  }

  return rawExpr;
}

/**
 * Resolves n8n `{{ ... }}` templates inside string parameters.
 * Preserves native JS types when the entire string is a single expression.
 */
export function resolveExpressionValue(value: unknown, ctx: ExpressionContext): unknown {
  if (typeof value !== 'string') return value;

  const exactSingle = value.match(/^\{\{\s*(.+?)\s*\}\}$/);
  if (exactSingle) {
    return evaluateSingleExpression(exactSingle[1], ctx);
  }

  return value.replace(/\{\{\s*(.+?)\s*\}\}/g, (_, inner: string) => {
    const resolved = evaluateSingleExpression(inner, ctx);
    if (resolved === undefined || resolved === null) return '';
    return typeof resolved === 'object' ? JSON.stringify(resolved) : String(resolved);
  });
}
