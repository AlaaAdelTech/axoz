import path from 'node:path';
import { WorkspaceStore } from '../../server/workspaceStore.ts';
import {
  registerCustomerServiceBackend,
  type OpenClawPluginApiLike,
} from './src/gatewayHandler.ts';

export interface CustomerServicePluginConfig {
  dataDir?: string;
}

/**
 * Standard OpenClaw server plugin entry point (`extensions/customer-service/index.ts`).
 *
 * Uses OpenClaw's plugin registration contract (`register(api)`) with ZERO
 * edits to OpenClaw core files. When loaded inside OpenClaw's runtime, the
 * plugin registers:
 *   - Gateway RPC methods under `customer-service.*` (`operator.read` / `operator.write`)
 *   - Gateway HTTP prefix route `/api/customer-service/*` (`auth: "gateway"`)
 */
export default {
  id: 'customer-service',
  name: 'Customer Service Hub',
  description:
    'Omnichannel customer service hub mounted cleanly through the OpenClaw integration middleware.',
  register(api: OpenClawPluginApiLike & { pluginConfig?: CustomerServicePluginConfig }) {
    const dataDir =
      api.pluginConfig?.dataDir?.trim() ||
      path.resolve(process.cwd(), 'data', 'customer-service');
    const store = new WorkspaceStore(path.join(dataDir, 'workspace.json'));
    registerCustomerServiceBackend(api, store);
  },
};
