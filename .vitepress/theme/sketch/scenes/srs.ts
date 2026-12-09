// Spaced repetition: a pile of new items, and a review queue drawn as a conveyor belt on a
// log time axis. Scheduled items ride toward "now"; when one arrives the learner reviews it
// and it goes back out, further on a success, near the front on a miss. When nothing is due
// the learner takes a new item from the pile (up to a daily limit), and when there's nothing
// to do at all the clock runs.

import { clamp, easeBack, easeOut, hop, type Ink } from '../ink';
import type { SceneDef } from '../scene';

type Where = 'pile' | 'belt' | 'held' | 'fly';
interface Item {
  id: number;
  label: string;
  where: Where;
  due: number;
  interval: number;
  reps: number;
  fx: number;
  fy: number;
}

const LABELS = ['7×8', 'ç', 'der', 'H₂O', 'π', 'sh', '√9', 'が', 'Fe', '¿?', 'ex', 'λ', '½', 'th', 'Ω', 'ng', '9²', 'ä', '%', 'ph', '∑', 'ø', 'qu', 'ß'];

const X0 = 172,
  X1 = 615,
  BELT_Y = 266,
  PW = 26,
  PH = 32,
  ITEM_Y = BELT_Y - PH / 2 - 3,
  AX_MAX = 365;
const BX = (d: number) => X0 + (X1 - X0) * (Math.log1p(Math.max(0, d)) / Math.log1p(AX_MAX));
const LX = 82,
  LY = 238,
  HELD: [number, number] = [150, 178],
  PILE: [number, number] = [255, 96];

export function fmtInterval(d: number): string {
  if (d < 1 / 24) return `${Math.max(1, Math.round(d * 1440))}min`;
  if (d < 1) return `${Math.round(d * 24)}h`;
  if (d < 7) return `${Math.round(d)}d`;
  if (d < 30) return `${Math.round(d / 7)}w`;
  if (d < 365) return `${Math.round(d / 30)}m`;
  return `${(d / 365).toFixed(1)}y`;
}

