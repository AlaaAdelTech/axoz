export type NodeGlyph = 'trigger' | 'hub' | 'router' | 'relay' | 'sink';

export type CircuitPhase = 'build' | 'flow' | 'reroute' | 'sync' | 'morph';

export type GraphLayoutId =
  | 'branchCascade'
  | 'dualCortex'
  | 'crownPipeline'
  | 'switchMatrix';

export interface CircuitNode {
  id: string;
  glyph: NodeGlyph;
  /** Normalized coordinates relative to composer rect (x: 0..1 across width, y: -0.24..1.0 where <0 peeks above top rim!). */
  nx: number;
  ny: number;
  targetNx: number;
  targetNy: number;
  /** Pixel position computed each frame from composerRect. */
  x: number;
  y: number;
  /** Base visual radius (compact, razor-sharp: 4.5..9px). */
  radius: number;
  /** Staggered materialization progress 0..1. */
  life: number;
  appearDelay: number;
  /** Excitation glow when a signal pulse passes through (0..1). */
  energy: number;
  /** Fault indicator intensity (0..1) during reroute act. */
  fault: number;
  /** Heal/bypass shimmer intensity (0..1). */
  healed: number;
  /** Slow continuous rotation phase for hub reticle / router vane. */
  rot: number;
  /** Current branch toggle orientation for `router` nodes (radians). */
  vaneAngle: number;
  targetVaneAngle: number;
  seed: number;
}

export type AxonState = 'growing' | 'active' | 'faulted' | 'bypass' | 'fading';

export interface AxonEdge {
  id: string;
  sourceId: string;
  targetId: string;
  state: AxonState;
  /** 0..1 growth progress along the cubic Bezier curve. */
  progress: number;
  /** 0..1 opacity envelope. */
  alpha: number;
  /** Gentle perpendicular curve bias (-1..1) for organic axonal flow. */
  curveArch: number;
  /** Extra upward arch (px) used for elegant bypass axons rising above the composer rim. */
  archLiftPx: number;
  /** 0..1 highlight glow when carrying an active pulse. */
  activity: number;
  /** True for alternative self-healing bypass fibers. */
  isBypass: boolean;
  /** Staggered growth delay in build act. */
  growDelay: number;
  /** Secondary filament offset for multi-strand optical look. */
  strandOffset: number;
  /** Fault pulse ring position 0..1 along edge (if state === 'faulted'). */
  faultPos: number;
}

export interface ActionPulse {
  id: string;
  edgeId: string;
  /** 0..1 normalized arc parameter along the cubic Bezier. */
  t: number;
  speed: number;
  kind: 'signal' | 'platinum' | 'heal' | 'probe';
  /** Trail length in curve t units. */
  tail: number;
  hopsLeft: number;
  visited: string[];
}

export interface SynapseRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  kind: 'signal' | 'hub' | 'fault' | 'heal' | 'lock';
  lineWidth: number;
}

export interface ComposerOverlayRect {
  x: number;
  y: number;
  w: number;
  h: number;
  radius: number;
}

export interface PointerState {
  active: boolean;
  x: number;
  y: number;
  nx: number;
  ny: number;
  lastMoveAt: number;
}

export interface IsoPalette {
  isLight: boolean;
  frostTintRgb: [number, number, number];
  frostRimRgb: [number, number, number];
  rodRgb: [number, number, number];
  rodBloomRgb: [number, number, number];
  accentRgb: [number, number, number];
  accentBrightRgb: [number, number, number];
  healRgb: [number, number, number];
  rogueRgb: [number, number, number];
  rogueBrightRgb: [number, number, number];
  faceTopBase: [number, number, number];
  faceLeftBase: [number, number, number];
  faceRightBase: [number, number, number];
  fissureRgb: [number, number, number];
  edgeHighlightRgb: [number, number, number];
  shadowRgb: [number, number, number];
}

export interface CircuitSnapshot {
  phase: CircuitPhase;
  phaseTime: number;
  layoutId: GraphLayoutId;
  globalAlpha: number;
  time: number;
  nodes: CircuitNode[];
  edges: AxonEdge[];
  pulses: ActionPulse[];
  rings: SynapseRing[];
  composerRect: ComposerOverlayRect;
  width: number;
  height: number;
  /** Position 0..1 of the travelling border shimmer around the composer rim. */
  rimSweep: number;
  /** Horizontal photonic sweep pulse (0..1, -1 when idle). */
  glassWave: number;
  rimKind: 'neutral' | 'accent' | 'heal' | 'fault';
  pointerX: number;
  pointerY: number;
  pointerActive: boolean;
  hoveredNodeId: string | null;
}
