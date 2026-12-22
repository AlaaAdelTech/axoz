# OpenClaw Customer Service Hub Extension

Drop-in OpenClaw extension integrating the **Customer Service Hub** through a strict two-layer middleware architecture — **zero modifications to OpenClaw core**.

- **Layer 1 (Generic Middleware):** `src/integration/openclaw-middleware/`
- **Layer 2 (Customer Service Integration):** `src/integration/openclaw-middleware/services/customer-service/`
- **OpenClaw Extension Wrapper:** `openclaw-extension/customer-service/`
- **Verified Upstream Commit:** `https://github.com/AlaaAdelTech/axoz/tree/openclaw` (`50b15c86100b2edf426d6cbfdf8dfbb8f9892bae`)

## Install into OpenClaw

1. Copy this directory into `<openclaw-repo>/extensions/customer-service/`
2. Copy `src/integration/openclaw-middleware/` and `src/features/customer-service/` and `server/workspaceStore.ts` (or publish them as an internal workspace package).
3. Build Control UI bundle:
   ```bash
   node --import ./scripts/tsx.mjs scripts/build-plugin-control-ui.mts extensions/customer-service
   ```
4. Enable in OpenClaw config (if not auto-enabled via `enabledByDefault: true`):
   ```json
   {
     "plugins": {
       "entries": {
         "customer-service": {
           "enabled": true,
           "config": {
             "preferRpc": true
           }
         }
       }
     }
   }
   ```