export const srs: SceneDef = {
  title: 'spaced repetition',
  height: 330,
  params: [
    { key: 'newPerDay', label: 'new items / day', min: 0, max: 6, step: 1, default: 2 },
    { key: 'accuracy', label: 'recall when due', min: 0.4, max: 1, step: 0.01, default: 0.85 },
    { key: 'ease', label: 'interval × on ✓', min: 1.3, max: 4, step: 0.1, default: 2.5 },
    { key: 'lapse', label: 'interval on ✗ (days)', min: 0.01, max: 3, step: 0.01, default: 1 },
    { key: 'daysPerSec', label: 'clock (days / s)', min: 0.5, max: 20, step: 0.5, default: 3 },
    { key: 'deck', label: 'deck size', min: 4, max: 24, step: 1, default: 16, reset: true },
  ],
  create(p) {
    const items: Item[] = LABELS.slice(0, p.deck).map((label, id) => ({
      id,
      label,
      where: 'pile',
      due: 0,
      interval: 0,
      reps: 0,
      fx: 0,
      fy: 0,
    }));
    let now = 0;
    let newToday = 0;
    let phase: 'idle' | 'fetch' | 'think' | 'result' | 'fly' = 'idle';
    let pt = 0;
    let cur: Item | null = null;
    let ok = true;
    let reviews = 0;
    const flashes: { x: number; y: number; text: string; t: number; good: boolean }[] = [];

    const pile = () => items.filter((i) => i.where === 'pile');
    const belt = () => items.filter((i) => i.where === 'belt').sort((a, b) => a.due - b.due);

    /** Where an item rests right now. Overdue items queue up at the front of the belt. */
    function restPos(it: Item): [number, number] {
      if (it.where === 'pile') {
        const k = pile().indexOf(it);
        return [PILE[0] + (k % 2) * 2, PILE[1] - k * 2.2];
      }
      if (it.due <= now) {
        const k = belt()
          .filter((i) => i.due <= now)
          .indexOf(it);
        return [BX(0) + k * 4, ITEM_Y - k * 7];
      }
      return [BX(it.due - now), ITEM_Y];
    }
    function pos(it: Item): [number, number] {
      if (it.where === 'held') {
        if (phase === 'fetch') return hop(it.fx, it.fy, HELD[0], HELD[1], pt / 0.4, 30);
        return HELD;
      }
      if (it.where === 'fly') {
        const [tx, ty] = restPos({ ...it, where: 'belt' });
        return hop(it.fx, it.fy, tx, ty, pt / 0.75, 60);
      }
      return restPos(it);
    }

    return {
      update(dt) {
        pt += dt;
        for (const f of flashes) f.t += dt;
        while (flashes.length && flashes[0].t > 1.6) flashes.shift();

        if (phase === 'idle') {
          const due = belt().filter((i) => i.due <= now);
          let next: Item | undefined = due[0];
          if (!next && newToday < p.newPerDay) {
            const pl = pile();
            next = pl[pl.length - 1];
            if (next) newToday++;
          }
          if (next) {
            [next.fx, next.fy] = restPos(next);
            next.where = 'held';
            cur = next;
            phase = 'fetch';
            pt = 0;
            return;
          }
          const day = Math.floor(now);
          now += dt * p.daysPerSec;
          if (Math.floor(now) > day) newToday = 0;
          if (now > AX_MAX && !pile().length) {
            // loop: start the deck over
            Object.assign(this, srs.create(p));
          }
          return;
        }
        const c = cur!;
        if (phase === 'fetch' && pt > 0.4) {
          phase = 'think';
          pt = 0;
        } else if (phase === 'think' && pt > 0.35) {
          ok = Math.random() < (c.reps === 0 ? Math.min(p.accuracy, 0.6) : p.accuracy);
          phase = 'result';
          pt = 0;
          reviews++;
        } else if (phase === 'result' && pt > 0.7) {
          const first = c.reps === 0;
          c.interval = ok ? (first ? 1 : Math.max(1, c.interval * p.ease * (0.9 + Math.random() * 0.2))) : p.lapse;
          c.interval = Math.min(c.interval, AX_MAX * 0.95);
          c.reps = ok ? c.reps + 1 : Math.max(1, c.reps);
          c.due = now + c.interval;
          [c.fx, c.fy] = HELD;
          c.where = 'fly';
          flashes.push({ x: BX(c.interval), y: ITEM_Y - 34, text: `+${fmtInterval(c.interval)}`, t: 0, good: ok });
          phase = 'fly';
          pt = 0;
        } else if (phase === 'fly' && pt > 0.75) {
          c.where = 'belt';
          cur = null;
          phase = 'idle';
          pt = 0;
        }
      },

      draw(ink: Ink, t) {
        const P = ink.pal;

        // belt: two rails and end rollers whose spokes turn with the clock
        ink.seed('belt');
        ink.line(X0 - 14, BELT_Y, X1 + 12, BELT_Y, { width: 2 });
        ink.line(X0 - 14, BELT_Y + 16, X1 + 12, BELT_Y + 16, { width: 2 });
        for (const rx of [X0 - 14, X1 + 12]) {
          ink.circle(rx, BELT_Y + 8, 8, { width: 1.6, fill: P.paper });
          const a = -now * 0.9;
          ink.line(rx, BELT_Y + 8, rx + Math.cos(a) * 6, BELT_Y + 8 + Math.sin(a) * 6, { width: 1.2, passes: 1 });
        }
        const marks: [number, string][] = [
          [0, 'now'],
          [1, '1d'],
          [3, '3d'],
          [7, '1w'],
          [14, '2w'],
          [30, '1m'],
          [90, '3m'],
          [180, '6m'],
          [365, '1y'],
        ];
        for (const [d, s] of marks) {
          ink.seed('mark' + d);
          ink.line(BX(d), BELT_Y + 20, BX(d), BELT_Y + 27, { width: 1.2, color: P.muted, passes: 1 });
          ink.text(s, BX(d), BELT_Y + 39, { size: 15, color: d === 0 ? P.brand : P.muted });
        }
        ink.seed('due-arrow');
        ink.text('← due', X1 - 20, BELT_Y + 56, { size: 14, color: P.muted, align: 'right' });

        // belt items, far ones first so the front of the queue draws on top
        for (const it of belt().reverse()) {
          const [x, y] = pos(it);
          ink.seed(it.id * 31 + 7);
          ink.page(x, y, PW, PH, { label: it.label, labelSize: 14 });
        }

        // the new-item pile
        ink.seed('pile-label');
        ink.text(`new (${pile().length})`, PILE[0], PILE[1] + 34, { size: 16, color: P.muted });
        for (const it of pile()) {
          const [x, y] = pos(it);
          ink.seed(it.id * 31 + 7);
          ink.page(x, y, PW, PH, { rot: ink.rnd(0.12), state: 'back' });
        }

        // learner, then whatever is in hand or in the air
        const mood =
          phase === 'think' || phase === 'fetch' ? 'think' : phase === 'result' || phase === 'fly' ? (ok ? 'happy' : 'sad') : 'neutral';
        ink.seed('learner');
        ink.learner(LX, LY, 82, { mood, t, look: 0.6, reach: phase === 'fetch' || phase === 'think' || phase === 'result' ? 1 : 0 });

        if (cur) {
          const [x, y] = pos(cur);
          ink.seed(cur.id * 31 + 7);
          ink.page(x, y, PW * 1.25, PH * 1.25, { label: cur.label, labelSize: 17, state: cur.reps === 0 && phase !== 'fly' ? 'hot' : 'normal' });
          if (phase === 'result') {
            const s = easeBack(clamp(pt / 0.25));
            ink.seed('fb');
            if (ok) ink.tick(x + 28, y - 26, 22 * s);
            else ink.cross(x + 28, y - 26, 20 * s);
          }
        }

        for (const f of flashes) {
          ink.seed('flash' + f.x);
          ink.text(f.text, f.x, f.y - easeOut(clamp(f.t / 1.6)) * 14, {
            size: 18,
            color: f.good ? P.good : P.bad,
            alpha: 1 - clamp((f.t - 0.9) / 0.7),
          });
        }

        ink.seed('clock');
        ink.text(`day ${Math.floor(now)}`, 610, 30, { size: 22, align: 'right' });
        ink.text(`${reviews} reviews`, 610, 54, { size: 15, color: P.muted, align: 'right' });
      },
    };
  },
};
