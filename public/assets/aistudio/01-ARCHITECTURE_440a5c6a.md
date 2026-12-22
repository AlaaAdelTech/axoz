# 01 — Architecture Overview

## Layered Module Design
1. **Presentation Layer (`src/components/`)**
   - `AutomationStudio.tsx`: المنسق العام (بدون أي عناصر من OpenClaw Shell مثل Rail أو Account).
   - `AutomationNode` & `StickyNoteNode`: عقد تفاعلية تدعم تعدد المخارج (`IF`, `Switch`) والحالة اللحظية.
   - `NodeInspectorModal`: محرر ثلاثي الأعمدة (`Input JSON | Parameters & Settings | Output JSON`).
   - `AiCopilotSidebar`: شات الوكيل الجانبي المرتبط بمحرك البناء الحي.

2. **State & Undo/Redo Layer (`src/store/useAutomationStore.ts`)**
   - مبني على `Zustand` مع سجل لقطات (`past`/`future`) يدعم حتى 30 خطوة تراجع.
   - يدعم تعدد التدفقات (`workflows[]`) والحافظة (`Copy/Paste`).

3. **Execution & AI Engine (`src/engine/`)**
   - `dagRunner.ts`: ينفذ الرسم البياني طوبولوجياً (Topological BFS) مع تقييم تعبيرات `{{ $json.* }}` و `$node["Label"].json.*`.
   - `aiWorkflowBuilder.ts`: يولّد خطط بناء متسلسلة ويضيف العقد والروابط تدريجياً على Canvas.
