import { CheckCircle2, Info, XCircle } from 'lucide-react';
import React from 'react';
import { useAutomationStore } from '../../store/useAutomationStore';

export const ToastBanner: React.FC = () => {
  const toast = useAutomationStore((s) => s.toast);
  if (!toast) return null;

  return (
    <div className={`oc-toast ${toast.type}`}>
      {toast.type === 'success' && <CheckCircle2 size={14} color="#10b981" />}
      {toast.type === 'error' && <XCircle size={14} color="#ef4444" />}
      {toast.type === 'info' && <Info size={14} color="#2dd4bf" />}
      <span>{toast.message}</span>
    </div>
  );
};
