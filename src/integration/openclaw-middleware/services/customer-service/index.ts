import { createOpenClawMiddleware } from '../../middleware.ts';
import type { OpenClawMiddleware, OpenClawRegisteredService, OpenClawServiceModule } from '../../types.ts';
import { createCustomerServiceClient } from './client.ts';
import { createCustomerServiceControlUiView } from './mount.tsx';
import {
  bindActiveCustomerServiceClient,
  getActiveCustomerServiceClient,
  setDefaultCustomerServiceClient,
} from './runtime.ts';
import {
  CS_OPENCLAW_HTTP_PREFIX,
  CS_OPENCLAW_PAGE_ID,
  CS_SERVICE_ID,
  CS_SERVICE_VERSION,
  CS_STANDALONE_HTTP_PREFIX,
  type CustomerServiceClient,
  type CustomerServiceModuleOptions,
} from './types.ts';

/**
 * Builds the dedicated Customer Service service module for the OpenClaw
 * integration middleware layer.
 */
export function createCustomerServiceModule(
  options: CustomerServiceModuleOptions = {}
): OpenClawServiceModule<CustomerServiceClient> {
  return {
    id: CS_SERVICE_ID,
    version: CS_SERVICE_VERSION,
    apiPrefix: options.apiPrefix ?? CS_OPENCLAW_HTTP_PREFIX,
    rpcNamespace: CS_SERVICE_ID,

    activate(middleware: OpenClawMiddleware) {
      const client = createCustomerServiceClient(middleware, options);
      const releaseClient = bindActiveCustomerServiceClient(client);
      const disposers: Array<() => void> = [releaseClient];

      if (options.registerControlUi !== false && middleware.mode === 'openclaw-host') {
        const view = createCustomerServiceControlUiView(middleware, client);
        const pageLabel = options.navigationLabel ?? 'Customer Service';

        disposers.push(
          middleware.registerPage({
            id: CS_OPENCLAW_PAGE_ID,
            label: pageLabel,
            mount: view,
          })
        );

        disposers.push(
          middleware.registerNavigation({
            id: CS_OPENCLAW_PAGE_ID,
            label: pageLabel,
            page: { id: CS_OPENCLAW_PAGE_ID },
            icon: 'inbox',
            order: options.navigationOrder ?? 15,
            defaultVisible: true,
          })
        );
      }

      return {
        api: client,
        dispose() {
          for (const d of disposers.reverse()) {
            d();
          }
        },
      };
    },
  };
}

/**
 * Registers the dedicated Customer Service integration layer inside any
 * OpenClawMiddleware instance.
 */
export function registerCustomerServiceModule(
  middleware: OpenClawMiddleware,
  options: CustomerServiceModuleOptions = {}
): OpenClawRegisteredService<CustomerServiceClient> {
  return middleware.registerService(createCustomerServiceModule(options));
}

// Standalone default middleware initialization for local/preview runtime
const standaloneMiddleware = createOpenClawMiddleware({ pluginId: CS_SERVICE_ID });
const standaloneService = registerCustomerServiceModule(standaloneMiddleware, {
  apiPrefix: CS_STANDALONE_HTTP_PREFIX,
  registerControlUi: false,
});
setDefaultCustomerServiceClient(standaloneService.api);

export {
  standaloneMiddleware as customerServiceStandaloneMiddleware,
  getActiveCustomerServiceClient,
  bindActiveCustomerServiceClient,
  createCustomerServiceClient,
  createCustomerServiceControlUiView,
};

export * from './hostSync.ts';
export * from './types.ts';
