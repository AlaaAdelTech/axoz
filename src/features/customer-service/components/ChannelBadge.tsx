import React from 'react';
import {
  Globe,
  Hash,
  Instagram,
  Mail,
  MessageCircle,
  MessageSquare,
  Send,
  ShoppingBag,
  Store,
} from 'lucide-react';
import { CHANNEL_META, channelLabel } from '../i18n';
import type { ChannelId, Locale } from '../types';

interface ChannelBadgeProps {
  channel: ChannelId;
  locale: Locale;
  showLabel?: boolean;
  compact?: boolean;
}

export const ChannelIcon: React.FC<{ channel: ChannelId; className?: string }> = ({
  channel,
  className = 'h-3.5 w-3.5',
}) => {
  switch (channel) {
    case 'whatsapp':
      return <MessageCircle className={className} />;
    case 'instagram':
      return <Instagram className={className} />;
    case 'telegram':
      return <Send className={className} />;
    case 'slack':
    case 'discord':
      return <Hash className={className} />;
    case 'messenger':
    case 'webchat':
      return <MessageSquare className={className} />;
    case 'salla':
    case 'shopify':
    case 'woocommerce':
      return <ShoppingBag className={className} />;
    case 'store':
      return <Store className={className} />;
    case 'email':
      return <Mail className={className} />;
    default:
      return <Globe className={className} />;
  }
};

export const ChannelBadge: React.FC<ChannelBadgeProps> = ({
  channel,
  locale,
  showLabel = true,
  compact = false,
}) => {
  const meta = CHANNEL_META[channel] ?? { color: '#14866d', short: 'CH' };
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap font-medium ${
        compact ? 'text-[11px]' : 'text-xs'
      }`}
      style={{ color: 'var(--oc-text-secondary)' }}
    >
      <span
        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded"
        style={{
          color: meta.color,
          backgroundColor: `${meta.color}1a`,
        }}
      >
        <ChannelIcon channel={channel} className="h-2.5 w-2.5" />
      </span>
      {showLabel && <span>{channelLabel(locale, channel)}</span>}
    </span>
  );
};
