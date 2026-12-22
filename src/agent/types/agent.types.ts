import type { AiChatMessage } from '../../types/workflow';

export type AgentMessage = AiChatMessage;

export interface AgentFolder {
  id: string;
  name: string;
  collapsed: boolean;
  createdAt: string;
}

export interface AgentSession {
  id: string;
  folderId: string;
  title: string;
  updatedAt: string;
  agentId: string;
  model: string;
  reasoning: 'Low' | 'Medium' | 'High';
  enabledSkillIds: string[];
  customContext: string;
  includeCanvasContext: boolean;
  messages: AgentMessage[];
}
