import type {
  ActionPulse,
  AxonEdge,
  CircuitNode,
  CircuitPhase,
  CircuitSnapshot,
  ComposerOverlayRect,
  GraphLayoutId,
  NodeGlyph,
  PointerState,
  SynapseRing,
} from './types';

interface NodeSpec {
  id: string;
  glyph: NodeGlyph;
  nx: number;
  ny: number; // < 0 peeks gently above the composer's top bezel
  radius: number;
}

interface EdgeSpec {
  s: string;
  t: string;
  curveArch?: number;
  archLiftPx?: number;
  strandOffset?: number;
}

interface LayoutDef {
  nodes: NodeSpec[];
  edges: EdgeSpec[];
  /** Edge index chosen for the adaptive fault + bypass demonstration. */
  faultEdge: [string, string];
  /** New bypass edge spawned gracefully around the fault. */
  bypassEdge: EdgeSpec;
}

// 4 calm, architecturally balanced neural-automation topologies
// Spanning cleanly across the frosted composer, with select apex nodes rising slightly (-0.06..-0.20) above the rim
const LAYOUTS: Record<GraphLayoutId, LayoutDef> = {
  branchCascade: {
    nodes: [
      { id: 'n0', glyph: 'trigger', nx: 0.08, ny: 0.56, radius: 6.2 },
      { id: 'n1', glyph: 'router', nx: 0.27, ny: 0.48, radius: 6.8 },
      { id: 'n2', glyph: 'relay', nx: 0.45, ny: 0.2, radius: 4.9 },
      { id: 'n3', glyph: 'relay', nx: 0.47, ny: 0.78, radius: 4.9 },
      { id: 'n4', glyph: 'hub', nx: 0.61, ny: 0.44, radius: 9.0 },
      { id: 'n5', glyph: 'relay', nx: 0.77, ny: 0.14, radius: 4.8 },
      { id: 'n6', glyph: 'router', nx: 0.78, ny: 0.72, radius: 6.2 },
      { id: 'n7', glyph: 'sink', nx: 0.92, ny: 0.44, radius: 6.4 },
    ],
    edges: [
      { s: 'n0', t: 'n1', curveArch: 0.18, strandOffset: 3 },
      { s: 'n1', t: 'n2', curveArch: -0.32, strandOffset: 2.6 },
      { s: 'n1', t: 'n3', curveArch: 0.34, strandOffset: 2.4 },
      { s: 'n2', t: 'n4', curveArch: 0.22, strandOffset: 2.8 },
      { s: 'n3', t: 'n4', curveArch: -0.25, strandOffset: 2.6 },
      { s: 'n4', t: 'n5', curveArch: -0.28, strandOffset: 2.4 },
      { s: 'n4', t: 'n6', curveArch: 0.26, strandOffset: 2.6 },
      { s: 'n5', t: 'n7', curveArch: 0.24, strandOffset: 2.4 },
      { s: 'n6', t: 'n7', curveArch: -0.26, strandOffset: 2.4 },
    ],
    faultEdge: ['n1', 'n2'],
    bypassEdge: { s: 'n0', t: 'n4', curveArch: -0.58, archLiftPx: 26, strandOffset: 3.2 },
  },
  dualCortex: {
    nodes: [
      { id: 'n0', glyph: 'trigger', nx: 0.08, ny: 0.42, radius: 6.2 },
      { id: 'n1', glyph: 'hub', nx: 0.29, ny: 0.46, radius: 8.6 },
      { id: 'n2', glyph: 'relay', nx: 0.46, ny: -0.04, radius: 4.9 },
      { id: 'n3', glyph: 'relay', nx: 0.48, ny: 0.78, radius: 4.9 },
      { id: 'n4', glyph: 'hub', nx: 0.7, ny: 0.46, radius: 8.8 },
      { id: 'n5', glyph: 'router', nx: 0.52, ny: 0.44, radius: 6.0 },
      { id: 'n6', glyph: 'relay', nx: 0.82, ny: 0.16, radius: 4.8 },
      { id: 'n7', glyph: 'sink', nx: 0.92, ny: 0.56, radius: 6.4 },
    ],
    edges: [
      { s: 'n0', t: 'n1', curveArch: -0.18, strandOffset: 2.8 },
      { s: 'n1', t: 'n2', curveArch: -0.35, archLiftPx: 14, strandOffset: 2.6 },
      { s: 'n1', t: 'n5', curveArch: 0.08, strandOffset: 2.4 },
      { s: 'n1', t: 'n3', curveArch: 0.32, strandOffset: 2.6 },
      { s: 'n2', t: 'n4', curveArch: 0.35, archLiftPx: 14, strandOffset: 2.6 },
      { s: 'n5', t: 'n4', curveArch: -0.08, strandOffset: 2.4 },
      { s: 'n3', t: 'n4', curveArch: -0.3, strandOffset: 2.6 },
      { s: 'n4', t: 'n6', curveArch: -0.25, strandOffset: 2.4 },
      { s: 'n6', t: 'n7', curveArch: 0.25, strandOffset: 2.2 },
      { s: 'n4', t: 'n7', curveArch: 0.2, strandOffset: 2.6 },
    ],
    faultEdge: ['n5', 'n4'],
    bypassEdge: { s: 'n1', t: 'n4', curveArch: -0.45, archLiftPx: 28, strandOffset: 3.2 },
  },
  crownPipeline: {
    nodes: [
      { id: 'n0', glyph: 'trigger', nx: 0.07, ny: 0.66, radius: 6.0 },
      { id: 'n1', glyph: 'relay', nx: 0.21, ny: 0.28, radius: 4.8 },
      { id: 'n2', glyph: 'router', nx: 0.35, ny: 0.68, radius: 6.4 },
      { id: 'n3', glyph: 'hub', nx: 0.5, ny: 0.04, radius: 9.2 },
      { id: 'n4', glyph: 'relay', nx: 0.64, ny: 0.68, radius: 5.0 },
      { id: 'n5', glyph: 'router', nx: 0.78, ny: 0.26, radius: 6.2 },
      { id: 'n6', glyph: 'sink', nx: 0.93, ny: 0.62, radius: 6.4 },
    ],
    edges: [
      { s: 'n0', t: 'n1', curveArch: -0.28, strandOffset: 2.8 },
      { s: 'n0', t: 'n2', curveArch: 0.2, strandOffset: 2.4 },
      { s: 'n1', t: 'n3', curveArch: -0.32, archLiftPx: 14, strandOffset: 3.0 },
      { s: 'n2', t: 'n3', curveArch: -0.18, strandOffset: 2.4 },
      { s: 'n2', t: 'n4', curveArch: 0.26, strandOffset: 2.6 },
      { s: 'n3', t: 'n5', curveArch: 0.32, archLiftPx: 14, strandOffset: 3.0 },
      { s: 'n3', t: 'n4', curveArch: 0.16, strandOffset: 2.4 },
      { s: 'n4', t: 'n6', curveArch: 0.22, strandOffset: 2.6 },
      { s: 'n5', t: 'n6', curveArch: -0.26, strandOffset: 2.6 },
    ],
    faultEdge: ['n2', 'n4'],
    bypassEdge: { s: 'n1', t: 'n5', curveArch: -0.52, archLiftPx: 26, strandOffset: 3.2 },
  },
  switchMatrix: {
    nodes: [
      { id: 'n0', glyph: 'trigger', nx: 0.08, ny: 0.5, radius: 6.2 },
      { id: 'n1', glyph: 'router', nx: 0.25, ny: 0.22, radius: 6.0 },
      { id: 'n2', glyph: 'router', nx: 0.25, ny: 0.78, radius: 6.0 },
      { id: 'n3', glyph: 'hub', nx: 0.49, ny: 0.5, radius: 9.2 },
      { id: 'n4', glyph: 'relay', nx: 0.67, ny: 0.08, radius: 4.9 },
      { id: 'n5', glyph: 'relay', nx: 0.68, ny: 0.8, radius: 4.9 },
      { id: 'n6', glyph: 'relay', nx: 0.8, ny: 0.44, radius: 4.8 },
      { id: 'n7', glyph: 'sink', nx: 0.92, ny: 0.48, radius: 6.4 },
    ],
    edges: [
      { s: 'n0', t: 'n1', curveArch: -0.26, strandOffset: 2.8 },
      { s: 'n0', t: 'n2', curveArch: 0.26, strandOffset: 2.8 },
      { s: 'n1', t: 'n3', curveArch: 0.22, strandOffset: 2.8 },
      { s: 'n2', t: 'n3', curveArch: -0.22, strandOffset: 2.8 },
      { s: 'n1', t: 'n4', curveArch: -0.34, archLiftPx: 14, strandOffset: 2.4 },
      { s: 'n3', t: 'n4', curveArch: -0.2, strandOffset: 2.6 },
      { s: 'n3', t: 'n5', curveArch: 0.22, strandOffset: 2.6 },
      { s: 'n3', t: 'n6', curveArch: -0.06, strandOffset: 2.4 },
      { s: 'n4', t: 'n7', curveArch: 0.3, strandOffset: 2.6 },
      { s: 'n5', t: 'n7', curveArch: -0.3, strandOffset: 2.4 },
      { s: 'n6', t: 'n7', curveArch: 0.08, strandOffset: 2.4 },
    ],
    faultEdge: ['n3', 'n6'],
    bypassEdge: { s: 'n2', t: 'n7', curveArch: 0.46, archLiftPx: -12, strandOffset: 3.0 },
  },
};

