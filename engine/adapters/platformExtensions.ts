/**
 * @file engine/adapters/platformExtensions.ts
 * @description Direct Platform Extension Adapter.
 *
 * Instead of shipping a separate automation marketplace, Axoz Engine ingests
 * extensions directly from the host platform (OpenClaw/Axoz Control extensions)
 * and registers each installed extension as a runnable DAG node (`ext:<id>`).
 */

import type {
  EngineNodeDefinition,
  EngineOutputPort,
  EngineParameterSchema,
  NodeExecutionContext,
} from '../core/types.ts';
import type { AxozNodeRegistry } from '../registry/nodeRegistry.ts';

export interface PlatformExtensionManifest {
  id: string;
  name: string;
  vendor: string;
  description: string;
  category: 'communication' | 'database' | 'productivity' | 'devtools' | 'crm' | 'ai';
  version: string;
  icon: string;
  accentColor: string;
  installed: boolean;
  verified: boolean;
  rating: number;
  installsLabel: string;
  parameters: EngineParameterSchema[];
  defaultParams: Record<string, unknown>;
  outputs?: EngineOutputPort[];
  mockOutput?: Record<string, unknown>;
  /** Real platform-provided execution function (Phase-2 OpenClaw extension runtime). */
  execute?: (
    params: Record<string, unknown>,
    input: Record<string, unknown>,
    ctx: NodeExecutionContext
  ) => Promise<Record<string, unknown>> | Record<string, unknown>;
}

export function extensionManifestToDefinition(
  ext: PlatformExtensionManifest
): EngineNodeDefinition {
  return {
    type: `ext:${ext.id}`,
    name: ext.name,
    shortDesc: ext.description,
    category: 'extension',
    source: 'extension',
    providerId: ext.id,
    icon: ext.icon,
    accentColor: ext.accentColor,
    inputs: 1,
    outputs: ext.outputs ?? [{ id: 'out', label: 'النتيجة' }],
    parameters: ext.parameters,
    defaultParams: ext.defaultParams,
    mockOutput: ext.mockOutput,
    version: ext.version,
  };
}

export class PlatformExtensionsAdapter {
  private readonly manifests = new Map<string, PlatformExtensionManifest>();
  private readonly registry: AxozNodeRegistry;

  constructor(registry: AxozNodeRegistry) {
    this.registry = registry;
  }

  /**
   * Synchronizes all platform extensions directly into the engine's NodeRegistry.
   * Only `installed === true` extensions become active runnable DAG nodes.
   */
  syncFromPlatform(extensions: PlatformExtensionManifest[]): void {
    this.manifests.clear();
    this.registry.unregisterByPrefix('ext:');

    const activeEntries = [];
    for (const ext of extensions) {
      this.manifests.set(ext.id, ext);
      if (!ext.installed) continue;

      const definition = extensionManifestToDefinition(ext);
      activeEntries.push({
        definition,
        handler: async (ctx: NodeExecutionContext) => {
          if (ext.execute && !ctx.dryRun) {
            const out = await ext.execute(ctx.params, ctx.input, ctx);
            return { output: { ...ctx.input, ...out }, items: 1 };
          }
          return {
            output: {
              ...ctx.input,
              ...(ext.mockOutput ?? { ok: true, extensionId: ext.id }),
              _extension: ext.id,
              ...(ctx.dryRun ? { _dryRun: true } : {}),
            },
            items: 1,
          };
        },
      });
    }

    if (activeEntries.length > 0) {
      this.registry.registerMany(activeEntries);
    }
  }

  setInstalled(extensionId: string, installed: boolean): PlatformExtensionManifest | null {
    const ext = this.manifests.get(extensionId);
    if (!ext) return null;
    ext.installed = installed;
    this.syncFromPlatform(Array.from(this.manifests.values()));
    return ext;
  }

  listAll(): PlatformExtensionManifest[] {
    return Array.from(this.manifests.values());
  }
}
