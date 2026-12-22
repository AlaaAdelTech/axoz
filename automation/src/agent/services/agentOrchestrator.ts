import { createEdgeBetween, generateAiBuildPlan } from '../../engine/aiWorkflowBuilder';
import type { AutomationEdge, AutomationNode, NodeDefinition } from '../../types/workflow';

export interface AgentActionPlan {
  summary: string;
  steps: string[];
  nodesToAdd: AutomationNode[];
  edgesToAdd: AutomationEdge[];
  replaceCanvas: boolean;
}

/**
 * Coordinates AI Copilot actions between "build a new workflow" and
 * "optimize/extend the current workflow" modes without losing canvas data.
 */
export function orchestrateAgentAction(
  prompt: string,
  catalog: NodeDefinition[],
  existingNodes: AutomationNode[],
  _existingEdges: AutomationEdge[]
): AgentActionPlan {
  const plan = generateAiBuildPlan(prompt, catalog);

  const wantsOptimize =
    /\b(optimize|improve|enhance|modify|update|add|insert|append|extend|refactor)\b|تحسين|حسّن|حسن|عدّل|عدل|أضف|اضف|زد|طور|تطوير/i.test(
      prompt
    );
  const wantsFreshBuild =
    /\b(new|create|build|generate)\b|جديد|جديدة|جديده|ابن|ابني|أنشئ|انشئ|من الصفر/i.test(prompt);

  const replaceCanvas = wantsOptimize ? false : wantsFreshBuild || existingNodes.length <= 1;

  const nodesToAdd = plan.steps.map((step) => step.node);
  const edgesToAdd: AutomationEdge[] = [];
  plan.steps.forEach((step) => {
    if (step.connectFrom) {
      edgesToAdd.push(
        createEdgeBetween(step.connectFrom.sourceId, step.node.id, step.connectFrom.sourceHandle || 'main')
      );
    }
  });

  return {
    summary: plan.summary,
    steps: plan.steps.map((step) => step.log),
    nodesToAdd,
    edgesToAdd,
    replaceCanvas,
  };
}