const LAYOUT_KEYS = Object.keys(LAYOUTS) as GraphLayoutId[];

const PHASE_DURATIONS: Record<CircuitPhase, [number, number]> = {
  build: [3.2, 3.8],
  flow: [7.5, 9.5],
  reroute: [6.8, 8.2],
  sync: [3.4, 4.2],
  morph: [2.6, 3.2],
};

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function makeId(prefix: string, c: { n: number }): string {
  c.n += 1;
  return `${prefix}_${c.n}`;
}

export class AxozCircuitSimulation {
  private width = 340;
  private height = 132;
  private composerRect: ComposerOverlayRect = { x: 0, y: 28, w: 340, h: 104, radius: 16 };
  private idCounter = { n: 0 };

  private layoutId: GraphLayoutId = 'branchCascade';
  private phase: CircuitPhase = 'build';
  private phaseTime = 0;
  private phaseDuration = 3.5;

  private globalAlpha = 0;
  private targetAlpha = 0;
  private time = 0;
  private pulseTimer = 0.6;
  private rimSweep = 0;
  private glassWave = -1;
  private rimKind: CircuitSnapshot['rimKind'] = 'neutral';
  private faultTriggered = false;
  private bypassSpawned = false;
  private hoveredNodeId: string | null = null;
  private hoverPulseCooldown = 0;

