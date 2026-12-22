/**
 * @file src/utils/workflowFolders.ts
 * @description Pure domain helpers for organizing Axoz workflows into folders,
 * exporting folder bundles, and importing full folders (bundle JSON or local directory).
 */

import type {
  WorkflowDocument,
  WorkflowEdgeDTO,
  WorkflowFolder,
  WorkflowFolderBundle,
  WorkflowNodeDTO,
} from '../types/automation';
import { validateWorkflowDocumentJson } from '../engine/dagRunner';

// Format string preserved for compatibility with the underlying OpenClaw bundle schema.
export const FOLDER_BUNDLE_FORMAT = 'openclaw.folder.bundle.v1' as const;

export const FOLDER_COLOR_PALETTE = [
  '#14866d',
  '#2563eb',
  '#7c3aed',
  '#d97706',
  '#dc2626',
  '#0891b2',
] as const;

export interface ParsedImportedWorkflow {
  name: string;
  description?: string;
  active?: boolean;
  tags?: string[];
  nodes: WorkflowNodeDTO[];
  edges: WorkflowEdgeDTO[];
}

export interface FolderParseResult {
  ok: boolean;
  error?: string;
  folderName: string;
  folderColor?: string;
  workflows: ParsedImportedWorkflow[];
  skipped: Array<{ fileName: string; reason: string }>;
}

export interface GroupedWorkflows {
  groups: Array<{ folder: WorkflowFolder; workflows: WorkflowDocument[] }>;
  ungrouped: WorkflowDocument[];
}

/**
 * Groups workflows by their `folderId`, placing orphaned or null-folder items
 * safely under `ungrouped` so no workflow is ever hidden.
 */
export function groupWorkflowsByFolder(
  workflows: WorkflowDocument[],
  folders: WorkflowFolder[]
): GroupedWorkflows {
  const folderIds = new Set(folders.map((f) => f.id));
  const byFolder = new Map<string, WorkflowDocument[]>();
  const ungrouped: WorkflowDocument[] = [];

  for (const wf of workflows) {
    if (wf.folderId && folderIds.has(wf.folderId)) {
      const bucket = byFolder.get(wf.folderId);
      if (bucket) bucket.push(wf);
      else byFolder.set(wf.folderId, [wf]);
    } else {
      ungrouped.push(wf);
    }
  }

  return {
    groups: folders.map((folder) => ({
      folder,
      workflows: byFolder.get(folder.id) ?? [],
    })),
    ungrouped,
  };
}

/**
 * Serializes a folder and all of its workflows into a portable Axoz folder bundle
 * (using the underlying OpenClaw-compatible bundle format).
 */
export function buildFolderBundle(
  folder: Pick<WorkflowFolder, 'id' | 'name' | 'color'>,
  workflows: WorkflowDocument[]
): WorkflowFolderBundle {
  const items = workflows.filter((w) => w.folderId === folder.id);
  return {
    format: FOLDER_BUNDLE_FORMAT,
    exportedAt: new Date().toISOString(),
    folder: {
      name: folder.name,
      color: folder.color,
    },
    workflows: items.map((w) => ({
      name: w.name,
      description: w.description,
      active: w.active,
      tags: Array.isArray(w.tags) ? w.tags : [],
      nodes: w.nodes,
      edges: w.edges,
    })),
  };
}

function normalizeWorkflowCandidate(
  candidate: unknown,
  fallbackName: string
): { ok: true; workflow: ParsedImportedWorkflow } | { ok: false; reason: string } {
  if (!candidate || typeof candidate !== 'object') {
    return { ok: false, reason: 'بنية الكائن غير صالحة' };
  }
  const obj = candidate as Record<string, unknown>;
  if (!Array.isArray(obj.nodes) || !Array.isArray(obj.edges)) {
    return { ok: false, reason: 'يفتقد مصفوفتي nodes أو edges' };
  }
  return {
    ok: true,
    workflow: {
      name:
        typeof obj.name === 'string' && obj.name.trim().length > 0
          ? obj.name.trim()
          : fallbackName,
      description: typeof obj.description === 'string' ? obj.description : undefined,
      active: typeof obj.active === 'boolean' ? obj.active : false,
      tags: Array.isArray(obj.tags)
        ? obj.tags.filter((t): t is string => typeof t === 'string')
        : undefined,
      nodes: obj.nodes as WorkflowNodeDTO[],
      edges: obj.edges as WorkflowEdgeDTO[],
    },
  };
}

/**
 * Parses a pasted or uploaded JSON string representing:
 *  - An Axoz / OpenClaw-compatible folder bundle (`openclaw.folder.bundle.v1`)
 *  - A raw JSON array of workflows
 *  - A single workflow JSON document (wrapped cleanly into a folder)
 */
