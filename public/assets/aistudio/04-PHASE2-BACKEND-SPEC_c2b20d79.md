# 04 — Phase 2 Backend API Specification

عند الانتقال لبناء الباك-إند الكامل، يحتاج `OpenClawHostBridge` إلى توفير النقاط التالية:

| Capability | Suggested Endpoint / Channel | Payload |
|---|---|---|
| Save / Load Workflows | `POST /api/automations`, `GET /api/automations` | `WorkflowDocument` |
| Execute Workflow | `POST /api/automations/:id/execute` + WebSocket events | `{ executionId, nodeResults }` |
| Execute Single Step | `POST /api/automations/nodes/test` | `{ node, inputData }` |
| Live AI Copilot | `POST /api/automations/ai-plan` (Streaming SSE) | `{ prompt, currentGraph }` |
| MCP Proxy | `POST /api/mcp/:serverId/tools/:toolName` | `{ arguments }` |
