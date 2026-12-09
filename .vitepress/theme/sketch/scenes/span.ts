// Digit span with an adaptive staircase (Ericsson & Chase's "SF" protocol, roughly):
// digits are presented one at a time, the learner repeats them back, and the next list is
// longer after a success and shorter after a miss. Underlying skill creeps up, so the
// sawtooth climbs.

import { clamp, easeBack, type Ink } from '../ink';
import type { SceneDef } from '../scene';

type Phase = 'present' | 'hold' | 'recall' | 'judge';

export const span: SceneDef = {
  title: 'digit span staircase',
  height: 360,
  params: [
    { key: 'up', label: 'step up on ✓', min: 1, max: 3, step: 1, default: 1 },
    { key: 'down', label: 'step down on ✗', min: 1, max: 4, step: 1, default: 2 },
    { key: 'growth', label: 'skill growth / trial', min: 0, max: 0.4, step: 0.01, default: 0.12 },
    { key: 'pace', label: 'digit pace (s)', min: 0.1, max: 0.8, step: 0.05, default: 0.3 },
    { key: 'start', label: 'starting length', min: 2, max: 10, step: 1, default: 4, reset: true },
  ],
  create(p) {
    let len = p.start;
    let skill = 6.5; // length at which recall is a coin-flip
    let phase: Phase = 'present';
    let pt = 0;
    let digits: number[] = [];
    let spoken: number[] = [];
    let ok = true;
    const history: { len: number; ok: boolean }[] = [];

    function newTrial() {
      digits = Array.from({ length: len }, () => Math.floor(Math.random() * 10));
      const pOk = 1 / (1 + Math.exp((len - skill) * 1.1));
      ok = Math.random() < pOk;
      spoken = digits.slice();
      if (!ok) {
        // a slip somewhere in the back half, sometimes a dropped tail
        const i = Math.floor(len / 2 + Math.random() * (len / 2));
        if (Math.random() < 0.3 && len > 2) spoken = spoken.slice(0, i);
        else spoken[i] = (spoken[i] + 1 + Math.floor(Math.random() * 9)) % 10;
      }
      phase = 'present';
      pt = 0;
    }
    newTrial();

    const dur = () => ({
      present: len * p.pace + 0.2,
      hold: 0.5,
      recall: spoken.length * p.pace * 0.55 + 0.2,
      judge: 1.1,
    });

    return {
      update(dt) {
        pt += dt;
        if (pt < dur()[phase]) return;
        pt = 0;
        if (phase === 'present') phase = 'hold';
        else if (phase === 'hold') phase = 'recall';
        else if (phase === 'recall') phase = 'judge';
        else {
          history.push({ len, ok });
          if (history.length > 60) history.shift();
          len = ok ? len + p.up : Math.max(1, len - p.down);
          skill += p.growth;
          newTrial();
        }
      },

      draw(ink: Ink, t) {
        const P = ink.pal;
        const lx = 80,
          ly = 120;
        const mood =
          phase === 'present' || phase === 'hold'
            ? 'think'
            : phase === 'recall'
              ? 'talk'
              : ok
                ? 'happy'
                : 'sad';
        ink.seed('learner');
        ink.learner(lx, ly, 90, { mood, t, look: phase === 'present' ? 0.8 : 0.3 });
        ink.seed('lenlabel');
        ink.text(`length ${len}`, lx, ly + 72, { size: 20, color: P.muted });

        // presented digits as a row of cards
        const x0 = 175,
          x1 = 615;
        const cw = Math.min(30, (x1 - x0) / Math.max(len, 1) - 3);
        const step = cw + 3;
        const shown = phase === 'present' ? Math.floor(pt / p.pace) + 1 : len;
        const hidden = phase === 'hold' || phase === 'recall';
        ink.seed('in-label');
        ink.text('presented', x0, 30, { size: 16, color: P.muted, align: 'left' });
        for (let i = 0; i < Math.min(shown, len); i++) {
          const age = phase === 'present' ? pt - i * p.pace : 1;
          const sc = easeBack(clamp(age / 0.18));
          ink.seed(i * 13 + 1);
          ink.page(x0 + cw / 2 + i * step, 62, cw, cw * 1.25, {
            label: hidden ? undefined : String(digits[i]),
            state: hidden ? 'back' : 'normal',
            scale: sc,
            labelSize: cw * 0.75,
          });
        }

        // the learner's reply in a speech bubble, then the check
        if (phase === 'recall' || phase === 'judge') {
          const n = phase === 'recall' ? Math.min(spoken.length, Math.floor(pt / (p.pace * 0.55)) + 1) : spoken.length;
          const bw = Math.max(80, spoken.length * step + 20);
          ink.seed('bubble');
          ink.bubble(x0 - 10, 112, Math.min(bw, x1 - x0 + 20), 46, lx + 40, ly + 5);
          for (let i = 0; i < n; i++) {
            const wrong = phase === 'judge' && spoken[i] !== digits[i];
            ink.seed(i * 17 + 5);
            ink.text(String(spoken[i]), x0 + cw / 2 + i * step, 136, {
              size: cw * 0.85,
              color: wrong ? P.bad : P.ink,
            });
            if (wrong) ink.line(x0 + i * step, 150, x0 + cw + i * step, 150, { color: P.bad, width: 2, passes: 1 });
          }
          if (phase === 'judge') {
            const sc = easeBack(clamp(pt / 0.25));
            ink.seed('verdict');
            if (ok) ink.tick(lx + 52, ly - 52, 28 * sc);
            else ink.cross(lx + 52, ly - 52, 26 * sc);
            ink.seed('rule');
            ink.text(ok ? `+${p.up}` : `−${p.down}`, lx + 80, ly - 50, { size: 22, color: ok ? P.good : P.bad });
          }
        }

        // sawtooth chart of length over trials
        const cx0 = 50,
          cx1 = 610,
          cy0 = 330,
          cy1 = 205;
        const maxLen = Math.max(12, ...history.map((h) => h.len), len) + 2;
        const N = 61;
        const X = (i: number) => cx0 + (i / (N - 1)) * (cx1 - cx0);
        const Y = (v: number) => cy0 - (v / maxLen) * (cy0 - cy1);
        ink.seed('axes');
        ink.arrow(cx0, cy0, cx0, cy1 - 10, { width: 1.5, color: P.muted, head: 6 });
        ink.arrow(cx0, cy0, cx1 + 10, cy0, { width: 1.5, color: P.muted, head: 6 });
        ink.text('length', cx0 - 8, cy1 - 18, { size: 15, color: P.muted, align: 'left' });
        ink.text('trials →', cx1 - 10, cy0 + 16, { size: 15, color: P.muted, align: 'right' });
        for (let v = 5; v < maxLen; v += 5) {
          ink.line(cx0 - 4, Y(v), cx0 + 4, Y(v), { width: 1, color: P.muted, passes: 1 });
          ink.text(String(v), cx0 - 16, Y(v), { size: 13, color: P.muted });
        }
        const pts: [number, number][] = history.map((h, i) => [X(i), Y(h.len)]);
        pts.push([X(history.length), Y(len)]);
        if (pts.length > 1) ink.poly(pts, false, { width: 1.6, color: P.brand, passes: 1 });
        history.forEach((h, i) => {
          ink.seed(1000 + i);
          if (h.ok) ink.dot(X(i), Y(h.len), 2.6, P.good);
          else ink.cross(X(i), Y(h.len), 7);
        });
        ink.seed('cur');
        ink.circle(X(history.length), Y(len), 5, { width: 1.5, color: P.brand, passes: 1 });
      },
    };
  },
};