  private nodes: CircuitNode[] = [];
  private edges: AxonEdge[] = [];
  private pulses: ActionPulse[] = [];
  private rings: SynapseRing[] = [];

  constructor() {
    this.loadLayout(this.pickLayout(), true);
  }

  public setDimensions(width: number, height: number, composerRect: ComposerOverlayRect): void {
    this.width = Math.max(200, width);
    this.height = Math.max(100, height);
    this.composerRect = composerRect;
    this.syncNodePixels();
  }

  public setActive(active: boolean): void {
    const wasHidden = this.globalAlpha < 0.04;
    this.targetAlpha = active ? 1 : 0;
    if (active && wasHidden) {
      this.layoutId = this.pickLayout(this.layoutId);
      this.phase = 'build';
      this.phaseTime = 0;
      this.phaseDuration = rand(...PHASE_DURATIONS.build);
      this.loadLayout(this.layoutId, true);
      this.glassWave = 0;
    }
  }

  public isSettledHidden(): boolean {
    return this.targetAlpha === 0 && this.globalAlpha < 0.008;
  }

  public getSnapshot(pointer: PointerState): CircuitSnapshot {
    return {
      phase: this.phase,
      phaseTime: this.phaseTime,
      layoutId: this.layoutId,
      globalAlpha: this.globalAlpha,
      time: this.time,
      nodes: this.nodes,
      edges: this.edges,
      pulses: this.pulses,
      rings: this.rings,
      composerRect: this.composerRect,
      width: this.width,
      height: this.height,
      rimSweep: this.rimSweep,
      glassWave: this.glassWave,
      rimKind: this.rimKind,
      pointerX: pointer.x,
      pointerY: pointer.y,
      pointerActive: pointer.active && this.time - pointer.lastMoveAt < 2.2,
      hoveredNodeId: this.hoveredNodeId,
    };
  }

