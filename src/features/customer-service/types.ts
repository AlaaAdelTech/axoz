/**
 * Full locale catalog synchronized with the underlying OpenClaw platform.
 * Note: Locale switching is handled globally from the main Axoz Settings panel.
 */
export const SUPPORTED_LOCALES = [
  'ar',
  'en',
  'fr',
  'es',
  'de',
  'pt-BR',
  'zh-CN',
  'zh-TW',
  'ja',
  'ko',
  'tr',
  'ru',
  'it',
  'id',
  'hi',
  'nl',
  'pl',
  'vi',
  'fa',
  'he',
  'ur',
] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export type ThemeMode = 'openclaw' | 'obsidian' | 'slate' | 'midnight' | 'nord' | 'light';

export type TimeFormat = '12h' | '24h';

export type WorkspaceView = 'inbox' | 'customers' | 'orders' | 'connectors' | 'apiKeys' | 'settings';

export type SettingsTab = 'agents' | 'channels' | 'apiKeys' | 'folders' | 'team';

export type ChannelId =
  | 'whatsapp'
  | 'instagram'
  | 'telegram'
  | 'messenger'
  | 'slack'
  | 'discord'
  | 'webchat'
  | 'salla'
  | 'shopify'
  | 'woocommerce'
  | 'store'
  | 'email'
  | 'crm'
  | 'ai'
  | (string & {});

export type ConversationStatus = 'open' | 'pending' | 'resolved' | 'escalated';

export type ConversationPriority = 'low' | 'normal' | 'high' | 'urgent';

export type OrderStatus = 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'returned';

export type MessageType = 'customer' | 'agent' | 'note';

export type AiMode = 'suggest' | 'summarize' | 'extract';

export type ConnectorKind = 'channel' | 'commerce' | 'ai' | 'crm';

export type ConnectorStatus = 'disconnected' | 'connected' | 'error';

export const AGENT_SCOPES = [
  'customers:read',
  'customers:write',
  'customers:delete',
  'addresses:write',
  'notes:write',
  'orders:read',
  'orders:write',
  'conversations:read',
  'conversations:write',
  'channels:read',
] as const;

export type AgentScope = (typeof AGENT_SCOPES)[number];

export interface CustomerChannel {
  id: string;
  channel: ChannelId;
  handle: string;
  verified?: boolean;
}

export interface CustomerAddress {
  id: string;
  label: string;
  line: string;
  city: string;
  country?: string;
  isDefault?: boolean;
}

export interface CustomerNote {
  id: string;
  author: string;
  at: string;
  text: string;
}

export interface OrderItem {
  name: string;
  variant?: string;
  qty: number;
  price: number;
}

export interface CustomerOrder {
  id: string;
  date: string;
  status: OrderStatus;
  total: number;
  currency: string;
  items: OrderItem[];
  channel: string;
  tracking: string | null;
  eta: string;
}

export interface TimelineEntry {
  id?: string;
  at: string;
  type: string;
  title: string;
  detail: string;
}

export interface CustomerConsents {
  marketing: boolean;
  whatsapp: boolean;
  email: boolean;
}

export interface CustomerCustomField {
  id: string;
  key: string;
  label: string;
  value: string;
  type: 'text' | 'number' | 'date' | 'url' | 'email' | 'select';
}

export type AutoReplyScope = 'off' | 'conversation' | 'global';

export interface TeamMemberRecord {
  id: string;
  name: string;
  role: string;
  handle: string;
  email?: string;
  color: string;
  source: 'host' | 'workspace';
}

export interface AgentDirectoryRecord {
  id: string;
  /** Public name shown in UI as "إجنت <name>" / "Agent <name>" */
  name: string;
  role: string;
  /** Internal alias/slug configured by the user (kept separate from public attribution label) */
  internalName?: string;
  model?: string;
  autoReplyScope: AutoReplyScope;
  /** Conversation IDs where this agent is authorized to auto-reply when scope is 'conversation' */
  autoReplyConversations: string[];
  source: 'host' | 'workspace';
}

export interface CustomerRecord {
  id: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  country: string;
  language: string;
  timezone: string;
  tier: string;
  joinedAt: string;
  color: string;
  channels: CustomerChannel[];
  tags: string[];
  addresses: CustomerAddress[];
  consents: CustomerConsents;
  customFields: CustomerCustomField[];
  notes: CustomerNote[];
  orders: CustomerOrder[];
  timeline: TimelineEntry[];
}

