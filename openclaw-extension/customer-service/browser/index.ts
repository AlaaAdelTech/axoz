import {
  createOpenClawMiddleware,
  type OpenClawControlUiHostLike,
} from '../../../src/integration/openclaw-middleware/index.ts';
import { registerCustomerServiceModule } from '../../../src/integration/openclaw-middleware/services/customer-service/index.ts';

/**
 * Standard OpenClaw Control UI plugin entry (`extensions/customer-service/browser/index.ts`).
 *
 * Architecture flow:
 *   OpenClaw Control UI (SolidJS Host)
 *     -> defineControlUiPlugin.activate(host)
 *       -> Layer 1: createOpenClawMiddleware({ host })
 *         -> Layer 2: registerCustomerServiceModule(middleware, { preferRpc: true })
 *           -> registers full-page route + sidebar navigation item
 *           -> mounts React 19 <CustomerServiceHub /> via createRoot(container)
 */
export function activateCustomerServiceControlUi(host: OpenClawControlUiHostLike): () => void {
  const middleware = createOpenClawMiddleware({
    host,
    pluginId: 'customer-service',
  });

  registerCustomerServiceModule(middleware, {
    preferRpc: true,
    navigationLabel: 'Customer Service',
    navigationOrder: 15,
    registerControlUi: true,
  });

  return () => {
    middleware.dispose();
  };
}

export default {
  id: 'customer-service',
  activate: activateCustomerServiceControlUi,
};
