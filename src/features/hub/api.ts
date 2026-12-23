import type {
  ClawHubItem,
  ClawHubSkillDetail,
  HubAuditEntry,
  HubWorkspaceSettings,
  InstalledHubItem,
  IntegrationPermissions,
  LiveCategoryEntry,
  OfficialIntegration,
  PackageFamily,
  SkillSort,
} from './types';

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(url, init);
  const data = (await resp.json()) as T & { ok?: boolean; error?: string };
  if (!resp.ok) {
    throw new Error(data.error || `Request failed (${resp.status})`);
  }
  return data;
}

export async function getOfficialIntegrations(): Promise<OfficialIntegration[]> {
  const data = await fetchJson<{ ok: boolean; items: OfficialIntegration[] }>('/api/hub/official');
  return data.items;
}

export async function getClawHubSkills(params: {
  sort: SkillSort;
  limit?: number;
  cursor?: string | null;
}): Promise<{ items: ClawHubItem[]; nextCursor: string | null; registry: string }> {
  const qs = new URLSearchParams({ sort: params.sort, limit: String(params.limit || 18) });
  if (params.cursor) qs.set('cursor', params.cursor);
  return fetchJson(`/api/hub/clawhub/skills?${qs.toString()}`);
}

export async function getClawHubPackages(params: {
  family: PackageFamily;
  limit?: number;
  cursor?: string | null;
}): Promise<{ items: ClawHubItem[]; nextCursor: string | null; registry: string }> {
  const qs = new URLSearchParams({ family: params.family, limit: String(params.limit || 18) });
  if (params.cursor) qs.set('cursor', params.cursor);
  return fetchJson(`/api/hub/clawhub/packages?${qs.toString()}`);
}

export async function getClawHubMcpServers(): Promise<{ items: ClawHubItem[]; registry: string }> {
  return fetchJson('/api/hub/clawhub/mcp');
}

export async function getLiveCategories(): Promise<LiveCategoryEntry[]> {
  const data = await fetchJson<{ ok: boolean; items: LiveCategoryEntry[] }>('/api/hub/categories');
  return data.items;
}

export async function searchClawHub(q: string, limit = 18): Promise<ClawHubItem[]> {
  const qs = new URLSearchParams({ q, limit: String(limit) });
  const data = await fetchJson<{ ok: boolean; items: ClawHubItem[] }>(`/api/hub/clawhub/search?${qs.toString()}`);
  return data.items;
}

export async function getClawHubSkillDetail(slug: string): Promise<ClawHubSkillDetail> {
  const data = await fetchJson<{ ok: boolean; detail: ClawHubSkillDetail }>(
    `/api/hub/clawhub/skills/${encodeURIComponent(slug)}`
  );
  return data.detail;
}

export async function getInstalledItems(): Promise<InstalledHubItem[]> {
  const data = await fetchJson<{ ok: boolean; items: InstalledHubItem[] }>('/api/hub/installed');
  return data.items;
}

export async function installHubItem(payload: {
  id: string;
  slug: string;
  displayName: string;
  summary: string;
  source: 'official' | 'clawhub' | 'custom';
  kind: InstalledHubItem['kind'];
  category: string;
  version: string;
  ownerHandle: string;
  referenceUrl?: string | null;
  cliCommand?: string | null;
  acceptedCommunityRisk?: boolean;
  scopes?: string[];
  config?: Record<string, string>;
  permissions?: Partial<IntegrationPermissions>;
}): Promise<InstalledHubItem> {
  const data = await fetchJson<{ ok: boolean; item: InstalledHubItem }>('/api/hub/installed', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return data.item;
}

export async function toggleInstalledItem(id: string, enabled: boolean): Promise<InstalledHubItem> {
  const data = await fetchJson<{ ok: boolean; item: InstalledHubItem }>(
    `/api/hub/installed/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled }),
    }
  );
  return data.item;
}

export async function updateInstalledConfig(id: string, config: Record<string, string>): Promise<InstalledHubItem> {
  const data = await fetchJson<{ ok: boolean; item: InstalledHubItem }>(
    `/api/hub/installed/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ config }),
    }
  );
  return data.item;
}

export async function updateInstalledPermissions(
  id: string,
  permissions: Partial<IntegrationPermissions>
): Promise<InstalledHubItem> {
  const data = await fetchJson<{ ok: boolean; item: InstalledHubItem }>(
    `/api/hub/installed/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ permissions }),
    }
  );
  return data.item;
}

export async function pauseAllCommunity(): Promise<{ pausedCount: number; items: InstalledHubItem[] }> {
  return fetchJson('/api/hub/installed/pause-community', { method: 'POST' });
}

export async function uninstallHubItem(id: string): Promise<void> {
  await fetchJson(`/api/hub/installed/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function getWorkspaceSettings(): Promise<HubWorkspaceSettings> {
  const data = await fetchJson<{ ok: boolean; settings: HubWorkspaceSettings }>('/api/hub/settings');
  return data.settings;
}

export async function updateWorkspaceSettings(
  patch: Partial<HubWorkspaceSettings>
): Promise<HubWorkspaceSettings> {
  const data = await fetchJson<{ ok: boolean; settings: HubWorkspaceSettings }>('/api/hub/settings', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  return data.settings;
}

export async function getAuditLog(): Promise<HubAuditEntry[]> {
  const data = await fetchJson<{ ok: boolean; entries: HubAuditEntry[] }>('/api/hub/audit');
  return data.entries;
}

export async function clearAuditLog(): Promise<void> {
  await fetchJson('/api/hub/audit', { method: 'DELETE' });
}

export async function downloadWorkspaceBundle(): Promise<void> {
  const resp = await fetch('/api/hub/export');
  if (!resp.ok) throw new Error('Export failed');
  const blob = await resp.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'axoz-hub-config-bundle.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function previewOrImportManifest(payload: {
  url?: string;
  manifest?: string;
  previewOnly?: boolean;
  acceptedCommunityRisk?: boolean;
}): Promise<{
  preview?: {
    id: string;
    slug: string;
    displayName: string;
    summary: string;
    version: string;
    ownerHandle: string;
    kind: InstalledHubItem['kind'];
    category: string;
    scopes: string[];
    referenceUrl: string | null;
  };
  item?: InstalledHubItem;
}> {
  return fetchJson('/api/hub/import-manifest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}