export interface MessageRecord {
  id: string;
  type: MessageType;
  text: string;
  time: string;
  author?: string;
  authorKind?: 'operator' | 'agent' | 'system';
  agentId?: string;
  /** Public label displayed in UI (e.g. "إجنت الدعم" / "Agent Support") */
  agentDisplayName?: string;
  /** Operator displayed alongside an agent reply */
  operatorName?: string;
  /** Internal alias stored separately from the public attribution label */
  internalAgentName?: string;
  approvedBy?: string;
  autoReplied?: boolean;
  handoffToMemberId?: string;
  handoffToMemberName?: string;
  status?: 'sent' | 'delivered' | 'read';
}

export interface ConversationRecord {
  id: string;
  customerId: string;
  channel: ChannelId;
  status: ConversationStatus;
  priority: ConversationPriority;
  unread: number;
  assignee: string;
  assigneeId?: string;
  assignedAgentId?: string;
  autoReplyAgentId?: string;
  preview: string;
  dateGroup: string;
  lastActivity: string;
  messages: MessageRecord[];
}

export interface UnifiedProfileMetrics {
  totalOrders: number;
  deliveredOrders: number;
  openOrders: number;
  totalValue: number;
  averageOrderValue: number;
  lastOrder: CustomerOrder | null;
  lastActivity: string;
  conversations: number;
  completeness: number;
}

export interface UnifiedProfile extends CustomerRecord {
  metrics: UnifiedProfileMetrics;
}

export interface ExtractedOrder {
  id: string;
  item: string;
  total: number;
  currency: string;
  status: OrderStatus;
  date: string;
  city: string;
  eta: string;
  tracking: string | null;
  sourceConversation: string | null;
}

export interface AiSource {
  id: string;
  label: string;
  kind: 'policy' | 'order' | 'conversation' | 'instruction';
}

export interface AiSuggestion {
  intent: 'shipping' | 'returns' | 'pricing' | 'cancel' | 'order' | 'general';
  title: string;
  rationale: string;
  draft: string;
  sources: AiSource[];
  extractedOrder: ExtractedOrder | null;
  summary?: string;
}

export interface ConnectorFieldDef {
  key: string;
  label?: string;
  type: 'url' | 'text' | 'password';
  required: boolean;
  secret?: boolean;
  defaultValue?: string;
  placeholder?: string;
}

export interface ImportedChannelRecord {
  id: string;
  marketplaceId: string;
  name: string;
  description: string;
  kind: ConnectorKind;
  apiBaseUrl: string;
  testPath: string;
  authHeader: 'bearer' | 'x-api-key' | 'none';
  fields: ConnectorFieldDef[];
  source: 'axoz-marketplace' | 'manifest-import';
  importedAt: string;
}

export interface ConnectorState {
  status: ConnectorStatus;
  config: Record<string, string>;
  lastCheckedAt: string | null;
  lastLatencyMs: number | null;
  lastStatus: number | null;
  lastError: string | null;
}

export interface AgentKeyMeta {
  id: string;
  name: string;
  prefix: string;
  scopes: AgentScope[];
  enabled: boolean;
  createdAt: string;
  lastUsedAt: string | null;
  source: 'workspace' | 'env';
}

export interface ToastItem {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'error';
}

export type SideChatMessageRole = 'user' | 'agent';

export interface AgentSideChatMessage {
  id: string;
  role: SideChatMessageRole;
  agentId: string;
  agentName: string;
  text: string;
  draftReply?: string;
  draftStatus?: 'pending' | 'approved' | 'discarded';
  rationale?: string;
  sources?: AiSource[];
  extractedOrder?: ExtractedOrder | null;
  createdAt: string;
}

export type PaneId =
  | 'inbox'
  | 'chat'
  | 'agentChat'
  | 'customerProfile'
  | 'orders'
  | 'connectors'
  | 'apiKeys';

export type PaneDock = 'left' | 'right' | 'bottom' | 'main';

export interface CustomerFolder {
  id: string;
  name: string;
  color: string;
  customerIds: string[];
  /** Per-folder override for showing the contact count badge (inherits global FolderSettings when undefined) */
  showCount?: boolean;
  /** Per-folder override for glowing when an incoming message arrives (inherits global FolderSettings when undefined) */
  showUnreadGlow?: boolean;
  createdAt: string;
}

export interface FolderSettings {
  showContactCount: boolean;
  showUnreadGlow: boolean;
}

export interface PaneConfig {
  id: PaneId;
  open: boolean;
  dock: PaneDock;
  /** Width in px for left/right docks, height in px for bottom dock */
  size: number;
  /** Relative flex weight when multiple panes are stacked inside the same dock */
  weight?: number;
  maximized: boolean;
}
