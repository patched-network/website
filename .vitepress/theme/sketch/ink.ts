// Hand-drawn primitives on a 2D canvas.
//
// Every stroke is jittered from a seeded stream. The seed mixes an object key with the
// current "boil" frame, so a drawing holds still between boil ticks and re-wobbles on each
// tick (the classic line-boil of hand-drawn animation), and moving objects keep their shape.
// Call `ink.seed(id)` before drawing each object to give it a stable wobble of its own.

export interface Palette {
  ink: string;
  muted: string;
  faint: string;
  brand: string;
  paper: string;
  bg: string;
  good: string;
  bad: string;
}

export function readPalette(el: Element = document.documentElement): Palette {
  const cs = getComputedStyle(el);
  const v = (k: string, d: string) => cs.getPropertyValue(k).trim() || d;
  const dark = luminance(v('--bg', '#fffdfc')) < 0.3;
  return {
    ink: v('--text', '#1d1a18'),
    muted: v('--muted', '#6b6460'),
    faint: dark ? '#4a403b' : '#d9cfca',
    brand: v('--brand', '#ff6a54'),
    paper: v('--surface', '#ffffff'),
    bg: v('--bg', '#fffdfc'),
    good: dark ? '#6cc785' : '#2f8f4e',
    bad: dark ? '#ff6b5e' : '#c8302a',
  };
}

