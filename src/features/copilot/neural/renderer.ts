import { mixRgb, rgba } from './palette';
import type {
  ActionPulse,
  AxonEdge,
  CircuitNode,
  CircuitSnapshot,
  IsoPalette,
} from './types';

interface CubicPts {
  x0: number;
  y0: number;
  c1x: number;
  c1y: number;
  c2x: number;
  c2y: number;
  x1: number;
  y1: number;
}

function getEdgeCubic(a: CircuitNode, b: CircuitNode, edge: AxonEdge): CubicPts {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.max(1, Math.hypot(dx, dy));
  // Smooth horizontal-biased automation wire handles + subtle organic neural arch
  const handleLen = Math.max(24, Math.min(72, Math.abs(dx) * 0.44 + dist * 0.12));
  const nx = -dy / dist;
  const ny = dx / dist;
  const arch = edge.curveArch * Math.min(28, dist * 0.24);
  const lift = edge.archLiftPx;

  return {
    x0: a.x,
    y0: a.y,
    c1x: a.x + handleLen * Math.sign(dx || 1) + nx * arch * 0.65,
    c1y: a.y + ny * arch * 0.65 - lift * 0.85,
    c2x: b.x - handleLen * Math.sign(dx || 1) + nx * arch * 0.65,
    c2y: b.y + ny * arch * 0.65 - lift * 0.85,
    x1: b.x,
    y1: b.y,
  };
}

function cubicPoint(c: CubicPts, t: number): { x: number; y: number } {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return {
    x: mt2 * mt * c.x0 + 3 * mt2 * t * c.c1x + 3 * mt * t2 * c.c2x + t2 * t * c.x1,
    y: mt2 * mt * c.y0 + 3 * mt2 * t * c.c1y + 3 * mt * t2 * c.c2y + t2 * t * c.y1,
  };
}

function cubicTangent(c: CubicPts, t: number): { nx: number; ny: number } {
  const mt = 1 - t;
  const dx =
    3 * mt * mt * (c.c1x - c.x0) +
    6 * mt * t * (c.c2x - c.c1x) +
    3 * t * t * (c.x1 - c.c2x);
  const dy =
    3 * mt * mt * (c.c1y - c.y0) +
    6 * mt * t * (c.c2y - c.c1y) +
    3 * t * t * (c.y1 - c.c2y);
  const len = Math.max(0.001, Math.hypot(dx, dy));
  return { nx: -dy / len, ny: dx / len };
}

function traceCubicPartial(
  ctx: CanvasRenderingContext2D,
  c: CubicPts,
  tStart: number,
  tEnd: number,
  offset = 0,
  steps = 22
): void {
  const a = Math.max(0, Math.min(1, tStart));
  const b = Math.max(0, Math.min(1, tEnd));
  if (b - a < 0.002) return;

  ctx.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const t = a + ((b - a) * i) / steps;
    const p = cubicPoint(c, t);
    let px = p.x;
    let py = p.y;
    if (offset !== 0) {
      // Taper offset smoothly toward endpoints so harmonic strands merge cleanly into node sockets!
      const taper = Math.sin(t * Math.PI);
      const n = cubicTangent(c, t);
      px += n.nx * offset * taper;
      py += n.ny * offset * taper;
    }
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
}

