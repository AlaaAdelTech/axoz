import { createOpenClawMiddleware } from '../../middleware.ts';
import type { CustomerServiceClient } from './types.ts';

let activeClient: CustomerServiceClient | null = null;
let defaultClient: CustomerServiceClient | null = null;

/**
 * Binds the active Customer Service middleware client (e.g. when mounted inside
 * OpenClaw Control UI). Returns a cleanup callback restoring the previous client.
 */
export function bindActiveCustomerServiceClient(client: CustomerServiceClient): () => void {
  const previous = activeClient;
  activeClient = client;
  return () => {
    if (activeClient === client) {
      activeClient = previous;
    }
  };
}

export function setDefaultCustomerServiceClient(client: CustomerServiceClient): void {
  defaultClient = client;
}

export function getActiveCustomerServiceClient(): CustomerServiceClient {
  if (activeClient) return activeClient;
  if (defaultClient) return defaultClient;
  // Lazy standalone fallback ensures direct usage always routes through the middleware
  const standalone = createOpenClawMiddleware({ pluginId: 'customer-service' });
  throw new Error(
    `Customer Service middleware client is not initialized (mode: ${standalone.mode}). Import services/customer-service/index.ts first.`
  );
}