function luminance(hex: string): number {
  const m = hex.match(/^#?([0-9a-f]{6})$/i);
  if (!m) return 1;
  const n = parseInt(m[1], 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

const HAND = '"Caveat", "Comic Sans MS", "Chalkboard SE", cursive';

function mix32(n: number) {
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return (n ^ (n >>> 16)) >>> 0;
}
function strHash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function mulberry32(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Stroke {
  color?: string;
  width?: number;
  rough?: number; // multiplier on the global roughness
  passes?: number;
  alpha?: number;
}
export type FillStyle = 'solid' | 'hatch' | 'wash';
export interface Shape extends Stroke {
  fill?: string;
  fillStyle?: FillStyle;
  stroke?: boolean; // default true
  gap?: number; // hatch spacing
}

export type Mood = 'neutral' | 'happy' | 'sad' | 'think' | 'talk';

type Pt = [number, number];

export class Ink {
  frame = 0;
  rough = 1;
  private r: () => number = Math.random;
  constructor(
    public ctx: CanvasRenderingContext2D,
    public pal: Palette,
  ) {}

  seed(key: number | string) {
    const k = typeof key === 'string' ? strHash(key) : key | 0;
    this.r = mulberry32(mix32(k * 7919 + this.frame * 104729 + 1));
  }
  /** Uniform in [-a, a]. */
  rnd(a = 1) {
    return (this.r() * 2 - 1) * a;
  }

  // ---- strokes ------------------------------------------------------------

  line(x1: number, y1: number, x2: number, y2: number, o: Stroke = {}) {
    const c = this.ctx;
    const { color = this.pal.ink, width = 2, passes = 2, alpha = 1 } = o;
    const rough = this.rough * (o.rough ?? 1);
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const j = Math.min(len * 0.03, 1.6) * rough;
    const nx = -(y2 - y1) / len,
      ny = (x2 - x1) / len;
    c.save();
    c.strokeStyle = color;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (let p = 0; p < passes; p++) {
      c.globalAlpha = alpha * (p === 0 ? 1 : 0.55);
      c.lineWidth = p === 0 ? width : width * 0.7;
      const ax = x1 + this.rnd(j),
        ay = y1 + this.rnd(j),
        bx = x2 + this.rnd(j),
        by = y2 + this.rnd(j);
      const bow = this.rnd(Math.min(len * 0.02, 2.5) * rough);
      c.beginPath();
      c.moveTo(ax, ay);
      c.quadraticCurveTo((ax + bx) / 2 + nx * bow * 2, (ay + by) / 2 + ny * bow * 2, bx, by);
      c.stroke();
    }
    c.restore();
  }

  poly(pts: Pt[], closed = false, o: Stroke = {}) {
    const n = closed ? pts.length : pts.length - 1;
    for (let i = 0; i < n; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[(i + 1) % pts.length];
      this.line(x1, y1, x2, y2, o);
    }
  }

  /** A smooth wobbly curve through points (midpoint quadratics). */
  curve(pts: Pt[], o: Stroke = {}) {
    const c = this.ctx;
    const { color = this.pal.ink, width = 2, passes = 2, alpha = 1 } = o;
    const j = 1.2 * this.rough * (o.rough ?? 1);
    c.save();
    c.strokeStyle = color;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (let p = 0; p < passes; p++) {
      c.globalAlpha = alpha * (p === 0 ? 1 : 0.55);
      c.lineWidth = p === 0 ? width : width * 0.7;
      const q = pts.map(([x, y]) => [x + this.rnd(j), y + this.rnd(j)] as Pt);
      c.beginPath();
      c.moveTo(q[0][0], q[0][1]);
      for (let i = 1; i < q.length - 1; i++) {
        c.quadraticCurveTo(q[i][0], q[i][1], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2);
      }
      const l = q[q.length - 1];
      c.lineTo(l[0], l[1]);
      c.stroke();
    }
    c.restore();
  }

  arrow(x1: number, y1: number, x2: number, y2: number, o: Stroke & { head?: number } = {}) {
    this.line(x1, y1, x2, y2, o);
    const h = o.head ?? 8;
    const a = Math.atan2(y2 - y1, x2 - x1);
    for (const s of [-1, 1]) {
      const b = a + Math.PI + s * 0.45;
      this.line(x2, y2, x2 + Math.cos(b) * h, y2 + Math.sin(b) * h, { ...o, passes: 1 });
    }
  }

  // ---- shapes -------------------------------------------------------------

  private fillPath(build: () => void, bbox: [number, number, number, number], o: Shape) {
    if (!o.fill) return;
    const c = this.ctx;
    c.save();
    c.beginPath();
    build();
    const style = o.fillStyle ?? 'solid';
    if (style === 'solid' || style === 'wash') {
      c.globalAlpha = (o.alpha ?? 1) * (style === 'wash' ? 0.35 : 1);
      c.fillStyle = o.fill;
      c.fill();
    } else {
      c.clip();
      const [x, y, w, h] = bbox;
      const gap = o.gap ?? 5;
      c.strokeStyle = o.fill;
      c.lineWidth = 1.3;
      c.globalAlpha = o.alpha ?? 0.9;
      c.lineCap = 'round';
      // 60° hachure, each line a little loose
      for (let d = -h; d < w + h; d += gap) {
        const ax = x + d + this.rnd(1),
          ay = y + h + 2,
          bx = x + d + h * 0.6 + this.rnd(1.5),
          by = y - 2;
        c.beginPath();
        c.moveTo(ax, ay);
        c.lineTo(bx, by);
        c.stroke();
      }
    }
    c.restore();
  }

  rect(x: number, y: number, w: number, h: number, o: Shape = {}) {
    const j = this.rough;
    this.fillPath(() => this.ctx.rect(x + this.rnd(j), y + this.rnd(j), w, h), [x, y, w, h], o);
    if (o.stroke !== false)
      this.poly(
        [
          [x, y],
          [x + w, y],
          [x + w, y + h],
          [x, y + h],
        ],
        true,
        o,
      );
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, o: Shape = {}) {
    this.fillPath(
      () => this.ctx.ellipse(cx + this.rnd(this.rough), cy + this.rnd(this.rough), rx, ry, 0, 0, Math.PI * 2),
      [cx - rx, cy - ry, rx * 2, ry * 2],
      o,
    );
    if (o.stroke === false) return;
    const { passes = 2 } = o;
    for (let p = 0; p < passes; p++) {
      const n = Math.max(9, Math.round((rx + ry) / 4));
      const start = this.rnd(Math.PI);
      const over = 0.25 + this.r() * 0.35; // overshoot the start, like a quick pen loop
      const pts: Pt[] = [];
      const wob = 0.05 * this.rough * (o.rough ?? 1);
      for (let i = 0; i <= n; i++) {
        const a = start + (i / n) * (Math.PI * 2 + over);
        const k = 1 + this.rnd(wob);
        pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
      }
      this.curve(pts, { ...o, passes: 1, width: p === 0 ? (o.width ?? 2) : (o.width ?? 2) * 0.7, alpha: (o.alpha ?? 1) * (p ? 0.55 : 1) });
    }
  }

  circle(cx: number, cy: number, r: number, o: Shape = {}) {
    this.ellipse(cx, cy, r, r, o);
  }

  dot(x: number, y: number, r = 2.5, color = this.pal.ink) {
    const c = this.ctx;
    c.save();
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x + this.rnd(0.4), y + this.rnd(0.4), r * (1 + this.rnd(0.15)), r * (1 + this.rnd(0.15)), 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  text(s: string, x: number, y: number, o: { size?: number; color?: string; align?: CanvasTextAlign; weight?: number; alpha?: number } = {}) {
    const c = this.ctx;
    c.save();
    c.globalAlpha = o.alpha ?? 1;
    c.fillStyle = o.color ?? this.pal.ink;
    c.font = `${o.weight ?? 600} ${o.size ?? 18}px ${HAND}`;
    c.textAlign = o.align ?? 'center';
    c.textBaseline = 'middle';
    c.translate(x, y);
    c.rotate(this.rnd(0.035) * this.rough);
    c.fillText(s, 0, 0);
    c.restore();
  }

  // ---- marks --------------------------------------------------------------

  tick(x: number, y: number, s = 16, color = this.pal.good) {
    const o = { color, width: s / 6, passes: 1 };
    this.line(x - s * 0.5, y, x - s * 0.12, y + s * 0.4, o);
    this.line(x - s * 0.12, y + s * 0.4, x + s * 0.55, y - s * 0.5, o);
  }

  cross(x: number, y: number, s = 16, color = this.pal.bad) {
    const o = { color, width: s / 6, passes: 1 };
    this.line(x - s * 0.42, y - s * 0.42, x + s * 0.42, y + s * 0.42, o);
    this.line(x + s * 0.42, y - s * 0.42, x - s * 0.42, y + s * 0.42, o);
  }

  // ---- characters ---------------------------------------------------------

  /**
   * A content item: a little page with a dog-eared corner. Centered on (x, y).
   * `label` replaces the scribbled text lines.
   */
  page(
    x: number,
    y: number,
    w: number,
    h: number,
    o: {
      label?: string;
      state?: 'normal' | 'grey' | 'hot' | 'done' | 'back';
      rot?: number;
      scale?: number;
      labelSize?: number;
      /** 0..1: how far the contents have faded back to blank paper. */
      fade?: number;
    } = {},
  ) {
    const c = this.ctx;
    const st = o.state ?? 'normal';
    const col = st === 'grey' ? this.pal.faint : this.pal.ink;
    c.save();
    c.translate(x, y);
    c.rotate(o.rot ?? 0);
    if (o.scale) c.scale(o.scale, o.scale);
    const L = -w / 2,
      T = -h / 2,
      R = w / 2,
      B = h / 2,
      e = Math.min(w, h) * 0.28;
    const outline: Pt[] = [
      [L, T],
      [R - e, T],
      [R, T + e],
      [R, B],
      [L, B],
    ];
    // paper body, so stacked pages occlude
    c.save();
    c.beginPath();
    c.moveTo(L, T);
    outline.slice(1).forEach(([px, py]) => c.lineTo(px, py));
    c.closePath();
    c.fillStyle = this.pal.paper;
    c.fill();
    c.restore();
    const tint =
      st === 'hot' ? this.pal.brand : st === 'done' ? this.pal.good : st === 'back' ? this.pal.muted : undefined;
    if (tint) {
      const build = () => {
        c.moveTo(L, T);
        outline.slice(1).forEach(([px, py]) => c.lineTo(px, py));
        c.closePath();
      };
      this.fillPath(build, [L, T, w, h], { fill: tint, fillStyle: st === 'back' ? 'hatch' : 'wash', gap: 4 });
    }
    if (st !== 'back') {
      if (o.label != null) {
        this.text(o.label, 0, 1, { size: o.labelSize ?? Math.min(w, h) * 0.6, color: st === 'grey' ? this.pal.faint : this.pal.ink });
      } else {
        const lines = Math.max(2, Math.floor((h - e) / 7));
        for (let i = 0; i < lines; i++) {
          const ly = T + e + 3 + i * 6;
          if (ly > B - 4) break;
          const lw = (w - 8) * (i === lines - 1 ? 0.55 : 0.85 + this.rnd(0.1));
          this.line(L + 4, ly, L + 4 + lw, ly, { color: st === 'grey' ? this.pal.faint : this.pal.muted, width: 1, passes: 1 });
        }
      }
    }
    // fading memory: wash paper back over the contents, keep the outline
    if (o.fade) {
      c.save();
      c.globalAlpha = Math.min(1, o.fade);
      c.fillStyle = this.pal.paper;
      c.beginPath();
      c.moveTo(L + 1, T + 1);
      outline.slice(1).forEach(([px, py]) => c.lineTo(px - Math.sign(px), py - Math.sign(py)));
      c.closePath();
      c.fill();
      c.restore();
    }
    const so = { color: col, width: 1.6, passes: st === 'grey' ? 1 : 2 };
    this.poly(outline, true, so);
    this.poly(
      [
        [R - e, T],
        [R - e, T + e],
        [R, T + e],
      ],
      false,
      { ...so, passes: 1, width: 1.2 },
    );
    c.restore();
  }

  /**
   * The learner: a round little character in a mortarboard. (x, y) is the center of the
   * body; s is roughly the body height. `look` is -1..1 (left..right).
   */
  learner(x: number, y: number, s: number, o: { mood?: Mood; t?: number; look?: number; reach?: number } = {}) {
    const mood = o.mood ?? 'neutral';
    const t = o.t ?? 0;
    const look = o.look ?? 0;
    const rx = s * 0.42,
      ry = s * 0.48;
    const w = Math.max(1.6, s / 34);
    // feet
    this.line(x - rx * 0.4, y + ry * 0.92, x - rx * 0.55, y + ry * 1.12, { width: w });
    this.line(x + rx * 0.4, y + ry * 0.92, x + rx * 0.55, y + ry * 1.12, { width: w });
    // arms; `reach` swings the right arm out toward +x
    const reach = o.reach ?? 0;
    this.line(x - rx * 0.95, y + ry * 0.1, x - rx * 1.3, y + ry * 0.45, { width: w });
    this.line(x + rx * 0.95, y + ry * 0.1, x + rx * (1.3 + reach * 0.5), y + ry * (0.45 - reach * 0.75), { width: w });
    // body
    this.ellipse(x, y, rx, ry, { fill: this.pal.paper, width: w * 1.1 });
    // cap: a flat board over a little skull-cap, tassel off one corner
    const cy = y - ry * 0.92;
    const bw = rx * 1.15;
    const board: Pt[] = [
      [x - bw, cy - s * 0.02],
      [x, cy - s * 0.14],
      [x + bw, cy - s * 0.02],
      [x, cy + s * 0.1],
    ];
    const c = this.ctx;
    c.save();
    c.fillStyle = this.pal.ink;
    c.beginPath();
    c.moveTo(board[0][0], board[0][1]);
    board.slice(1).forEach(([px, py]) => c.lineTo(px + this.rnd(0.8), py + this.rnd(0.8)));
    c.closePath();
    c.fill();
    c.restore();
    const tx = x + bw * 0.85,
      ty = cy - s * 0.02;
    const sway = Math.sin(t * 2.2) * s * 0.03;
    this.line(x, cy - s * 0.04, tx, ty, { color: this.pal.brand, width: w * 0.8, passes: 1 });
    this.line(tx, ty, tx + sway, ty + s * 0.2, { color: this.pal.brand, width: w * 0.9, passes: 1 });
    this.dot(tx + sway, ty + s * 0.22, w * 1.2, this.pal.brand);
    // face
    const ex = x + look * rx * 0.25,
      ey = y - ry * 0.18;
    const blink = t % 3.7 < 0.12;
    for (const sgn of [-1, 1]) {
      const px = ex + sgn * rx * 0.33;
      if (blink || mood === 'happy') {
        // happy eyes are little upturned arcs
        const up = mood === 'happy' ? -1 : 0;
        this.curve(
          [
            [px - s * 0.05, ey],
            [px, ey + up * s * 0.05],
            [px + s * 0.05, ey],
          ],
          { width: w * 0.9, passes: 1 },
        );
      } else {
        this.dot(px, ey, Math.max(1.8, s * 0.04));
      }
    }
    if (mood === 'think') {
      // brow, eyes look up
      this.line(ex + rx * 0.15, ey - s * 0.11, ex + rx * 0.5, ey - s * 0.14, { width: w * 0.8, passes: 1 });
    }
    const my = y + ry * 0.22;
    const mw = rx * 0.32;
    if (mood === 'happy')
      this.curve(
        [
          [ex - mw, my - s * 0.02],
          [ex, my + s * 0.08],
          [ex + mw, my - s * 0.02],
        ],
        { width: w, passes: 1 },
      );
    else if (mood === 'sad')
      this.curve(
        [
          [ex - mw, my + s * 0.05],
          [ex, my - s * 0.03],
          [ex + mw, my + s * 0.05],
        ],
        { width: w, passes: 1 },
      );
    else if (mood === 'talk') {
      const open = 0.4 + 0.6 * Math.abs(Math.sin(t * 14));
      this.ellipse(ex, my + s * 0.02, mw * 0.55, s * 0.07 * open, { width: w * 0.9, passes: 1, fill: this.pal.ink });
    } else if (mood === 'think')
      this.line(ex - mw * 0.5, my + s * 0.02, ex + mw * 0.7, my - s * 0.01, { width: w, passes: 1 });
    else this.line(ex - mw * 0.6, my, ex + mw * 0.6, my, { width: w, passes: 1 });
  }

  /** Speech bubble with its tail pointing at (tx, ty). */
  bubble(x: number, y: number, w: number, h: number, tx: number, ty: number, o: Stroke = {}) {
    const c = this.ctx;
    c.save();
    c.fillStyle = this.pal.paper;
    c.beginPath();
    c.roundRect(x, y, w, h, 10);
    c.fill();
    c.restore();
    const r = 10;
    const pts: Pt[] = [];
    const corner = (cx: number, cy: number, a0: number) => {
      for (let i = 0; i <= 3; i++) {
        const a = a0 + (i / 3) * (Math.PI / 2);
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
    };
    corner(x + w - r, y + r, -Math.PI / 2);
    corner(x + w - r, y + h - r, 0);
    corner(x + r, y + h - r, Math.PI / 2);
    corner(x + r, y + r, Math.PI);
    pts.push(pts[0]);
    this.curve(pts, { width: 1.6, ...o });
    // tail from the nearest edge point
    const bx = Math.min(Math.max(tx, x + 14), x + w - 14);
    const by = ty > y + h ? y + h : y;
    c.save();
    c.fillStyle = this.pal.paper;
    c.beginPath();
    c.moveTo(bx - 7, by);
    c.lineTo(tx, ty);
    c.lineTo(bx + 7, by);
    c.closePath();
    c.fill();
    c.restore();
    this.line(bx - 7, by, tx, ty, { width: 1.6, passes: 1, ...o });
    this.line(bx + 7, by, tx, ty, { width: 1.6, passes: 1, ...o });
  }
}

// ---- small animation helpers --------------------------------------------------

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
export const easeOut = (t: number) => 1 - (1 - t) ** 3;
/** Overshooting ease for "pop" appearances. */
export const easeBack = (t: number) => {
  const c1 = 1.70158,
    c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
};
/** Point on a hop from a to b, peaking `h` above the straight line. */
export function hop(ax: number, ay: number, bx: number, by: number, t: number, h: number): [number, number] {
  const e = easeInOut(clamp(t));
  return [lerp(ax, bx, e), lerp(ay, by, e) - Math.sin(Math.PI * e) * h];
}