function drawBloom(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: [number, number, number],
  alpha: number,
  radius: number
): void {
  const g = ctx.createRadialGradient(x, y, 0.2, x, y, radius);
  g.addColorStop(0, rgba([255, 255, 255], Math.min(1, alpha * 0.94)));
  g.addColorStop(0.32, rgba(color, alpha * 0.58));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawAxonEdge(
  ctx: CanvasRenderingContext2D,
  edge: AxonEdge,
  a: CircuitNode,
  b: CircuitNode,
  palette: IsoPalette,
  masterAlpha: number,
  isHighlighted: boolean,
  time: number
): void {
  const alpha = edge.alpha * masterAlpha * Math.min(a.life, b.life);
  if (alpha < 0.02) return;

  const cubic = getEdgeCubic(a, b, edge);
  const tEnd = edge.state === 'growing' ? edge.progress : 1;

  // Color hierarchy: restrained slate-silver dormant → crisp luminous teal/platinum active → jade bypass → muted amber fault
  let rgb: [number, number, number] = mixRgb(palette.edgeHighlightRgb, palette.fissureRgb, 0.45);
  if (edge.state === 'faulted') {
    rgb = palette.rogueBrightRgb;
  } else if (edge.isBypass) {
    rgb = mixRgb(palette.healRgb, [245, 255, 252], 0.3);
  } else if (edge.activity > 0.08 || isHighlighted) {
    const boost = Math.min(1, Math.max(edge.activity, isHighlighted ? 0.65 : 0));
    rgb = mixRgb(rgb, palette.accentBrightRgb, boost * 0.78);
  }

  const baseAlpha =
    edge.state === 'faulted'
      ? 0.58
      : edge.isBypass
      ? 0.72
      : 0.28 + edge.activity * 0.48 + (isHighlighted ? 0.28 : 0);

  ctx.save();

  // 1. Delicate parallel ghost harmonic strand (gives signature multi-fiber Axon depth)
  if (edge.state !== 'faulted') {
    traceCubicPartial(ctx, cubic, 0, tEnd, edge.strandOffset, 20);
    ctx.strokeStyle = rgba(rgb, alpha * baseAlpha * 0.34);
    ctx.lineWidth = 0.65;
    ctx.stroke();

    traceCubicPartial(ctx, cubic, 0, tEnd, -edge.strandOffset * 0.7, 20);
    ctx.strokeStyle = rgba(rgb, alpha * baseAlpha * 0.18);
    ctx.lineWidth = 0.5;
    ctx.stroke();
  }

  // 2. Crisp soft outer optical aura on active/bypass fibers
  if (edge.activity > 0.15 || edge.isBypass || isHighlighted) {
    traceCubicPartial(ctx, cubic, 0, tEnd, 0, 22);
    ctx.strokeStyle = rgba(
      edge.isBypass ? palette.healRgb : palette.accentBrightRgb,
      alpha * (edge.isBypass ? 0.22 : edge.activity * 0.24 + (isHighlighted ? 0.12 : 0))
    );
    ctx.lineWidth = edge.isBypass ? 3.8 : 3.2;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // 3. Primary precision optical axon centerline
  traceCubicPartial(ctx, cubic, 0, tEnd, 0, 24);
  if (edge.state === 'faulted') {
    ctx.setLineDash([4, 4]);
    ctx.lineDashOffset = -time * 12;
  } else if (edge.isBypass && edge.state === 'growing') {
    ctx.setLineDash([5, 3]);
    ctx.lineDashOffset = -time * 18;
  }
  ctx.strokeStyle = rgba(
    edge.isBypass || edge.activity > 0.45 ? mixRgb(rgb, [255, 255, 255], 0.35) : rgb,
    alpha * baseAlpha
  );
  ctx.lineWidth = edge.isBypass ? 1.3 : isHighlighted ? 1.25 : 1.0;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.setLineDash([]);

  // 4. Precision growing tip light spark
  if (edge.state === 'growing' && tEnd > 0.03 && tEnd < 0.99) {
    const tip = cubicPoint(cubic, tEnd);
    drawBloom(ctx, tip.x, tip.y, edge.isBypass ? palette.healRgb : palette.accentBrightRgb, alpha * 0.95, 5.2);
  }

  // 5. Restrained micro fault diamond indicator on impaired branch
  if (edge.state === 'faulted') {
    const mid = cubicPoint(cubic, 0.5);
    const blink = 0.55 + Math.sin(time * 5.2) * 0.35;
    ctx.save();
    ctx.translate(mid.x, mid.y);
    ctx.fillStyle = rgba(palette.isLight ? [255, 255, 255] : [24, 18, 18], alpha * 0.9);
    ctx.strokeStyle = rgba(palette.rogueBrightRgb, alpha * blink);
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(4, 0);
    ctx.lineTo(0, 4);
    ctx.lineTo(-4, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawActionPulse(
  ctx: CanvasRenderingContext2D,
  pulse: ActionPulse,
  edge: AxonEdge,
  a: CircuitNode,
  b: CircuitNode,
  palette: IsoPalette,
  masterAlpha: number
): void {
  const cubic = getEdgeCubic(a, b, edge);
  const col: [number, number, number] =
    pulse.kind === 'heal'
      ? palette.healRgb
      : pulse.kind === 'platinum'
      ? [248, 252, 255]
      : palette.accentBrightRgb;

  const segs = 8;
  for (let i = 0; i < segs; i += 1) {
    const f0 = i / segs;
    const f1 = (i + 1) / segs;
    const t0 = Math.max(0, pulse.t - pulse.tail * f1);
    const t1 = Math.max(0, pulse.t - pulse.tail * f0);
    if (t1 - t0 < 0.002) continue;
    traceCubicPartial(ctx, cubic, t0, t1, 0, 3);
    const fade = (1 - f0) * (1 - f0 * 0.35) * masterAlpha;
    ctx.strokeStyle = rgba(i < 2 ? [255, 255, 255] : col, fade * 0.92);
    ctx.lineWidth = (pulse.kind === 'platinum' ? 2.2 : 1.95) * (1 - f0 * 0.65);
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  const head = cubicPoint(cubic, Math.max(0, Math.min(1, pulse.t)));
  drawBloom(ctx, head.x, head.y, col, masterAlpha * 0.95, 6.4);
}

function drawNodeGlyph(
  ctx: CanvasRenderingContext2D,
  n: CircuitNode,
  palette: IsoPalette,
  masterAlpha: number,
  isHovered: boolean
): void {
  const effAlpha = n.life * masterAlpha;
  if (effAlpha < 0.02) return;

  const s = 0.55 + n.life * 0.45 + (isHovered ? 0.14 : 0);
  const r = n.radius * s;
  const fillBg = rgba(palette.isLight ? [255, 255, 255] : [18, 20, 24], 0.92 * effAlpha);

  let accent: [number, number, number] = palette.accentBrightRgb;
  if (n.fault > 0.25) accent = palette.rogueBrightRgb;
  else if (n.healed > 0.22) accent = palette.healRgb;

  const wireRgb = mixRgb(palette.edgeHighlightRgb, accent, Math.min(1, n.energy * 0.8 + (isHovered ? 0.5 : 0)));
  const strokeMain = rgba(wireRgb, (0.68 + n.energy * 0.32) * effAlpha);

  ctx.save();
  ctx.translate(n.x, n.y);

  // Subtle ambient halo on excited / hub nodes
  if (n.energy > 0.2 || n.glyph === 'hub' || isHovered || n.healed > 0.2) {
    const hRad = r * (n.glyph === 'hub' ? 2.9 : 2.5);
    const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, hRad);
    g.addColorStop(0, rgba(accent, (0.14 + n.energy * 0.26 + (isHovered ? 0.12 : 0)) * effAlpha));
    g.addColorStop(1, rgba(accent, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, hRad, 0, Math.PI * 2);
    ctx.fill();
  }

  if (n.glyph === 'hub') {
    // 1. Slow counter-rotating precision reticle arcs
    ctx.save();
    ctx.rotate(n.rot);
    ctx.strokeStyle = rgba(accent, (0.4 + n.energy * 0.42) * effAlpha);
    ctx.lineWidth = 0.85;
    for (let i = 0; i < 3; i += 1) {
      const a0 = (i * Math.PI * 2) / 3 + 0.24;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.44, a0, a0 + 1.05);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Crisp double concentric aperture
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = fillBg;
    ctx.fill();
    ctx.strokeStyle = strokeMain;
    ctx.lineWidth = 1.15;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(accent, (0.55 + n.energy * 0.42) * effAlpha);
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // 3. Hairline cross ticks
    ctx.strokeStyle = rgba(palette.edgeHighlightRgb, 0.35 * effAlpha);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-r * 1.18, 0);
    ctx.lineTo(-r * 0.82, 0);
    ctx.moveTo(r * 0.82, 0);
    ctx.lineTo(r * 1.18, 0);
    ctx.moveTo(0, -r * 1.18);
    ctx.lineTo(0, -r * 0.82);
    ctx.moveTo(0, r * 0.82);
    ctx.lineTo(0, r * 1.18);
    ctx.stroke();

    // Luminous focal core
    ctx.fillStyle = rgba(mixRgb(accent, [255, 255, 255], 0.42 + n.energy * 0.4), (0.85 + n.energy * 0.15) * effAlpha);
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.8, r * 0.28), 0, Math.PI * 2);
    ctx.fill();
  } else if (n.glyph === 'trigger') {
    // Chamfered hexagon socket + directional play/trigger chevron
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI) / 3;
      const px = Math.cos(a) * r * 1.05;
      const py = Math.sin(a) * r * 1.05;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fillBg;
    ctx.fill();
    ctx.strokeStyle = strokeMain;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.strokeStyle = rgba(accent, (0.82 + n.energy * 0.18) * effAlpha);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-r * 0.22, -r * 0.34);
    ctx.lineTo(r * 0.28, 0);
    ctx.lineTo(-r * 0.22, r * 0.34);
    ctx.stroke();
  } else if (n.glyph === 'router') {
    // Precision 45° decision gate diamond with live rotating internal branch vane!
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.08);
    ctx.lineTo(r * 1.08, 0);
    ctx.lineTo(0, r * 1.08);
    ctx.lineTo(-r * 1.08, 0);
    ctx.closePath();
    ctx.fillStyle = fillBg;
    ctx.fill();
    ctx.strokeStyle = strokeMain;
    ctx.lineWidth = 1.05;
    ctx.stroke();

    ctx.save();
    ctx.rotate(n.vaneAngle);
    ctx.strokeStyle = rgba(accent, (0.8 + n.energy * 0.2) * effAlpha);
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, 0);
    ctx.lineTo(r * 0.48, 0);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = rgba([255, 255, 255], 0.9 * effAlpha);
    ctx.beginPath();
    ctx.arc(0, 0, 1.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (n.glyph === 'sink') {
    // Slotted precision output beacon ring
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = fillBg;
    ctx.fill();
    ctx.strokeStyle = strokeMain;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.strokeStyle = rgba(accent, (0.72 + n.energy * 0.28) * effAlpha);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, -Math.PI * 0.35, Math.PI * 1.35);
    ctx.stroke();

    ctx.fillStyle = rgba(mixRgb(accent, [255, 255, 255], 0.5), (0.8 + n.energy * 0.2) * effAlpha);
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.5, r * 0.26), 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Minimalist Swiss optical coupler relay
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = fillBg;
    ctx.fill();
    ctx.strokeStyle = strokeMain;
    ctx.lineWidth = 1.0;
    ctx.stroke();

    ctx.fillStyle = rgba(
      mixRgb(palette.edgeHighlightRgb, accent, 0.55 + n.energy * 0.45),
      (0.76 + n.energy * 0.24) * effAlpha
    );
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.4, r * 0.34), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function renderAxozCircuit(
  ctx: CanvasRenderingContext2D,
  snap: CircuitSnapshot,
  palette: IsoPalette
): void {
  const { width, height, composerRect, nodes, edges, pulses, rings, rimSweep, glassWave } = snap;
  ctx.clearRect(0, 0, width, height);

  if (snap.globalAlpha <= 0.006) return;
  const masterAlpha = snap.globalAlpha;

  const rimColor: [number, number, number] =
    snap.rimKind === 'fault'
      ? mixRgb(palette.frostRimRgb, palette.rogueBrightRgb, 0.55)
      : snap.rimKind === 'heal'
      ? mixRgb(palette.frostRimRgb, palette.healRgb, 0.52)
      : snap.rimKind === 'accent'
      ? mixRgb(palette.frostRimRgb, palette.accentBrightRgb, 0.45)
      : palette.frostRimRgb;

  // 1. Subtle etched precision dot-matrix + glass scan sheen strictly inside the composer box
  ctx.save();
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(composerRect.x, composerRect.y, composerRect.w, composerRect.h, composerRect.radius);
    ctx.clip();
  }

  // Ultra-refined neural wafer micro dot-grid
  const step = 14;
  ctx.fillStyle = rgba(palette.edgeHighlightRgb, (palette.isLight ? 0.14 : 0.085) * masterAlpha);
  for (let gx = composerRect.x + 10; gx < composerRect.x + composerRect.w - 6; gx += step) {
    for (let gy = composerRect.y + 10; gy < composerRect.y + composerRect.h - 6; gy += step) {
      ctx.fillRect(gx, gy, 1, 1);
    }
  }

  // Soft sapphire-glass specular reflection following idle cursor gently
  if (snap.pointerActive) {
    const pg = ctx.createRadialGradient(snap.pointerX, snap.pointerY, 4, snap.pointerX, snap.pointerY, 72);
    pg.addColorStop(0, rgba(palette.accentBrightRgb, (palette.isLight ? 0.1 : 0.12) * masterAlpha));
    pg.addColorStop(1, rgba(palette.accentBrightRgb, 0));
    ctx.fillStyle = pg;
    ctx.fillRect(composerRect.x, composerRect.y, composerRect.w, composerRect.h);
  }

  // Silky diagonal photonic scan wave on boot / sync convergence
  if (glassWave >= 0 && glassWave <= 1.2) {
    const sx = composerRect.x + (glassWave - 0.15) * composerRect.w;
    const wg = ctx.createLinearGradient(sx - 56, 0, sx + 56, 0);
    wg.addColorStop(0, rgba(rimColor, 0));
    wg.addColorStop(0.5, rgba(mixRgb(rimColor, [255, 255, 255], 0.45), (palette.isLight ? 0.18 : 0.14) * masterAlpha));
    wg.addColorStop(1, rgba(rimColor, 0));
    ctx.fillStyle = wg;
    ctx.fillRect(composerRect.x, composerRect.y, composerRect.w, composerRect.h);
  }
  ctx.restore();

  // 2. Crisp frosted border halo + silent travelling optical shimmer arc around the composer box
  ctx.save();
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(composerRect.x + 0.5, composerRect.y + 0.5, composerRect.w - 1, composerRect.h - 1, composerRect.radius);
    ctx.strokeStyle = rgba(rimColor, 0.24 * masterAlpha);
    ctx.lineWidth = 3.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(composerRect.x + 0.5, composerRect.y + 0.5, composerRect.w - 1, composerRect.h - 1, composerRect.radius);
    ctx.strokeStyle = rgba(rimColor, 0.62 * masterAlpha);
    ctx.lineWidth = 1.05;
    ctx.stroke();

    // Travelling specular border bead along top edge
    const tx = composerRect.x + 16 + Math.sin(rimSweep * Math.PI * 2) * 0.5 * (composerRect.w - 32) + (composerRect.w - 32) * 0.5;
    const sg = ctx.createLinearGradient(tx - 46, composerRect.y, tx + 46, composerRect.y);
    sg.addColorStop(0, rgba([255, 255, 255], 0));
    sg.addColorStop(0.5, rgba([255, 255, 255], 0.68 * masterAlpha));
    sg.addColorStop(1, rgba([255, 255, 255], 0));
    ctx.strokeStyle = sg;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(Math.max(composerRect.x + composerRect.radius, tx - 46), composerRect.y + 0.6);
    ctx.lineTo(Math.min(composerRect.x + composerRect.w - composerRect.radius, tx + 46), composerRect.y + 0.6);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Concentric synaptic ripple waves
  for (const r of rings) {
    const col =
      r.kind === 'fault'
        ? palette.rogueBrightRgb
        : r.kind === 'heal'
        ? palette.healRgb
        : r.kind === 'hub'
        ? palette.accentBrightRgb
        : mixRgb(palette.accentBrightRgb, [255, 255, 255], 0.35);
    ctx.strokeStyle = rgba(col, r.alpha * masterAlpha);
    ctx.lineWidth = r.lineWidth;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 4. Multi-strand cubic Bezier Axon pathways (some arching gracefully above the top bezel!)
  const nodeMap = new Map<string, CircuitNode>();
  for (const n of nodes) nodeMap.set(n.id, n);

  for (const e of edges) {
    const a = nodeMap.get(e.sourceId);
    const b = nodeMap.get(e.targetId);
    if (!a || !b) continue;
    const isHi = snap.hoveredNodeId === a.id || snap.hoveredNodeId === b.id;
    drawAxonEdge(ctx, e, a, b, palette, masterAlpha, isHi, snap.time);
  }

  // 5. Optical Action Potential comet pulses gliding along the Bezier fibers
  const edgeMap = new Map<string, AxonEdge>();
  for (const e of edges) edgeMap.set(e.id, e);
  for (const p of pulses) {
    const e = edgeMap.get(p.edgeId);
    if (!e) continue;
    const a = nodeMap.get(e.sourceId);
    const b = nodeMap.get(e.targetId);
    if (!a || !b) continue;
    drawActionPulse(ctx, p, e, a, b, palette, masterAlpha);
  }

  // 6. Precision Hardware Glyph Nodes on top of fiber endpoints
  for (const n of nodes) {
    drawNodeGlyph(ctx, n, palette, masterAlpha, snap.hoveredNodeId === n.id);
  }
}
