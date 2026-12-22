# 02 — OpenClaw Integration Guide

تُركب هذه الوحدة كـ View مستقل داخل المساحة الرئيسية في **OpenClaw Control** عند النقر على أيقونة الأتمتة في الشريط الجانبي الأصلي.

## Embedding in OpenClaw
```tsx
import { AutomationStudio } from './features/automation/src';

export function AutomationRoute() {
  return (
    <AutomationStudio
      hostBridge={{
        getMarketplaceExtensions: () => openclawClient.extensions.list(),
        getMcpServers: () => openclawClient.mcp.listServers(),
        onSaveWorkflow: (wf) => openclawClient.workflows.upsert(wf),
        executeNodeBackend: (node, input) => openclawClient.workflows.runNode(node, input),
      }}
    />
  );
}
```

## CSS Isolation

جميع التنسيقات مقيدة داخل الكلاس .oc-auto-root ولا تستخدم أي Reset عام على body أو * خارج الجذر، مما يمنع أي تعارض مع أنماط OpenClaw الأصلية.
