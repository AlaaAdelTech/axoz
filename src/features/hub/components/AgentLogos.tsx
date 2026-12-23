import React from 'react';
import { OpenClawMark } from './BrandMarks';

export type AgentLogoKey =
  | 'claude'
  | 'codex'
  | 'gemini'
  | 'opencode'
  | 'cursor'
  | 'copilot'
  | 'antigravity'
  | 'droid'
  | 'fast-agent'
  | 'openclaw'
  | 'mcp';

/**
 * High-precision vector brand marks for OpenClaw ACP terminal coding agents.
 * Strictly monochrome-capable for ecosystem strips, or full brand color on cards.
 */
export function AgentLogo({
  harness,
  className = 'h-7 w-7',
  monochrome = false,
}: {
  harness: AgentLogoKey;
  className?: string;
  monochrome?: boolean;
}) {
  switch (harness) {
    case 'claude':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <g
            stroke={monochrome ? 'currentColor' : '#D97757'}
            strokeWidth="2.45"
            strokeLinecap="round"
          >
            <line x1="16" y1="4.5" x2="16" y2="27.5" />
            <line x1="4.5" y1="16" x2="27.5" y2="16" />
            <line x1="7.8" y1="7.8" x2="24.2" y2="24.2" />
            <line x1="24.2" y1="7.8" x2="7.8" y2="24.2" />
            <line x1="11.6" y1="5.4" x2="20.4" y2="26.6" strokeWidth="1.9" />
            <line x1="5.4" y1="11.6" x2="26.6" y2="20.4" strokeWidth="1.9" />
          </g>
          <circle cx="16" cy="16" r="2.8" fill={monochrome ? 'currentColor' : '#D97757'} />
        </svg>
      );

    case 'codex':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect
            x="3.5"
            y="5.5"
            width="25"
            height="21"
            rx="6"
            fill={monochrome ? 'currentColor' : '#2563EB'}
            fillOpacity={monochrome ? 0.14 : 0.18}
            stroke={monochrome ? 'currentColor' : '#60A5FA'}
            strokeWidth="1.75"
          />
          <path
            d="M10.5 12.2L15 16L10.5 19.8"
            stroke={monochrome ? 'currentColor' : '#93C5FD'}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M16.5 19.8H21.8"
            stroke={monochrome ? 'currentColor' : '#F4F4F6'}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M18.2 9.4C19.6 9.4 20.8 10.6 20.8 12"
            stroke={monochrome ? 'currentColor' : '#3B82F6'}
            strokeWidth="1.7"
            strokeLinecap="round"
            opacity="0.7"
          />
        </svg>
      );

    case 'gemini':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {!monochrome && (
            <defs>
              <linearGradient id="ax-gemini-grad" x1="5" y1="5" x2="27" y2="27" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#4285F4" />
                <stop offset="48%" stopColor="#38BDF8" />
                <stop offset="78%" stopColor="#FACC15" />
                <stop offset="100%" stopColor="#EA4335" />
              </linearGradient>
            </defs>
          )}
          <path
            d="M16 3C16.9 10.6 21.4 15.1 29 16C21.4 16.9 16.9 21.4 16 29C15.1 21.4 10.6 16.9 3 16C10.6 15.1 15.1 10.6 16 3Z"
            fill={monochrome ? 'currentColor' : 'url(#ax-gemini-grad)'}
          />
        </svg>
      );

    case 'opencode':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect
            x="4"
            y="4"
            width="24"
            height="24"
            rx="5"
            fill={monochrome ? 'currentColor' : '#14141B'}
            fillOpacity={monochrome ? 0.14 : 1}
            stroke={monochrome ? 'currentColor' : '#F4F4F6'}
            strokeWidth="1.8"
          />
          <rect
            x="10.5"
            y="10.5"
            width="11"
            height="11"
            rx="2"
            stroke={monochrome ? 'currentColor' : '#F97316'}
            strokeWidth="2.4"
          />
          <rect
            x="14"
            y="14"
            width="4"
            height="4"
            rx="0.7"
            fill={monochrome ? 'currentColor' : '#F4F4F6'}
          />
        </svg>
      );

    case 'cursor':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M16 3.2L27.2 9.6V22.4L16 28.8L4.8 22.4V9.6L16 3.2Z"
            fill={monochrome ? 'currentColor' : '#262630'}
            fillOpacity={monochrome ? 0.2 : 1}
            stroke={monochrome ? 'currentColor' : '#E4E4EA'}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M16 3.2L27.2 9.6L16 16L4.8 9.6L16 3.2Z"
            fill={monochrome ? 'currentColor' : '#F4F4F6'}
            fillOpacity={monochrome ? 0.35 : 0.92}
          />
          <path
            d="M16 16V28.8L27.2 22.4V9.6L16 16Z"
            fill={monochrome ? 'currentColor' : '#525263'}
            fillOpacity={monochrome ? 0.25 : 0.9}
          />
          <path
            d="M16 16V28.8L4.8 22.4V9.6L16 16Z"
            fill={monochrome ? 'currentColor' : '#181820'}
            fillOpacity={monochrome ? 0.12 : 0.95}
          />
        </svg>
      );

    case 'copilot':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M6.8 14.2C6.8 8.9 10.6 6 16 6C21.4 6 25.2 8.9 25.2 14.2V19.6C25.2 21.8 23.4 23.6 21.2 23.6H19.4L17.4 26H14.6L12.6 23.6H10.8C8.6 23.6 6.8 21.8 6.8 19.6V14.2Z"
            stroke={monochrome ? 'currentColor' : '#E2E8F0'}
            strokeWidth="1.9"
            fill={monochrome ? 'currentColor' : '#1E293B'}
            fillOpacity={monochrome ? 0.16 : 0.95}
          />
          <rect
            x="9.8"
            y="12.6"
            width="12.4"
            height="6.4"
            rx="3.2"
            fill={monochrome ? '#060609' : '#0B1220'}
            stroke={monochrome ? 'currentColor' : '#60A5FA'}
            strokeWidth="1.3"
          />
          <circle cx="13.4" cy="15.8" r="1.45" fill={monochrome ? 'currentColor' : '#93C5FD'} />
          <circle cx="18.6" cy="15.8" r="1.45" fill={monochrome ? 'currentColor' : '#93C5FD'} />
        </svg>
      );

    case 'antigravity':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {!monochrome && (
            <defs>
              <linearGradient id="ax-ag-grad" x1="6" y1="26" x2="26" y2="6" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#2563EB" />
                <stop offset="55%" stopColor="#06B6D4" />
                <stop offset="100%" stopColor="#10B981" />
              </linearGradient>
            </defs>
          )}
          <path
            d="M16 4.5L26 25.5H20.6L16 15.2L11.4 25.5H6L16 4.5Z"
            fill={monochrome ? 'currentColor' : 'url(#ax-ag-grad)'}
          />
          <path
            d="M4.8 18.5C9.8 14.5 22.2 14.5 27.2 18.5"
            stroke={monochrome ? 'currentColor' : '#F4F4F6'}
            strokeWidth="1.9"
            strokeLinecap="round"
            opacity="0.85"
          />
        </svg>
      );

    case 'droid':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect
            x="5.5"
            y="8.5"
            width="21"
            height="17"
            rx="4.5"
            fill={monochrome ? 'currentColor' : '#1B1A16'}
            fillOpacity={monochrome ? 0.16 : 1}
            stroke={monochrome ? 'currentColor' : '#F59E0B'}
            strokeWidth="1.9"
          />
          <line
            x1="16"
            y1="4"
            x2="16"
            y2="8.5"
            stroke={monochrome ? 'currentColor' : '#FBBF24'}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="16" cy="4" r="1.8" fill={monochrome ? 'currentColor' : '#F59E0B'} />
          <path
            d="M10.5 16.5H13.5M18.5 16.5H21.5"
            stroke={monochrome ? 'currentColor' : '#FBBF24'}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M12.5 21H19.5"
            stroke={monochrome ? 'currentColor' : '#F4F4F6'}
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.8"
          />
        </svg>
      );

    case 'fast-agent':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle
            cx="16"
            cy="16"
            r="11.5"
            stroke={monochrome ? 'currentColor' : '#3B82F6'}
            strokeWidth="1.6"
            strokeDasharray="4 2.8"
          />
          <path
            d="M17.8 6.8L9.6 17.4H15.5L14.2 25.2L22.4 14.6H16.5L17.8 6.8Z"
            fill={monochrome ? 'currentColor' : '#60A5FA'}
          />
        </svg>
      );

    case 'openclaw':
      return <OpenClawMark className={className} monochrome={monochrome} />;

    case 'mcp':
    default:
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M7 20.5L14.2 13.3C16.2 11.3 19.4 11.3 21.4 13.3L22.5 14.4"
            stroke={monochrome ? 'currentColor' : '#60A5FA'}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M25 11.5L17.8 18.7C15.8 20.7 12.6 20.7 10.6 18.7L9.5 17.6"
            stroke={monochrome ? 'currentColor' : '#F4F4F6'}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <circle cx="7" cy="20.5" r="2.2" fill={monochrome ? 'currentColor' : '#2563EB'} />
          <circle cx="25" cy="11.5" r="2.2" fill={monochrome ? 'currentColor' : '#10B981'} />
        </svg>
      );
  }
}