export function parseFolderBundleJson(
  rawText: string,
  fallbackFolderName = 'فولدر مستورد'
): FolderParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذّر تحليل محتوى JSON.',
      folderName: fallbackFolderName,
      workflows: [],
      skipped: [],
    };
  }

  // Case 1: Official Axoz / OpenClaw-compatible folder bundle
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.workflows)) {
      const folderMeta =
        obj.folder && typeof obj.folder === 'object'
          ? (obj.folder as Record<string, unknown>)
          : null;
      const folderName =
        typeof folderMeta?.name === 'string' && folderMeta.name.trim()
          ? folderMeta.name.trim()
          : typeof obj.folderName === 'string' && obj.folderName.trim()
          ? obj.folderName.trim()
          : fallbackFolderName;
      const folderColor =
        typeof folderMeta?.color === 'string' ? folderMeta.color : undefined;

      const valid: ParsedImportedWorkflow[] = [];
      const skipped: Array<{ fileName: string; reason: string }> = [];

      obj.workflows.forEach((item, idx) => {
        const res = normalizeWorkflowCandidate(item, `تدفق مستورد ${idx + 1}`);
        if (res.ok) valid.push(res.workflow);
        else skipped.push({ fileName: `workflows[${idx}]`, reason: res.reason });
      });

      if (valid.length === 0) {
        return {
          ok: false,
          error: 'لم يتم العثور على أي تدفقات صالحة داخل حزمة الفولدر.',
          folderName,
          folderColor,
          workflows: [],
          skipped,
        };
      }

      return { ok: true, folderName, folderColor, workflows: valid, skipped };
    }

    // Case 2: Single workflow object inside folder import
    const single = normalizeWorkflowCandidate(obj, fallbackFolderName);
    if (single.ok) {
      return {
        ok: true,
        folderName: fallbackFolderName,
        workflows: [single.workflow],
        skipped: [],
      };
    }

    return {
      ok: false,
      error: 'يجب أن يحتوي JSON على حزمة فولدر (workflows) أو مخطط تدفق صالح (nodes/edges).',
      folderName: fallbackFolderName,
      workflows: [],
      skipped: [],
    };
  }

  // Case 3: Plain JSON array of workflow objects
  if (Array.isArray(parsed)) {
    const valid: ParsedImportedWorkflow[] = [];
    const skipped: Array<{ fileName: string; reason: string }> = [];
    parsed.forEach((item, idx) => {
      const res = normalizeWorkflowCandidate(item, `تدفق مستورد ${idx + 1}`);
      if (res.ok) valid.push(res.workflow);
      else skipped.push({ fileName: `item[${idx}]`, reason: res.reason });
    });

    if (valid.length === 0) {
      return {
        ok: false,
        error: 'المصفوفة لا تحتوي على تدفقات صالحة.',
        folderName: fallbackFolderName,
        workflows: [],
        skipped,
      };
    }
    return { ok: true, folderName: fallbackFolderName, workflows: valid, skipped };
  }

  return {
    ok: false,
    error: 'يجب أن يكون المحتوى كائن JSON أو مصفوفة تدفقات.',
    folderName: fallbackFolderName,
    workflows: [],
    skipped: [],
  };
}

/**
 * Parses all JSON files selected from a local directory (`webkitdirectory`)
 * or multi-file upload into a single folder import payload.
 */
export function parseUploadedDirectoryFiles(
  files: Array<{ name: string; content: string; relativePath?: string }>,
  fallbackFolderName = 'فولدر مستورد'
): FolderParseResult {
  const firstWithDir = files.find((f) => f.relativePath && f.relativePath.includes('/'));
  const inferredName = firstWithDir
    ? firstWithDir.relativePath!.split('/')[0].trim() || fallbackFolderName
    : fallbackFolderName;

  const workflows: ParsedImportedWorkflow[] = [];
  const skipped: Array<{ fileName: string; reason: string }> = [];
  let folderName = inferredName;
  let folderColor: string | undefined;

  for (const file of files) {
    if (!file.name.toLowerCase().endsWith('.json')) {
      continue;
    }

    // Check if the file itself is an Axoz / OpenClaw-compatible folder bundle
    const bundleCheck = parseFolderBundleJson(file.content, inferredName);
    if (bundleCheck.ok && bundleCheck.workflows.length > 1) {
      workflows.push(...bundleCheck.workflows);
      skipped.push(...bundleCheck.skipped);
      if (folderName === fallbackFolderName && bundleCheck.folderName) {
        folderName = bundleCheck.folderName;
      }
      if (!folderColor && bundleCheck.folderColor) {
        folderColor = bundleCheck.folderColor;
      }
      continue;
    }

    // Otherwise validate as a single workflow JSON file
    const check = validateWorkflowDocumentJson(file.content);
    if (!check.ok || !check.data) {
      skipped.push({ fileName: file.name, reason: check.error ?? 'ملف JSON غير صالح' });
      continue;
    }
    const baseTitle = file.name.replace(/\.json$/i, '').trim() || 'تدفق مستورد';
    workflows.push({
      name: check.data.name?.trim() || baseTitle,
      nodes: check.data.nodes,
      edges: check.data.edges,
    });
  }

  if (workflows.length === 0) {
    return {
      ok: false,
      error: 'لم يتم العثور على أي ملفات تدفق JSON صالحة داخل الفولدر المحدد.',
      folderName,
      folderColor,
      workflows: [],
      skipped,
    };
  }

  return {
    ok: true,
    folderName,
    folderColor,
    workflows,
    skipped,
  };
}
