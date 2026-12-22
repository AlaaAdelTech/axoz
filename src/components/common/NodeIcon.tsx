import React from 'react';
import {
  Blocks,
  Bot,
  Clock,
  Code2,
  Database,
  Edit3,
  FileText,
  Filter,
  FolderOpen,
  GitBranch,
  GitFork,
  Globe,
  Mail,
  Merge,
  MessageSquare,
  Repeat,
  Send,
  Split,
  Timer,
  Users,
  Webhook,
} from 'lucide-react';

interface NodeIconProps {
  name?: string;
  size?: number;
  className?: string;
}

const ICON_MAP: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  Webhook,
  Clock,
  Globe,
  Bot,
  GitFork,
  Split,
  Code2,
  Merge,
  Timer,
  MessageSquare,
  Send,
  Mail,
  FileText,
  Users,
  Database,
  GitBranch,
  FolderOpen,
  Blocks,
  Filter,
  Repeat,
  Edit3,
};

export const NodeIcon: React.FC<NodeIconProps> = ({ name, size = 16, className }) => {
  const Icon = (name && ICON_MAP[name]) || Blocks;
  return <Icon size={size} className={className} />;
};
