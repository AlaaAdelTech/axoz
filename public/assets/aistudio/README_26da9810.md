# Automation Studio (`@openclaw/automation`)

وحدة أتمتة متكاملة بمستوى **n8n+** مصممة للدمج السلس داخل واجهة **OpenClaw Control** كطبقة وظيفية مستقلة، مع وكيل ذكاء اصطناعي جانبي يبني التدفقات حياً وتكامل أصلي مع سوق إضافات OpenClaw وخوادم **MCP**.

## Quick Start (Standalone Mode)
```bash
npm install
npm run dev
```

## Scripts
- `npm run dev` — تشغيل بيئة التطوير على http://localhost:5178
- `npm run build` — التحقق من الأنواع وبناء حزمة الإنتاج
- `npm run typecheck` — فحص TypeScript الصارم
- `npm run test` — تشغيل اختبارات محرك الـ DAG

## Documentation
- [Architecture Overview](docs/01-ARCHITECTURE.md)
- [OpenClaw Host Integration](docs/02-OPENCLAW-INTEGRATION.md)
- [MCP & Marketplace Registry](docs/03-MCP-AND-MARKETPLACE.md)
- [Phase 2 Backend Specification](docs/04-PHASE2-BACKEND-SPEC.md)
