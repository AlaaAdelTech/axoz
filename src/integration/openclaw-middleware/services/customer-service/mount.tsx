import React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { CustomerServiceHub } from '../../../../features/customer-service/CustomerServiceHub.tsx';
import type { OpenClawControlUiView, OpenClawMiddleware } from '../../types.ts';
import { bindActiveCustomerServiceClient } from './runtime.ts';
import type { CustomerServiceClient } from './types.ts';

/**
 * Framework-agnostic DOM mount adapter for OpenClaw Control UI (SolidJS host).
 *
 * OpenClaw's `host.ui.registerPage({ mount })` accepts a plain DOM mount
 * function `(container, context) => { update?, dispose? }`. Mounting our
 * React 19 `CustomerServiceHub` via `createRoot(container)` gives full native
 * integration inside OpenClaw WITHOUT rewriting or touching OpenClaw core.
 */
export function createCustomerServiceControlUiView(
  middleware: OpenClawMiddleware,
  client: CustomerServiceClient
): OpenClawControlUiView {
  return (container, context) => {
    let root: Root | null = null;
    let disposed = false;

    const releaseClient = bindActiveCustomerServiceClient(client);

    // Ensure container fills OpenClaw's Control UI viewport slot cleanly
    container.style.display = 'flex';
    container.style.flexDirection = 'column';
    container.style.width = '100%';
    container.style.height = '100%';
    container.style.minHeight = '0';

    const syncDocumentLocale = () => {
      const snap = middleware.getHostSnapshot();
      const locale = snap.locale || 'ar';
      const isRtl = /^(ar|fa|he|ur)\b/i.test(locale);
      container.setAttribute('data-oc-host-mode', snap.mode);
      container.setAttribute('data-oc-plugin-id', snap.pluginId);
      container.setAttribute('dir', isRtl ? 'rtl' : 'ltr');
    };

    const unsubscribe = middleware.subscribeHost(() => {
      if (!disposed) {
        syncDocumentLocale();
      }
    });

    const mountReact = () => {
      if (disposed || root) return;
      syncDocumentLocale();
      root = createRoot(container);
      root.render(React.createElement(CustomerServiceHub));
    };

    const dispose = () => {
      if (disposed) return;
      disposed = true;
      unsubscribe();
      releaseClient();
      if (root) {
        root.unmount();
        root = null;
      }
    };

    if (context.signal.aborted) {
      dispose();
      return;
    }

    context.signal.addEventListener('abort', dispose, { once: true });
    mountReact();

    return {
      update() {
        syncDocumentLocale();
      },
      dispose,
    };
  };
}
