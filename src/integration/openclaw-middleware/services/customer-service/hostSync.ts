import type { AgentDirectoryRecord } from '../../../../features/customer-service/types.ts';
import type { OpenClawAgentSummary, OpenClawHostSnapshot } from '../../types.ts';
import type { CustomerServiceHostContext } from './types.ts';

/**
 * Maps OpenClaw's live `ControlUiHost.agents.rows` into Customer Service
 * `AgentDirectoryRecord` entries without mutating or overwriting workspace
 * permissions stored in `WorkspaceStore`.
 */
export function mapOpenClawAgentsToDirectory(
  agents: readonly OpenClawAgentSummary[]
): AgentDirectoryRecord[] {
  const seen = new Set<string>();
  const mapped: AgentDirectoryRecord[] = [];

  for (const agent of agents) {
    if (!agent?.id || seen.has(agent.id)) continue;
    seen.add(agent.id);
    const displayName =
      (typeof agent.identity?.name === 'string' && agent.identity.name.trim()) ||
      (typeof agent.name === 'string' && agent.name.trim()) ||
      agent.id;
    const role =
      (typeof agent.identity?.role === 'string' && agent.identity.role.trim()) ||
      (typeof agent.description === 'string' && agent.description.trim()) ||
      'OpenClaw Agent';

    mapped.push({
      id: agent.id,
      name: displayName,
      internalName: agent.id,
      role,
      autoReplyScope: 'off',
      autoReplyConversations: [],
      source: 'host',
    });
  }

  return mapped;
}

/**
 * Projects a generic `OpenClawHostSnapshot` into Customer Service's strictly
 * scoped host context.
 */
export function buildCustomerServiceHostContext(
  snapshot: OpenClawHostSnapshot
): CustomerServiceHostContext {
  return {
    mode: snapshot.mode,
    locale: snapshot.locale,
    connected: snapshot.connected,
    canRead: snapshot.canRead,
    canWrite: snapshot.canWrite,
    canAdmin: snapshot.canAdmin,
    hostAgents: mapOpenClawAgentsToDirectory(snapshot.agents),
    hostSessionCount: snapshot.sessions.length,
  };
}
