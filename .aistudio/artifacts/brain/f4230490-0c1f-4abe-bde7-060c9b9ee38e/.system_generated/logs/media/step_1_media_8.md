# 03 — MCP & OpenClaw Marketplace Adapter

## How Dynamic Nodes Work
يقوم `src/registry/nodeRegistry.ts` بدمج 3 مصادر في كتالوج موحد (`catalog`):
1. **Core Nodes**: Triggers, Logic (`IF`, `Switch`, `Merge`, `Wait`), Code JS, HTTP, AI Agent.
2. **OpenClaw Marketplace**: يتم جلبها عبر `hostBridge.getMarketplaceExtensions()` وتحويلها تلقائياً عبر `extensionToNodeDef()`.
3. **MCP Servers**: يتم جلبها عبر `hostBridge.getMcpServers()` وتحويل كل Tool داخل السيرفر عبر `mcpToolToNodeDef()` مع توليد حقول الإدخال من `inputSchema` تلقائياً.
