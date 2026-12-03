<script setup lang="ts">
// A hand-drawn, animated sketch of one learning protocol. Usage in markdown:
//   <ProtocolSketch scene="srs" />
//   <ProtocolSketch scene="span" controls :params="{ down: 1 }" caption="…" />
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { Ink, readPalette } from './ink';
import { W, type Params, type Scene } from './scene';
import { scenes } from './scenes';

const props = withDefaults(
  defineProps<{ scene: string; controls?: boolean; caption?: string; params?: Params }>(),
  { controls: false },
);

const def = scenes[props.scene];
const H = def?.height ?? 300;

// Stage-level knobs, shown alongside the scene's own.
const STAGE = [
  { key: 'speed', label: 'speed', min: 0.25, max: 3, step: 0.05, default: 1 },
  { key: 'boil', label: 'line boil (ms, 0 = off)', min: 0, max: 400, step: 10, default: 140 },
  { key: 'rough', label: 'roughness', min: 0, max: 3, step: 0.1, default: 1 },
];
const initial = () =>
  Object.fromEntries([...STAGE, ...(def?.params ?? [])].map((d) => [d.key, props.params?.[d.key] ?? d.default]));
const p = reactive<Params>(initial());

const canvas = ref<HTMLCanvasElement>();
const paused = ref(false);
let scene: Scene | null = null;
let raf = 0;
let visible = true;
let io: IntersectionObserver | null = null;

function restart() {
  if (def) scene = def.create(p);
}

function onParam(key: string, reset?: boolean) {
  if (reset) restart();
}

function resetAll() {
  Object.assign(p, initial());
  restart();
}

function ensureFont() {
  if (document.getElementById('pn-sketch-font')) return;
  const l = document.createElement('link');
  l.id = 'pn-sketch-font';
  l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=Caveat:wght@500..700&display=swap';
  document.head.appendChild(l);
}

onMounted(() => {
  if (!def || !canvas.value) return;
  ensureFont();
  const cv = canvas.value;
  const ctx = cv.getContext('2d')!;
  const ink = new Ink(ctx, readPalette());
  restart();

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    paused.value = true;
    p.boil = 0;
  }

  io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
  io.observe(cv);

  let last = performance.now();
  let t = 0;
  let palAt = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!visible) return;

    // size the backing store to the element, in device pixels
    const dpr = window.devicePixelRatio || 1;
    const cssW = cv.clientWidth;
    const bw = Math.round(cssW * dpr),
      bh = Math.round(((cssW * H) / W) * dpr);
    if (cv.width !== bw || cv.height !== bh) {
      cv.width = bw;
      cv.height = bh;
    }
    if (now - palAt > 500) {
      ink.pal = readPalette();
      palAt = now;
    }

    if (!paused.value) {
      t += dt * p.speed;
      scene!.update(dt * p.speed);
    }
    ink.frame = p.boil > 0 ? Math.floor(now / p.boil) : 0;
    ink.rough = p.rough;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(bw / W, 0, 0, bw / W, 0, 0);
    ink.seed(0);
    scene!.draw(ink, t);
  };
  raf = requestAnimationFrame(frame);
});

onBeforeUnmount(() => {
  cancelAnimationFrame(raf);
  io?.disconnect();
});
</script>

<template>
  <figure class="protocol-sketch">
    <p v-if="!def" class="muted">Unknown sketch “{{ scene }}”.</p>
    <template v-else>
      <canvas
        ref="canvas"
        :style="{ aspectRatio: `${W} / ${H}` }"
        role="img"
        :aria-label="`Animated sketch: ${def.title}`"
        title="click to pause"
        @click="paused = !paused"
      />
      <span v-if="paused" class="paused" aria-hidden="true">paused · click to play</span>
      <figcaption v-if="caption">{{ caption }}</figcaption>
      <details v-if="controls" class="knobs" open>
        <summary>knobs</summary>
        <div class="grid">
          <label v-for="d in [...def.params, ...STAGE]" :key="d.key">
            <span>{{ d.label }}<b>{{ p[d.key] }}</b></span>
            <input
              v-model.number="p[d.key]"
              type="range"
              :min="d.min"
              :max="d.max"
              :step="d.step"
              @change="onParam(d.key, (d as any).reset)"
            />
          </label>
        </div>
        <div class="buttons">
          <button type="button" @click="restart">restart</button>
          <button type="button" @click="resetAll">defaults</button>
          <button type="button" @click="paused = !paused">{{ paused ? 'play' : 'pause' }}</button>
        </div>
      </details>
    </template>
  </figure>
</template>

<style scoped>
.protocol-sketch {
  position: relative;
  margin: 1.75rem 0;
}
canvas {
  display: block;
  width: 100%;
  cursor: pointer;
}
.paused {
  position: absolute;
  top: 0.4rem;
  left: 0.6rem;
  font-size: 0.8rem;
  color: var(--muted);
}
figcaption {
  text-align: center;
  font-size: 0.9rem;
  color: var(--muted);
  margin-top: 0.4rem;
}
.knobs {
  margin-top: 0.6rem;
  font-size: 0.85rem;
  border: 1px dashed var(--border);
  border-radius: 8px;
  padding: 0.4rem 0.75rem 0.6rem;
}
.knobs summary {
  cursor: pointer;
  color: var(--muted);
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
  gap: 0.4rem 1.25rem;
  margin-top: 0.5rem;
}
.grid label {
  display: flex;
  flex-direction: column;
}
.grid span {
  display: flex;
  justify-content: space-between;
  color: var(--muted);
}
.grid b {
  color: var(--text);
  font-weight: 600;
  font-family: var(--font-mono);
}
input[type='range'] {
  accent-color: var(--brand);
}
.buttons {
  display: flex;
  gap: 0.5rem;
  margin-top: 0.6rem;
}
.buttons button {
  font: inherit;
  padding: 0.2rem 0.7rem;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface);
  color: var(--text);
  cursor: pointer;
}
</style>
