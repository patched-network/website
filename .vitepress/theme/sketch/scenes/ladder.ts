// Elo-style skill ladder. Items are ordered by difficulty rating along a staircase; the
// learner stands at their own rating. Each turn an item is drawn from a band around the
// learner, attempted, and both ratings move: the learner up or down by K·(result − expected),
// the item the other way by a smaller K. Items re-sort themselves as their ratings drift.

import { clamp, easeBack, easeInOut, hop, lerp, type Ink } from '../ink';
import type { SceneDef } from '../scene';

interface Item {
  id: number;
  r: number; // displayed rating
  shown: number; // animated rating, for smooth slides
  truth: number; // hidden real difficulty
}

const R0 = 500,
  R1 = 1700;
const SX = (r: number) => 50 + ((r - R0) / (R1 - R0)) * 550;
const SY = (r: number) => 300 - ((r - R0) / (R1 - R0)) * 210;
const STEP = 75; // rating per stair

export const ladder: SceneDef = {
  title: 'Elo skill ladder',
  height: 340,
  params: [
    { key: 'K', label: 'learner K', min: 4, max: 80, step: 1, default: 32 },
    { key: 'Kitem', label: 'item K', min: 0, max: 40, step: 1, default: 8 },
    { key: 'band', label: 'selection band ±', min: 25, max: 400, step: 5, default: 120 },
    { key: 'growth', label: 'true skill growth / turn', min: 0, max: 30, step: 1, default: 8 },
    { key: 'items', label: 'items', min: 6, max: 24, step: 1, default: 16, reset: true },
  ],
  create(p) {
    const n = p.items;
    const items: Item[] = Array.from({ length: n }, (_, id) => {
      const truth = R0 + 60 + (id / (n - 1)) * (R1 - R0 - 120);
      const r = truth + (Math.random() - 0.5) * 160; // ratings start noisy
      return { id, r, shown: r, truth };
    });
    let me = 650,
      meShown = me,
      meTruth = 720;
    let phase: 'pick' | 'attempt' | 'result' | 'settle' = 'pick';
    let pt = 0;
    let cur: Item | null = null;
    let ok = true;
    let delta = 0;
    let fromMe = me;

    function choose(): Item {
      const near = items.filter((i) => Math.abs(i.r - me) <= p.band);
      if (near.length) return near[Math.floor(Math.random() * near.length)];
      return items.reduce((a, b) => (Math.abs(a.r - me) < Math.abs(b.r - me) ? a : b));
    }

    const ME = (r: number): [number, number] => [SX(r), SY(r) - 40];
    const ITEM = (r: number): [number, number] => [SX(r), SY(r) - 20];

    return {
      update(dt) {
        pt += dt;
        for (const i of items) i.shown = lerp(i.shown, i.r, clamp(dt * 4));
        if (phase === 'pick' && !cur) {
          cur = choose();
          pt = 0;
        }
        if (phase === 'pick' && pt > 0.6) {
          phase = 'attempt';
          pt = 0;
        } else if (phase === 'attempt' && pt > 0.45) {
          const pTrue = 1 / (1 + 10 ** ((cur!.truth - meTruth) / 400));
          ok = Math.random() < pTrue;
          const E = 1 / (1 + 10 ** ((cur!.r - me) / 400));
          const S = ok ? 1 : 0;
          delta = p.K * (S - E);
          fromMe = me;
          me = clamp(me + delta, R0, R1);
          cur!.r = clamp(cur!.r - p.Kitem * (S - E), R0, R1);
          meTruth = Math.min(R1 - 50, meTruth + p.growth);
          phase = 'result';
          pt = 0;
        } else if (phase === 'result' && pt > 0.7) {
          phase = 'settle';
          pt = 0;
        } else if (phase === 'settle') {
          meShown = lerp(fromMe, me, easeInOut(clamp(pt / 0.6)));
          if (pt > 0.8) {
            phase = 'pick';
            cur = null;
            pt = 0;
            if (me > R1 - 120) Object.assign(this, ladder.create(p));
          }
        }
      },

      draw(ink: Ink, t) {
        const P = ink.pal;
        // staircase
        ink.seed('stairs');
        const pts: [number, number][] = [];
        for (let r = R0; r < R1; r += STEP) {
          pts.push([SX(r), SY(r)], [SX(r + STEP), SY(r)]);
        }
        pts.push([SX(R1), SY(R1)]);
        ink.poly(pts, false, { width: 1.6, color: P.muted, passes: 1 });
        ink.seed('scale');
        for (let r = 600; r <= 1600; r += 200) {
          ink.text(String(r), SX(r), SY(r) + 18, { size: 13, color: P.muted });
        }
        ink.text('easier', SX(R0) + 10, 322, { size: 15, color: P.muted, align: 'left' });
        ink.text('harder', SX(R1), 60, { size: 15, color: P.muted, align: 'right' });

        // selection band around the learner
        ink.seed('band');
        const b0 = SX(Math.max(R0, meShown - p.band)),
          b1 = SX(Math.min(R1, meShown + p.band));
        ink.line(b0, SY(meShown) + 32, b1, SY(meShown) + 32, { color: P.brand, width: 1.5, passes: 1 });
        ink.line(b0, SY(meShown) + 26, b0, SY(meShown) + 38, { color: P.brand, width: 1.5, passes: 1 });
        ink.line(b1, SY(meShown) + 26, b1, SY(meShown) + 38, { color: P.brand, width: 1.5, passes: 1 });

        // items on their stairs (the picked one hops out toward the learner)
        const [mx, my] = ME(meShown);
        for (const it of items) {
          if (it === cur) continue;
          const [x, y] = ITEM(it.shown);
          const inBand = Math.abs(it.r - me) <= p.band;
          ink.seed(it.id * 19 + 3);
          ink.page(x, y, 22, 28, { state: inBand ? 'normal' : 'grey' });
        }
        if (cur) {
          const [ix, iy] = ITEM(cur.shown);
          const tx = mx + 44,
            ty = my - 30;
          const k = phase === 'pick' ? easeInOut(clamp(pt / 0.5)) : phase === 'settle' ? 1 - easeInOut(clamp(pt / 0.5)) : 1;
          const [x, y] = hop(ix, iy, tx, ty, k, 0);
          ink.seed(cur.id * 19 + 3);
          ink.page(x, y, 22 + 8 * k, 28 + 10 * k, { state: 'hot', label: String(Math.round(cur.r)), labelSize: 9 + 3 * k });
          if (phase === 'result') {
            const s = easeBack(clamp(pt / 0.25));
            ink.seed('fb');
            if (ok) ink.tick(tx + 30, ty - 12, 20 * s);
            else ink.cross(tx + 30, ty - 12, 18 * s);
          }
        }

        // learner standing on the stairs, hopping when the rating changes
        const [lx, ly] = phase === 'settle' ? hop(SX(fromMe), SY(fromMe) - 40, SX(me), SY(me) - 40, pt / 0.6, 18) : [mx, my];
        const mood = phase === 'attempt' ? 'think' : phase === 'result' || phase === 'settle' ? (ok ? 'happy' : 'sad') : 'neutral';
        ink.seed('learner');
        ink.learner(lx, ly, 56, { mood, t, look: 0.5 });
        ink.seed('me');
        ink.text(String(Math.round(phase === 'settle' ? meShown : phase === 'result' ? fromMe : me)), lx, ly - 46, { size: 18 });
        if (phase === 'result' || phase === 'settle') {
          ink.text(`${delta >= 0 ? '+' : '−'}${Math.abs(Math.round(delta))}`, lx - 34, ly - 46, {
            size: 16,
            color: delta >= 0 ? P.good : P.bad,
          });
        }
      },
    };
  },
};
