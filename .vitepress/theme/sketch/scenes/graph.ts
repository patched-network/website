// Prerequisite graph. Every node starts locked; the root is eligible. The learner moves to an
// eligible node and attempts it; on success it's mastered, its out-edges light up, and any
// child whose prerequisites are now met ("all" or "any" of them) becomes eligible.

import { clamp, easeBack, easeInOut, hop, lerp, type Ink } from '../ink';
import type { SceneDef } from '../scene';

type State = 'locked' | 'eligible' | 'done';
interface Node {
  id: number;
  x: number;
  y: number;
  layer: number;
  parents: number[];
  state: State;
  since: number; // time of last state change, for pop/light animations
}

function build(layers: number[]): Node[] {
  const nodes: Node[] = [];
  const byLayer: number[][] = [];
  const x0 = 60,
    x1 = 590;
  layers.forEach((count, L) => {
    byLayer[L] = [];
    for (let i = 0; i < count; i++) {
      const id = nodes.length;
      const x = layers.length === 1 ? (x0 + x1) / 2 : x0 + (L / (layers.length - 1)) * (x1 - x0) + (Math.random() - 0.5) * 30;
      const y = 40 + ((i + 0.5) / count) * 290 + (Math.random() - 0.5) * 30;
      const parents: number[] = [];
      if (L > 0) {
        const prev = byLayer[L - 1];
        // nearest parent by height, plus sometimes a second one or one from two layers back
        const sorted = [...prev].sort((a, b) => Math.abs(nodes[a].y - y) - Math.abs(nodes[b].y - y));
        parents.push(sorted[0]);
        if (sorted[1] != null && Math.random() < 0.45) parents.push(sorted[1]);
        if (L > 1 && Math.random() < 0.2) parents.push(byLayer[L - 2][Math.floor(Math.random() * byLayer[L - 2].length)]);
      }
      nodes.push({ id, x, y, layer: L, parents, state: L === 0 ? 'eligible' : 'locked', since: -9 });
      byLayer[L].push(id);
    }
  });
  return nodes;
}

export const graph: SceneDef = {
  title: 'prerequisite graph',
  height: 370,
  params: [
    { key: 'success', label: 'success rate', min: 0.2, max: 1, step: 0.01, default: 0.8 },
    { key: 'all', label: 'unlock needs all prereqs (1) / any (0)', min: 0, max: 1, step: 1, default: 1 },
    { key: 'depth', label: 'layers', min: 3, max: 8, step: 1, default: 6, reset: true },
  ],
  create(p) {
    const shapes: Record<number, number[]> = {
      3: [1, 3, 3],
      4: [1, 2, 4, 3],
      5: [1, 3, 4, 4, 2],
      6: [1, 2, 3, 4, 3, 2],
      7: [1, 2, 3, 4, 4, 3, 2],
      8: [1, 2, 3, 4, 4, 4, 3, 2],
    };
    const nodes = build(shapes[p.depth] ?? shapes[6]);
    let clock = 0;
    let phase: 'choose' | 'move' | 'attempt' | 'result' | 'finale' = 'choose';
    let pt = 0;
    let at: Node = nodes[0];
    let from: [number, number] = [nodes[0].x - 40, nodes[0].y];
    let target: Node | null = null;
    let ok = true;

    const spot = (n: Node): [number, number] => [n.x - 34, n.y - 6];

    function unlock() {
      for (const n of nodes) {
        if (n.state !== 'locked' || !n.parents.length) continue;
        const done = n.parents.map((i) => nodes[i].state === 'done');
        if (p.all ? done.every(Boolean) : done.some(Boolean)) {
          n.state = 'eligible';
          n.since = clock + 0.45; // pop in after the edge has lit
        }
      }
    }

    return {
      update(dt) {
        clock += dt;
        pt += dt;
        if (phase === 'choose') {
          const el = nodes.filter((n) => n.state === 'eligible' && n.since <= clock);
          if (!el.length) {
            if (nodes.every((n) => n.state === 'done')) {
              phase = 'finale';
              pt = 0;
            }
            return;
          }
          // prefer something close by
          el.sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y));
          target = Math.random() < 0.7 ? el[0] : el[Math.floor(Math.random() * el.length)];
          from = spot(at);
          phase = 'move';
          pt = 0;
        } else if (phase === 'move' && pt > 0.6) {
          at = target!;
          phase = 'attempt';
          pt = 0;
        } else if (phase === 'attempt' && pt > 0.4) {
          ok = Math.random() < p.success;
          if (ok) {
            at.state = 'done';
            at.since = clock;
            unlock();
          }
          phase = 'result';
          pt = 0;
        } else if (phase === 'result' && pt > 0.75) {
          phase = 'choose';
          pt = 0;
        } else if (phase === 'finale' && pt > 2.2) {
          Object.assign(this, graph.create(p));
        }
      },

      draw(ink: Ink, t) {
        const P = ink.pal;
        // edges first
        for (const n of nodes) {
          for (const pi of n.parents) {
            const a = nodes[pi];
            const lit = a.state === 'done';
            const k = lit ? clamp((clock - a.since) / 0.45) : 0;
            const ax = a.x + 14,
              bx = n.x - 15;
            ink.seed(pi * 97 + n.id);
            ink.arrow(ax, a.y, bx, n.y, { color: lit && k >= 1 ? P.ink : P.faint, width: 1.4, head: 6, passes: 1 });
            if (lit && k < 1) {
              // a brand-coloured stroke racing down the edge
              ink.line(ax, a.y, lerp(ax, bx, easeInOut(k)), lerp(a.y, n.y, easeInOut(k)), { color: P.brand, width: 2.6, passes: 1 });
            }
          }
        }
        // nodes
        for (const n of nodes) {
          ink.seed(n.id * 53 + 11);
          const age = clock - n.since;
          const pop = n.state !== 'locked' && age >= 0 && age < 0.4 ? easeBack(clamp(age / 0.35)) : 1;
          const hidden = n.state === 'eligible' && age < 0;
          const state = hidden || n.state === 'locked' ? 'grey' : n.state === 'done' ? 'done' : 'hot';
          if (n.state === 'eligible' && !hidden) {
            const pulse = 0.5 + 0.5 * Math.sin(t * 4 + n.id);
            ink.circle(n.x, n.y, 24 + pulse * 3, { color: P.brand, width: 1.2, passes: 1, alpha: 0.5 + 0.4 * pulse });
          }
          ink.page(n.x, n.y, 24, 30, { state, scale: pop });
          if (n.state === 'done') ink.tick(n.x + 12, n.y - 14, 13);
        }

        // learner
        const [lx, ly] = phase === 'move' && target ? hop(from[0], from[1], ...spot(target), pt / 0.6, 40) : spot(at);
        const mood =
          phase === 'attempt' ? 'think' : phase === 'result' ? (ok ? 'happy' : 'sad') : phase === 'finale' ? 'happy' : 'neutral';
        ink.seed('learner');
        ink.learner(lx, ly, 40, { mood, t, look: 0.7 });
        if (phase === 'result' && !ok) {
          ink.seed('x');
          ink.cross(at.x + 14, at.y - 16, 13 * easeBack(clamp(pt / 0.25)));
        }
        if (phase === 'finale') {
          ink.seed('fin');
          ink.text('all mastered', 320, 352, { size: 20, color: P.good, alpha: clamp(pt / 0.4) });
        }
      },
    };
  },
};
