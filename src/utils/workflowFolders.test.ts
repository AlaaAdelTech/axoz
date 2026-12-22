import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  FOLDER_BUNDLE_FORMAT,
  buildFolderBundle,
  groupWorkflowsByFolder,
  parseFolderBundleJson,
  parseUploadedDirectoryFiles,
} from './workflowFolders.ts';
import type { WorkflowDocument, WorkflowFolder } from '../types/automation.ts';

const sampleFolder: WorkflowFolder = {
  id: 'fld_sales',
  name: 'مبيعات',
  color: '#14866d',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function makeWf(id: string, name: string, folderId?: string | null): WorkflowDocument {
  return {
    id,
    name,
    description: 'desc',
    active: true,
    version: 1,
    tags: ['test'],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    folderId,
    nodes: [
      {
        id: 'n1',
        type: 'automationNode',
        position: { x: 0, y: 0 },
        data: {
          label: 'Trigger',
          nodeType: 'webhookTrigger',
          params: {},
          settings: {
            retryOnFail: false,
            maxRetries: 2,
            retryDelayMs: 1000,
            timeoutMs: 15000,
            continueOnFail: false,
            alwaysOutputData: false,
            notes: '',
          },
        },
      },
    ],
    edges: [],
  };
}

describe('workflowFolders utilities', () => {
  it('groups workflows by folder and leaves orphaned items in ungrouped', () => {
    const workflows = [
      makeWf('w1', 'Lead Flow', 'fld_sales'),
      makeWf('w2', 'Root Flow', null),
      makeWf('w3', 'Orphaned', 'fld_deleted'),
    ];
    const grouped = groupWorkflowsByFolder(workflows, [sampleFolder]);
    assert.equal(grouped.groups.length, 1);
    assert.deepEqual(grouped.groups[0].workflows.map((w) => w.id), ['w1']);
    assert.deepEqual(grouped.ungrouped.map((w) => w.id), ['w2', 'w3']);
  });

  it('builds and parses an OpenClaw folder bundle cleanly', () => {
    const wfs = [makeWf('w1', 'Lead Flow', 'fld_sales'), makeWf('w2', 'Other', null)];
    const bundle = buildFolderBundle(sampleFolder, wfs);
    assert.equal(bundle.format, FOLDER_BUNDLE_FORMAT);
    assert.equal(bundle.workflows.length, 1);

    const parsed = parseFolderBundleJson(JSON.stringify(bundle));
    assert.equal(parsed.ok, true);
    assert.equal(parsed.folderName, 'مبيعات');
    assert.equal(parsed.folderColor, '#14866d');
    assert.equal(parsed.workflows.length, 1);
    assert.equal(parsed.workflows[0].name, 'Lead Flow');
  });

  it('parses uploaded directory files, infers folder name, and skips invalid JSON', () => {
    const valid = JSON.stringify(makeWf('w1', 'Webhook Sync'));
    const invalid = '{broken json';
    const result = parseUploadedDirectoryFiles([
      { name: 'sync.json', relativePath: 'crm-automations/sync.json', content: valid },
      { name: 'bad.json', relativePath: 'crm-automations/bad.json', content: invalid },
      { name: 'notes.txt', relativePath: 'crm-automations/notes.txt', content: 'ignore me' },
    ]);
    assert.equal(result.ok, true);
    assert.equal(result.folderName, 'crm-automations');
    assert.equal(result.workflows.length, 1);
    assert.equal(result.skipped.length, 1);
    assert.equal(result.skipped[0].fileName, 'bad.json');
  });

  it('supports plain array JSON import and rejects invalid root values', () => {
    const arr = JSON.stringify([
      { name: 'A', nodes: [], edges: [] },
      { bad: true },
    ]);
    const okRes = parseFolderBundleJson(arr, 'Batch');
    assert.equal(okRes.ok, true);
    assert.equal(okRes.workflows.length, 1);
    assert.equal(okRes.skipped.length, 1);

    const failRes = parseFolderBundleJson('12345');
    assert.equal(failRes.ok, false);
  });
});