  private pickLayout(exclude?: GraphLayoutId): GraphLayoutId {
    const pool = exclude ? LAYOUT_KEYS.filter((k) => k !== exclude) : LAYOUT_KEYS;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  private syncNodePixels(): void {
    const r = this.composerRect;
    for (const n of this.nodes) {
      n.x = r.x + n.nx * r.w;
      n.y = r.y + n.ny * r.h;
    }
  }

  private loadLayout(id: GraphLayoutId, fresh: boolean): void {
    this.layoutId = id;
    const def = LAYOUTS[id];
    this.faultTriggered = false;
    this.bypassSpawned = false;
    this.rimKind = 'neutral';
    this.pulses = [];
    this.edges = [];

    if (fresh || this.nodes.length === 0) {
      this.nodes = def.nodes.map((spec, idx) => ({
        id: spec.id,
        glyph: spec.glyph,
        nx: spec.nx,
        ny: spec.ny,
        targetNx: spec.nx,
        targetNy: spec.ny,
        x: this.composerRect.x + spec.nx * this.composerRect.w,
        y: this.composerRect.y + spec.ny * this.composerRect.h,
        radius: spec.radius,
        life: 0,
        appearDelay: idx * 0.14,
        energy: spec.glyph === 'hub' ? 0.35 : 0.08,
        fault: 0,
        healed: 0,
        rot: rand(0, Math.PI * 2),
        vaneAngle: 0,
        targetVaneAngle: -0.45,
        seed: Math.random(),
      }));
    } else {
      // Smoothly morph existing nodes to the next layout without jarring cuts!
      const next: CircuitNode[] = [];
      def.nodes.forEach((spec, idx) => {
        const prev = this.nodes[idx];
        if (prev) {
          prev.id = spec.id;
          prev.glyph = spec.glyph;
          prev.targetNx = spec.nx;
          prev.targetNy = spec.ny;
          prev.radius = spec.radius;
          prev.fault = 0;
          prev.healed = 0;
          prev.appearDelay = 0;
          next.push(prev);
        } else {
          next.push({
            id: spec.id,
            glyph: spec.glyph,
            nx: spec.nx,
            ny: spec.ny,
            targetNx: spec.nx,
            targetNy: spec.ny,
            x: this.composerRect.x + spec.nx * this.composerRect.w,
            y: this.composerRect.y + spec.ny * this.composerRect.h,
            radius: spec.radius,
            life: 0,
            appearDelay: 0.15,
            energy: 0.1,
            fault: 0,
            healed: 0,
            rot: rand(0, Math.PI * 2),
            vaneAngle: 0,
            targetVaneAngle: 0.45,
            seed: Math.random(),
          });
        }
      });
      this.nodes = next;
    }

    def.edges.forEach((e, idx) => {
      this.edges.push({
        id: makeId('ax', this.idCounter),
        sourceId: e.s,
        targetId: e.t,
        state: 'growing',
        progress: 0,
        alpha: 0,
        curveArch: e.curveArch ?? 0,
        archLiftPx: e.archLiftPx ?? 0,
        activity: 0,
        isBypass: false,
        growDelay: 0.2 + idx * 0.16,
        strandOffset: e.strandOffset ?? 2.6,
        faultPos: 0.5,
      });
    });

    this.syncNodePixels();
  }

  private getNode(id: string): CircuitNode | undefined {
    return this.nodes.find((n) => n.id === id);
  }

  private spawnRing(
    x: number,
    y: number,
    maxRadius: number,
    kind: SynapseRing['kind'],
    lineWidth = 1.0
  ): void {
    if (this.rings.length > 22) this.rings.shift();
    this.rings.push({
      x,
      y,
      radius: 2,
      maxRadius,
      alpha: kind === 'hub' ? 0.65 : kind === 'fault' ? 0.72 : 0.54,
      kind,
      lineWidth,
    });
  }

  private firePulse(fromNodeId?: string, kind: ActionPulse['kind'] = 'signal'): void {
    const startNode =
      (fromNodeId ? this.getNode(fromNodeId) : this.nodes.find((n) => n.glyph === 'trigger')) ??
      this.nodes[0];
    if (!startNode) return;

    const outgoing = this.edges.filter(
      (e) => e.sourceId === startNode.id && (e.state === 'active' || e.state === 'bypass')
    );
    if (outgoing.length === 0) return;

    const chosen =
      kind === 'heal'
        ? outgoing.find((e) => e.isBypass) ?? outgoing[0]
        : outgoing[Math.floor(Math.random() * outgoing.length)];
    if (!chosen) return;

    if (startNode.glyph === 'router') {
      startNode.targetVaneAngle = Math.random() < 0.5 ? -0.52 : 0.52;
    }

    startNode.energy = Math.min(1, startNode.energy + 0.58);
    chosen.activity = Math.min(1, chosen.activity + 0.55);

    this.pulses.push({
      id: makeId('ap', this.idCounter),
      edgeId: chosen.id,
      t: 0,
      speed: kind === 'heal' ? rand(0.95, 1.2) : kind === 'probe' ? 1.35 : rand(0.78, 1.08),
      kind,
      tail: kind === 'heal' ? 0.34 : 0.26,
      hopsLeft: 5,
      visited: [startNode.id],
    });
  }

  private fireSyncWave(): void {
    this.glassWave = 0;
    this.rimKind = 'accent';
    for (const e of this.edges) {
      if (e.state === 'active' || e.state === 'bypass') {
        e.activity = 0.85;
        this.pulses.push({
          id: makeId('sp', this.idCounter),
          edgeId: e.id,
          t: 0,
          speed: rand(1.05, 1.35),
          kind: e.isBypass ? 'heal' : 'platinum',
          hopsLeft: 0,
          visited: [e.sourceId],
          tail: 0.32,
        });
      }
    }
    const hub = this.nodes.find((n) => n.glyph === 'hub');
    if (hub) {
      hub.energy = 1;
      this.spawnRing(hub.x, hub.y, 34, 'hub', 1.2);
    }
  }

  private advancePhase(): void {
    this.phaseTime = 0;
    if (this.phase === 'build') {
      this.phase = 'flow';
      this.phaseDuration = rand(...PHASE_DURATIONS.flow);
      for (const e of this.edges) {
        if (e.state === 'growing') {
          e.state = 'active';
          e.progress = 1;
          e.alpha = 1;
        }
      }
      this.firePulse(undefined, 'platinum');
      this.pulseTimer = 0.9;
    } else if (this.phase === 'flow') {
      this.phase = 'reroute';
      this.phaseDuration = rand(...PHASE_DURATIONS.reroute);
      this.faultTriggered = false;
      this.bypassSpawned = false;
    } else if (this.phase === 'reroute') {
      this.phase = 'sync';
      this.phaseDuration = rand(...PHASE_DURATIONS.sync);
      this.fireSyncWave();
    } else if (this.phase === 'sync') {
      this.phase = 'morph';
      this.phaseDuration = rand(...PHASE_DURATIONS.morph);
      this.rimKind = 'neutral';
      for (const e of this.edges) {
        e.state = 'fading';
      }
    } else {
      const next = this.pickLayout(this.layoutId);
      this.phase = 'build';
      this.phaseDuration = rand(...PHASE_DURATIONS.build);
      this.loadLayout(next, false);
      this.glassWave = 0;
    }
  }

  public step(rawDt: number, pointer: PointerState): void {
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.time += dt;

    // Smooth frost + circuit fade
    const fadeSpeed = this.targetAlpha > this.globalAlpha ? 2.8 : 5.0;
    this.globalAlpha += (this.targetAlpha - this.globalAlpha) * Math.min(1, dt * fadeSpeed);
    if (this.targetAlpha === 0 && this.globalAlpha < 0.008) {
      this.globalAlpha = 0;
      return;
    }

    // Slow silky border shimmer travelling perpetually around composer rim
    this.rimSweep = (this.rimSweep + dt * 0.14) % 1;
    if (this.glassWave >= 0) {
      this.glassWave += dt * 0.65;
      if (this.glassWave > 1.25) this.glassWave = -1;
    }

    this.phaseTime += dt;
    if (this.phaseTime >= this.phaseDuration) {
      this.advancePhase();
    }

    // Smoothly interpolate node positions, aperture materialization, rotations & glows
    const pointerActive = pointer.active && this.time - pointer.lastMoveAt < 2.2;
    let nearestId: string | null = null;
    let nearestDist = 42;

    for (const n of this.nodes) {
      if (n.appearDelay > 0) {
        n.appearDelay = Math.max(0, n.appearDelay - dt);
      } else {
        n.life = Math.min(1, n.life + dt * 2.4);
      }

      n.nx += (n.targetNx - n.nx) * Math.min(1, dt * 3.1);
      n.ny += (n.targetNy - n.ny) * Math.min(1, dt * 3.1);
      n.rot += dt * (n.glyph === 'hub' ? 0.42 : n.glyph === 'router' ? 0.18 : 0.25);
      n.vaneAngle += (n.targetVaneAngle - n.vaneAngle) * Math.min(1, dt * 6.5);

      const baseEnergy = n.glyph === 'hub' ? 0.22 : 0.05;
      n.energy += (baseEnergy - n.energy) * Math.min(1, dt * 1.9);
      if (this.phase !== 'reroute') {
        n.fault = Math.max(0, n.fault - dt * 0.9);
      }
      n.healed = Math.max(0, n.healed - dt * 0.42);

      if (pointerActive && n.life > 0.5) {
        const d = Math.hypot(pointer.x - n.x, pointer.y - n.y);
        if (d < nearestDist) {
          nearestDist = d;
          nearestId = n.id;
        }
      }
    }
    this.syncNodePixels();

    // Gentle cursor-triggered exploratory pulse
    this.hoveredNodeId = nearestId;
    this.hoverPulseCooldown = Math.max(0, this.hoverPulseCooldown - dt);
    if (nearestId && this.hoverPulseCooldown <= 0 && (this.phase === 'flow' || this.phase === 'sync')) {
      const n = this.getNode(nearestId);
      if (n) {
        n.energy = Math.min(1, n.energy + 0.55);
        this.spawnRing(n.x, n.y, 18, 'signal', 0.85);
        this.firePulse(n.id, 'probe');
        this.hoverPulseCooldown = 1.1;
      }
    }

    // Update Axon edges
    for (const e of this.edges) {
      e.activity = Math.max(0, e.activity - dt * 0.85);
      if (e.state === 'growing') {
        if (e.growDelay > 0) {
          e.growDelay = Math.max(0, e.growDelay - dt);
        } else {
          e.alpha = Math.min(1, e.alpha + dt * 2.5);
          e.progress = Math.min(1, e.progress + dt * (e.isBypass ? 1.05 : 1.25));
          if (e.progress >= 1) {
            e.state = e.isBypass ? 'bypass' : 'active';
            const tgt = this.getNode(e.targetId);
            if (tgt) {
              tgt.energy = Math.min(1, tgt.energy + 0.42);
              this.spawnRing(tgt.x, tgt.y, 14, e.isBypass ? 'heal' : 'lock', 0.85);
            }
          }
        }
      } else if (e.state === 'fading') {
        e.alpha = Math.max(0, e.alpha - dt * 1.9);
      } else if (e.state === 'faulted') {
        e.alpha = Math.min(0.85, e.alpha + dt);
      } else {
        e.alpha = Math.min(1, e.alpha + dt * 2.0);
      }
    }
    this.edges = this.edges.filter((e) => !(e.state === 'fading' && e.alpha <= 0.02));

    // Act-specific choreography
    if (this.phase === 'flow') {
      this.pulseTimer -= dt;
      if (this.pulseTimer <= 0) {
        this.firePulse(undefined, Math.random() < 0.45 ? 'platinum' : 'signal');
        this.pulseTimer = rand(1.05, 1.75);
      }
    } else if (this.phase === 'reroute') {
      const def = LAYOUTS[this.layoutId];
      // Step 1: induce subtle telemetry fault on one branch
      if (!this.faultTriggered && this.phaseTime > 0.6) {
        this.faultTriggered = true;
        this.rimKind = 'fault';
        const [fs, ft] = def.faultEdge;
        const target = this.edges.find((e) => e.sourceId === fs && e.targetId === ft);
        if (target) {
          target.state = 'faulted';
          target.activity = 0;
          const sn = this.getNode(fs);
          const tn = this.getNode(ft);
          if (sn && tn) {
            sn.fault = 0.65;
            tn.fault = 0.55;
            this.spawnRing((sn.x + tn.x) * 0.5, (sn.y + tn.y) * 0.5, 22, 'fault', 1.15);
          }
        }
      }

      // Step 2: network self-heals by sprouting a smooth arched bypass axon above the composer!
      if (this.faultTriggered && !this.bypassSpawned && this.phaseTime > 2.2) {
        this.bypassSpawned = true;
        this.rimKind = 'heal';
        const b = def.bypassEdge;
        this.edges.push({
          id: makeId('byp', this.idCounter),
          sourceId: b.s,
          targetId: b.t,
          state: 'growing',
          progress: 0,
          alpha: 0.2,
          curveArch: b.curveArch ?? -0.5,
          archLiftPx: b.archLiftPx ?? 24,
          activity: 0.8,
          isBypass: true,
          growDelay: 0,
          strandOffset: b.strandOffset ?? 3.2,
          faultPos: 0.5,
        });
        const src = this.getNode(b.s);
        if (src) {
          src.healed = 1;
          src.fault = 0;
        }
      }

      // Step 3: send calm emerald-platinum recovery pulses through the new bypass!
      if (this.bypassSpawned && this.phaseTime > 3.2) {
        this.pulseTimer -= dt;
        if (this.pulseTimer <= 0) {
          const bypass = this.edges.find((e) => e.isBypass && e.state === 'bypass');
          if (bypass) {
            this.firePulse(bypass.sourceId, 'heal');
          } else {
            this.firePulse(undefined, 'signal');
          }
          this.pulseTimer = rand(1.15, 1.65);
        }
      }
    }

    // Advance Action Pulses along exact Bezier curves with branching & cognitive pauses
    const nextPulses: ActionPulse[] = [];
    for (const p of this.pulses) {
      const edge = this.edges.find((e) => e.id === p.edgeId);
      if (!edge || edge.state === 'fading' || edge.state === 'faulted') continue;

      p.t += p.speed * dt;
      edge.activity = Math.max(edge.activity, 0.72);
      if (p.t < 1) {
        nextPulses.push(p);
        continue;
      }

      // Arrived at target node!
      const dest = this.getNode(edge.targetId);
      if (!dest) continue;

      dest.energy = Math.min(1, dest.energy + 0.82);
      if (p.kind === 'heal') dest.healed = Math.min(1, dest.healed + 0.9);
      this.spawnRing(
        dest.x,
        dest.y,
        dest.glyph === 'hub' ? 28 : dest.glyph === 'sink' ? 22 : 14,
        p.kind === 'heal' ? 'heal' : dest.glyph === 'hub' ? 'hub' : 'signal',
        dest.glyph === 'hub' ? 1.15 : 0.85
      );

      if (dest.glyph === 'router') {
        dest.targetVaneAngle = Math.random() < 0.5 ? -0.55 : 0.55;
      }

      if (p.hopsLeft > 0) {
        const outs = this.edges.filter(
          (e) =>
            e.sourceId === dest.id &&
            (e.state === 'active' || e.state === 'bypass') &&
            !p.visited.includes(e.targetId)
        );
        if (outs.length > 0) {
          // Core hubs broadcast in parallel across up to 2 downstream fibers; routers pick 1 clean branch
          const fan = dest.glyph === 'hub' ? Math.min(2, outs.length) : 1;
          const shuffled = [...outs].sort(() => Math.random() - 0.5);
          for (let i = 0; i < fan; i += 1) {
            const nxt = shuffled[i];
            nextPulses.push({
              id: makeId('ap', this.idCounter),
              edgeId: nxt.id,
              t: 0,
              speed: p.speed * rand(0.95, 1.06),
              kind: nxt.isBypass ? 'heal' : p.kind === 'probe' ? 'signal' : p.kind,
              tail: p.tail,
              hopsLeft: p.hopsLeft - 1,
              visited: [...p.visited, dest.id],
            });
          }
        }
      }
    }
    this.pulses = nextPulses.slice(-18);

    // Update concentric synapse ripples
    this.rings = this.rings.filter((r) => {
      r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 4.2) + dt * 9;
      r.alpha -= dt * (r.kind === 'fault' ? 0.65 : 0.78);
      return r.alpha > 0.015 && r.radius < r.maxRadius + 6;
    });
  }
}
