/**
 * @file src/engine/expressionEngine.ts
 * @description Pure expression evaluator supporting n8n-compatible syntax:
 *   - `{{ $json.field.nested }}`
 *   - `{{ $node["Node Label"].json.field }}`
 *
 * Phase-2 Integration Note:
 * The underlying OpenClaw server-side runner evaluates the identical syntax safely inside
 * an isolated sandbox without `eval`/`new Function`.
 */

export interface ExpressionContext {
  currentJson: Record<string, unknown>;
  nodeOutputsByLabel: Record<string, Record<string, unknown>>;
}

function getByPath(obj: unknown, path: string): unknown {
  if (!path || obj == null) return undefined;
  const segments = path.split('.').map((s) => s.trim()).filter(Boolean);
  let cursor: unknown = obj;
  for (const segment of segments) {
    if (cursor === null || typeof cursor !== 'object') return undefined;
    cursor = (cursor as Record<string, unknown>)[segment];
  }
  return cursor;
}

export function resolveSingleExpression(
  expr: string,
  context: ExpressionContext
): unknown {
  const cleaned = expr.trim();

  // Match $node["Label"].json.path or $node['Label'].json.path
  const nodeMatch = cleaned.match(/^\$node\[\s*["']([^"']+)["']\s*\]\.json\.?(.*)$/);
  if (nodeMatch) {
    const label = nodeMatch[1];
    const restPath = nodeMatch[2];
    const nodeJson = context.nodeOutputsByLabel[label];
    if (!restPath) return nodeJson;
    return getByPath(nodeJson, restPath);
  }

  // Match $json.path
  if (cleaned === '$json') return context.currentJson;
  if (cleaned.startsWith('$json.')) {
    return getByPath(context.currentJson, cleaned.slice(6));
  }

  return cleaned;
}

export function evaluateTemplate(
  raw: unknown,
  context: ExpressionContext
): string {
  if (raw === null || raw === undefined) return '';
  if (typeof raw !== 'string') return String(raw);

  return raw.replace(/\{\{([^}]+)\}\}/g, (_full, inner: string) => {
    const value = resolveSingleExpression(inner, context);
    if (value === undefined || value === null) return '';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  });
}

export function hasExpressionSyntax(value: unknown): boolean {
  return typeof value === 'string' && /\{\{[^}]+\}\}/.test(value);
}

export function evaluateCondition(
  leftRaw: unknown,
  operator: string,
  rightRaw: unknown,
  context: ExpressionContext
): boolean {
  const leftVal = evaluateTemplate(leftRaw, context);
  const rightVal = evaluateTemplate(rightRaw, context);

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
    default:
      return false;
  }
}

export interface FlattenedField {
  path: string;
  type: string;
  sample: string;
}

export function extractSchemaPaths(
  obj: Record<string, unknown> | null | undefined,
  prefix = '$json'
): FlattenedField[] {
  if (!obj || typeof obj !== 'object') return [];
  const fields: FlattenedField[] = [];

  for (const [key, value] of Object.entries(obj)) {
    const path = `${prefix}.${key}`;
    if (Array.isArray(value)) {
      fields.push({
        path,
        type: `array[${value.length}]`,
        sample: JSON.stringify(value.slice(0, 1)).slice(0, 38),
      });
    } else if (value !== null && typeof value === 'object') {
      fields.push({ path, type: 'object', sample: '{...}' });
      fields.push(
        ...extractSchemaPaths(value as Record<string, unknown>, path)
      );
    } else {
      fields.push({
        path,
        type: value === null ? 'null' : typeof value,
        sample: String(value ?? 'null').slice(0, 42),
      });
    }
  }
  return fields;
}
