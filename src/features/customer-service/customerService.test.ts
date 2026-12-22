import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { validateOutboundUrl } from '../../../engine/core/validator.ts';
import { WorkspaceStore, hashApiKey, safeCompareHexDigest } from '../../../server/workspaceStore.ts';
import {
  isSynapticFieldEnabled,
  type AxozMotionSettings,
} from '../copilot/neural/motionSettings.ts';
import {
  AXOZ_MARKETPLACE_CATALOG,
  buildChannelTestRequest,
  createInitialConnectorState,
  isChannelConfigured,
  parseMarketplaceManifestJson,
} from './connectorsCatalog.ts';
import { isRtlLocale, normalizeLocale } from './i18n.ts';
import { formatDisplayTime } from './platformSync.ts';
import {
  detectIntent,
  extractOrderData,
  generateAgentSideChatReply,
  generateAiSuggestion,
} from './services/aiAgent.ts';
import { buildUnifiedProfile } from './services/unifiedProfile.ts';

test('WorkspaceStore starts completely empty with zero mock records or channels', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'axoz-cs-empty-'));
  try {
    const store = new WorkspaceStore(path.join(dir, 'workspace.json'));
    const snap = await store.getSnapshot();
    assert.equal(snap.customers.length, 0);
    assert.equal(snap.conversations.length, 0);
    assert.equal(snap.importedChannels.length, 0);
    assert.equal((await store.listAgentKeysMeta()).length, 0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('Scoped Agent API keys store SHA-256 hashes, enforce scopes, support live edit & pause', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'axoz-cs-keys-'));
  try {
    const file = path.join(dir, 'workspace.json');
    const store = new WorkspaceStore(file);
    const { meta, token } = await store.createAgentKey('support-agent', ['customers:read']);
    assert.ok(token.startsWith('axoz_cs_'));
    assert.deepEqual(meta.scopes, ['customers:read']);
    assert.equal(meta.enabled, true);

    const rawDisk = await readFile(file, 'utf8');
    assert.equal(rawDisk.includes(token), false);
    assert.equal(rawDisk.includes(hashApiKey(token)), true);

    const authed = await store.authenticateAgentToken(token);
    assert.deepEqual(authed?.scopes, ['customers:read']);

    // Expand scopes live without re-issuing token
    const expanded = await store.updateAgentKey(meta.id, {
      scopes: ['customers:read', 'orders:read', 'notes:write'],
    });
    assert.deepEqual(expanded?.scopes, ['customers:read', 'orders:read', 'notes:write']);

    // Pause blocks auth immediately
    await store.updateAgentKey(meta.id, { enabled: false });
    assert.equal(await store.authenticateAgentToken(token), null);

    // Resume restores auth
    await store.updateAgentKey(meta.id, { enabled: true });
    assert.equal((await store.authenticateAgentToken(token))?.name, 'support-agent');

    // Revoke permanently removes key
    assert.equal(await store.revokeAgentKey(meta.id), true);
    assert.equal(await store.authenticateAgentToken(token), null);
    assert.equal(safeCompareHexDigest(hashApiKey('x'), hashApiKey('x')), true);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('WorkspaceStore CRUD, author on internal notes, ISO timestamps, and marketplace channel import', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'axoz-cs-crud-'));
  try {
    const store = new WorkspaceStore(path.join(dir, 'workspace.json'));
    const customer = await store.createCustomer({
      name: 'Omar Hassan',
      phone: '+201000000001',
      email: 'omar@example.com',
      city: 'Cairo',
      tags: 'VIP, repeat',
    });

    const noteRes = await store.addNote(
      customer.id,
      { text: 'Prefers evening delivery', author: 'Alaa Adel' },
      'Alaa Adel'
    );
    assert.equal(noteRes?.note.author, 'Alaa Adel');
    assert.ok(noteRes?.note.at.includes('T'));

    const orderRes = await store.addOrder(customer.id, {
      itemName: 'Jacket',
      total: 1200,
    });
    assert.equal(orderRes?.order.status, 'processing');

    const profile = await store.getUnifiedCustomerProfile(customer.id);
    assert.equal(profile?.metrics.totalOrders, 1);

    // Marketplace channel import (metadata only)
    const ch = await store.importChannel({
      marketplaceId: 'whatsapp',
      name: 'WhatsApp Business',
      kind: 'channel',
      apiBaseUrl: 'https://graph.facebook.com/v21.0',
      testPath: '/{phoneNumberId}',
      authHeader: 'bearer',
      fields: [{ key: 'phoneNumberId', type: 'text', required: true }],
    });
    assert.equal(ch.marketplaceId, 'whatsapp');
    assert.equal((await store.listImportedChannels()).length, 1);
    assert.equal(await store.removeImportedChannel(ch.id), true);
    assert.equal((await store.listImportedChannels()).length, 0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('Axoz Marketplace manifest parser & channel test builder work safely', () => {
  assert.ok(AXOZ_MARKETPLACE_CATALOG.length >= 10);
  const parsed = parseMarketplaceManifestJson(
    JSON.stringify({
      id: 'my-telegram',
      name: 'My Telegram Channel',
      kind: 'channel',
      apiBaseUrl: 'https://api.telegram.org',
      testPath: '/bot{botToken}/getMe',
      authHeader: 'none',
      fields: [{ key: 'botToken', type: 'password', required: true, secret: true }],
    })
  );
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    const record = { ...parsed.payload, id: 'imp-1', importedAt: new Date().toISOString() };
    const state = createInitialConnectorState(record);
    assert.equal(state.status, 'disconnected');
    assert.equal(isChannelConfigured(record, state.config), false);
    const req = buildChannelTestRequest(record, { botToken: 'abc' });
    assert.equal(req.url, 'https://api.telegram.org/botabc/getMe');
  }

  const bad = parseMarketplaceManifestJson('{"id":"x","name":"X","apiBaseUrl":"file:///etc/passwd"}');
  assert.equal(bad.ok, false);
});

test('Axoz Synaptic Field motion toggle supports global & per-screen control', () => {
  const settings: AxozMotionSettings = { enabled: true, disabledScreens: ['inbox'] };
  assert.equal(isSynapticFieldEnabled('inbox', settings), false);
  assert.equal(isSynapticFieldEnabled('copilot', settings), true);
  assert.equal(isSynapticFieldEnabled('copilot', { enabled: false, disabledScreens: [] }), false);
});

test('All OpenClaw locales normalize cleanly and format 12h/24h time accurately', () => {
  assert.equal(normalizeLocale('ar-EG'), 'ar');
  assert.equal(normalizeLocale('zh_Hant'), 'zh-TW');
  assert.equal(normalizeLocale('pt'), 'pt-BR');
  assert.equal(normalizeLocale('tr'), 'tr');
  assert.equal(isRtlLocale('fa'), true);
  assert.equal(isRtlLocale('de'), false);

  const iso = '2026-12-22T15:30:00.000Z';
  const t12 = formatDisplayTime(iso, 'en', '12h');
  const t24 = formatDisplayTime(iso, 'en', '24h');
  assert.ok(/am|pm/i.test(t12));
  assert.ok(!/am|pm/i.test(t24));
});

test('Unified profile, AI copilot, and outbound URL guardrails work cleanly', () => {
  const customer = {
    id: 'c-1',
    name: 'Nadia Ali',
    phone: '+201001112223',
    email: 'nadia@example.com',
    city: 'Cairo',
    country: 'Egypt',
    language: 'ar',
    timezone: 'Africa/Cairo',
    tier: 'vip',
    joinedAt: '2026-01-01',
    color: '#14866d',
    channels: [{ id: 'ch-1', channel: 'whatsapp', handle: '+201001112223' }],
    tags: ['VIP'],
    addresses: [{ id: 'a-1', label: 'Home', line: '10 Zamalek', city: 'Cairo' }],
    consents: { marketing: true, whatsapp: true, email: false },
    customFields: [{ id: 'cf-1', key: 'vip_code', label: 'Membership ID', value: 'AX-900', type: 'text' as const }],
    notes: [],
    orders: [
      {
        id: '9001',
        date: '2026-02-01',
        status: 'shipped' as const,
        total: 950,
        currency: 'EGP',
        items: [{ name: 'Bag', variant: 'Black', qty: 1, price: 950 }],
        channel: 'store',
        tracking: 'EG-9988',
        eta: '2 days',
      },
    ],
    timeline: [],
  };

  const conv = {
    id: 'conv-1',
    customerId: 'c-1',
    channel: 'whatsapp',
    status: 'open' as const,
    priority: 'normal' as const,
    unread: 0,
    assignee: '',
    preview: 'موعد الشحن والتتبع؟',
    dateGroup: '2026-02-02',
    lastActivity: '2026-02-02T10:30:00.000Z',
    messages: [{ id: 'm-1', type: 'customer' as const, text: 'موعد الشحن والتتبع؟', time: '2026-02-02T10:30:00.000Z' }],
  };

  assert.equal(buildUnifiedProfile(customer, [conv]).metrics.completeness, 100);
  assert.equal(detectIntent('موعد الشحن والتتبع؟'), 'shipping');
  assert.equal(extractOrderData(customer, conv)?.tracking, 'EG-9988');
  assert.ok(generateAiSuggestion({ customer, conversation: conv, locale: 'ar', mode: 'suggest' }).draft.includes('Cairo'));

  assert.equal(validateOutboundUrl('http://127.0.0.1:8080/health').ok, false);
  assert.equal(validateOutboundUrl('http://[::ffff:127.0.0.1]/').ok, false);
  assert.equal(validateOutboundUrl('https://api.resend.com/domains').ok, true);

  const sideReply = generateAgentSideChatReply({
    prompt: 'اعرض بيانات العميل والحقول',
    agentName: 'Support',
    customer,
    conversation: conv,
    locale: 'ar',
  });
  assert.ok(sideReply.text.includes('Membership ID'));
  assert.ok(sideReply.text.includes('AX-900'));
});

test('WorkspaceStore handles team handoffs, agent auto-reply scopes, attribution, and custom fields', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'axoz-cs-handoff-'));
  try {
    const store = new WorkspaceStore(path.join(dir, 'workspace.json'));
    const customer = await store.createCustomer({
      name: 'Omar Hassan',
      city: 'Alexandria',
      customFields: [{ label: 'Company', value: 'Axoz Labs', type: 'text' }],
    });
    assert.equal(customer.customFields.length, 1);
    assert.equal(customer.customFields[0].value, 'Axoz Labs');

    const { conversation } = await store.createConversation({
      customerId: customer.id,
      channel: 'whatsapp',
      initialMessage: 'Need invoice update',
    });

    const member = await store.upsertTeamMember({
      name: 'Mona Adel',
      role: 'Billing Lead',
      handle: 'mona_adel',
    });
    const transfer = await store.transferConversation(conversation.id, {
      memberId: member.id,
      memberName: member.name,
      comment: 'Please review the invoice discount',
      author: 'Alaa',
    });
    assert.ok(transfer);
    assert.equal(transfer.conversation.assignee, 'Mona Adel');
    assert.equal(transfer.conversation.assigneeId, member.id);
    assert.equal(transfer.note.handoffToMemberName, 'Mona Adel');
    assert.equal(transfer.note.author, 'Alaa');

    const agent = await store.upsertAgent({
      name: 'Billing Bot',
      internalName: 'internal_billing_v4',
      role: 'Billing',
    });
    const scoped = await store.updateAgentPermissions(agent.id, {
      autoReplyScope: 'conversation',
      conversationId: conversation.id,
      enabled: true,
    });
    assert.ok(scoped?.autoReplyConversations.includes(conversation.id));

    const reply = await store.addAgentReply(conversation.id, {
      text: 'Your invoice has been updated.',
      agentId: agent.id,
      agentName: agent.name,
      operatorName: 'Alaa',
      autoReplied: true,
    });
    assert.ok(reply);
    assert.equal(reply.message.authorKind, 'agent');
    assert.equal(reply.message.agentDisplayName, 'Billing Bot');
    assert.equal(reply.message.operatorName, 'Alaa');
    assert.equal(reply.message.internalAgentName, 'internal_billing_v4');
    assert.equal(reply.message.autoReplied, true);

    const updatedCustomer = await store.updateCustomer(customer.id, {
      customFields: [
        ...customer.customFields,
        { id: 'cf-2', key: 'segment', label: 'Segment', value: 'Enterprise', type: 'text' },
      ],
    });
    assert.equal(updatedCustomer?.customFields.length, 2);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('WorkspaceStore manages customer folders, per-folder indicator overrides, settings, and customer cleanup', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'axoz-cs-folders-'));
  try {
    const store = new WorkspaceStore(path.join(dir, 'workspace.json'));
    const initial = await store.listFolders();
    assert.equal(initial.folders.length, 0);
    assert.equal(initial.folderSettings.showContactCount, true);
    assert.equal(initial.folderSettings.showUnreadGlow, true);

    const c1 = await store.createCustomer({ name: 'Salma Nour', phone: '+201000000010' });
    const c2 = await store.createCustomer({ name: 'Karim Adel', phone: '+201000000011' });

    const folder = await store.createFolder({
      name: 'VIP Clients',
      color: '#8b5cf6',
      customerIds: [c1.id, c2.id, c1.id],
      showCount: false,
      showUnreadGlow: true,
    });
    assert.equal(folder.name, 'VIP Clients');
    assert.deepEqual(folder.customerIds, [c1.id, c2.id]);
    assert.equal(folder.showCount, false);
    assert.equal(folder.showUnreadGlow, true);

    // Clear per-folder override with null
    const updated = await store.updateFolder(folder.id, {
      name: 'Priority VIP',
      showCount: null,
      showUnreadGlow: false,
    });
    assert.ok(updated);
    assert.equal(updated.name, 'Priority VIP');
    assert.equal(updated.showCount, undefined);
    assert.equal(updated.showUnreadGlow, false);

    // Global settings persistence
    const settings = await store.updateFolderSettings({
      showContactCount: false,
      showUnreadGlow: true,
    });
    assert.equal(settings.showContactCount, false);
    assert.equal(settings.showUnreadGlow, true);

    // Deleting a customer cleans them out of folders
    assert.equal(await store.deleteCustomer(c1.id), true);
    const afterDeleteCustomer = await store.listFolders();
    assert.deepEqual(afterDeleteCustomer.folders[0]?.customerIds, [c2.id]);

    // Deleting the folder removes it cleanly
    assert.equal(await store.deleteFolder(folder.id), true);
    assert.equal((await store.listFolders()).folders.length, 0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

