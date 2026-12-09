// The naive protocol: a book. Pages come in a fixed order at a fixed pace, whatever happens.
// Nothing is checked, so the book can't know when a page didn't land, and since each page
// builds on the one before, a miss makes the next miss likelier. Meanwhile earlier pages fade
// (the ink washes out as recall decays), and nothing ever brings them back.

import { clamp, easeBack, hop, type Ink } from '../ink';
import type { SceneDef } from '../scene';

interface Page {
  readAt: number; // scene time it was read; -1 if not yet
  landed: boolean;
  initial: number; // strength just after reading
}

const PX0 = 50,
  PX1 = 590,
  PY = 175,
  PW = 30,
  PH = 38;
const CY0 = 312,
  CY1 = 238; // memory chart, bottom and top

export const linear: SceneDef = {
  title: 'a book (linear)',
  height: 335,
  params: [
    { key: 'pace', label: 'seconds per page', min: 0.4, max: 3, step: 0.1, default: 1.2 },
    { key: 'land', label: 'chance a page lands', min: 0.3, max: 1, step: 0.01, default: 0.85 },
    { key: 'build', label: 'reliance on previous page', min: 0, max: 1, step: 0.05, default: 0.6 },
    { key: 'halfLife', label: 'memory half-life (pages)', min: 1, max: 30, step: 1, default: 5 },
    { key: 'pages', label: 'pages', min: 4, max: 16, step: 1, default: 12, reset: true },
  ],
  create(p) {
    const n = p.pages;
    const pages: Page[] = Array.from({ length: n }, () => ({ readAt: -1, landed: false, initial: 0 }));
    let clock = 0;
    let at = 0;
    let phase: 'read' | 'turn' | 'end' = 'read';
    let pt = 0;

    const X = (i: number) => (n === 1 ? (PX0 + PX1) / 2 : PX0 + (i / (n - 1)) * (PX1 - PX0));
    /** Recall strength now: decays toward a small floor, in units of pages read since. */
    const strength = (pg: Page) => {
      if (pg.readAt < 0) return 0;
      const since = (clock - pg.readAt) / p.pace;
      return pg.initial * (0.15 + 0.85 * 0.5 ** (since / p.halfLife));
    };

    function read(i: number) {
      const prev = i > 0 ? strength(pages[i - 1]) : 1;
      const pLand = p.land * (1 - p.build + p.build * prev);
      const pg = pages[i];
      pg.landed = Math.random() < pLand;
      pg.initial = pg.landed ? 1 : 0.3;
      pg.readAt = clock;
    }
    read(0);

    return {
      update(dt) {
        clock += dt;
        pt += dt;
        if (phase === 'read' && pt > p.pace * 0.7) {
          phase = at < n - 1 ? 'turn' : 'end';
          pt = 0;
        } else if (phase === 'turn' && pt > p.pace * 0.3) {
          at++;
          read(at);
          phase = 'read';
          pt = 0;
        } else if (phase === 'end' && pt > 3.5) {
          Object.assign(this, linear.create(p));
        }
      },

      draw(ink: Ink, t) {
        const P = ink.pal;

        // the binding: one line the pages hang along, in order
        ink.seed('spine');
        ink.arrow(PX0 - 25, PY + PH / 2 + 10, PX1 + 30, PY + PH / 2 + 10, { color: P.muted, width: 1.4, head: 7, passes: 1 });
        ink.text('fixed order, fixed pace', PX1 + 30, PY + PH / 2 + 26, { size: 14, color: P.muted, align: 'right' });

        pages.forEach((pg, i) => {
          ink.seed(i * 41 + 9);
          const read = pg.readAt >= 0;
          const reading = i === at && phase === 'read';
          const pop = read ? easeBack(clamp((clock - pg.readAt) / 0.3)) : 1;
          ink.page(X(i), PY, PW, PH, {
            state: !read ? 'grey' : reading ? 'hot' : 'normal',
            fade: read && !reading ? 1 - strength(pg) : 0,
            scale: reading ? 1 + 0.12 * pop : 1,
          });
          ink.text(String(i + 1), X(i), PY - PH / 2 - 10, { size: 13, color: read ? P.muted : P.faint });
        });

        // memory chart: what's left of each page right now
        ink.seed('chart');
        ink.line(PX0 - 20, CY0, PX1 + 20, CY0, { color: P.muted, width: 1.2, passes: 1 });
        ink.text("what's left", PX0 - 20, CY1 - 14, { size: 15, color: P.muted, align: 'left' });
        pages.forEach((pg, i) => {
          if (pg.readAt < 0) return;
          const s = strength(pg);
          const y = CY0 - s * (CY0 - CY1);
          ink.seed(500 + i);
          ink.rect(X(i) - 7, y, 14, CY0 - y, {
            fill: pg.landed ? P.ink : P.bad,
            fillStyle: 'hatch',
            gap: 4,
            width: 1.2,
            passes: 1,
            color: pg.landed ? P.ink : P.bad,
          });
        });

        // learner walking the line, above the page in hand
        const [lx, ly] = phase === 'turn' ? hop(X(at), 100, X(at + 1), 100, pt / (p.pace * 0.3), 18) : [X(at), 100];
        const pg = pages[at];
        const confused = phase === 'read' && !pg.landed && pt > p.pace * 0.25;
        const mood = phase === 'end' ? 'neutral' : confused ? 'sad' : phase === 'read' ? 'think' : 'neutral';
        ink.seed('learner');
        ink.learner(lx, ly, 58, { mood, t, look: phase === 'turn' ? 0.8 : 0.2 });
        if (confused) {
          ink.seed('huh');
          ink.text('?', lx + 32, ly - 34, { size: 30, color: P.bad, alpha: clamp((pt - p.pace * 0.25) / 0.15) });
        }
        if (phase === 'end') {
          ink.seed('end');
          ink.text('the end', 320, 30, { size: 26, alpha: clamp(pt / 0.4) });
        }
      },
    };
  },
};
