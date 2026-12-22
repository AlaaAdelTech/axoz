import React from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidthClass = 'max-w-lg',
}) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`oc-animate-in flex max-h-[90vh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-2xl border`}
        style={{
          backgroundColor: 'var(--oc-bg-panel)',
          borderColor: 'var(--oc-border-strong)',
          boxShadow: 'var(--oc-shadow-lg)',
        }}
      >
        <div
          className="flex shrink-0 items-start justify-between gap-4 border-b px-5 py-4"
          style={{ borderColor: 'var(--oc-border-subtle)' }}
        >
          <div className="min-w-0">
            <h2
              className="text-base font-semibold leading-snug"
              style={{ color: 'var(--oc-text-primary)' }}
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs" style={{ color: 'var(--oc-text-muted)' }}>
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 transition-colors hover:opacity-80"
            style={{ color: 'var(--oc-text-muted)' }}
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
};
