<script setup>
import { computed, ref } from "vue";

const props = defineProps({
  keyword: { type: String, default: "" },
  activeTopic: { type: String, default: "" }
});

const emit = defineEmits(["update:keyword", "select-topic", "open-search"]);

const topics = ["CUDA", "LLM Inference", "Multi-GPU", "ZKP", "Roofline"];

const artRef = ref(null);
const hoveringChip = ref(false);
const tiltX = ref(4);
const tiltY = ref(-8);
const glareX = ref(35);
const glareY = ref(25);
const activeCore = ref(null);
const rippleSeed = ref({ index: -1, tick: 0 });

const cores = Array.from({ length: 35 }, (_, idx) => {
  const row = Math.floor(idx / 7);
  const col = idx % 7;
  const tones = ["violet", "pink", "cyan", "amber"];
  const tone =
    (idx + 1) % 8 === 0
      ? tones[3]
      : (idx + 1) % 6 === 2
        ? tones[2]
        : idx % 7 === 0 || idx % 7 === 3
          ? tones[1]
          : tones[0];
  return {
    id: idx + 1,
    row,
    col,
    tone,
    delay: `${((row + col) * 0.16).toFixed(2)}s`
  };
});

function onArtMove(event) {
  const el = artRef.value;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const nx = (event.clientX - rect.left) / rect.width - 0.5;
  const ny = (event.clientY - rect.top) / rect.height - 0.5;
  hoveringChip.value = true;
  tiltX.value = Number((-ny * 20).toFixed(2));
  tiltY.value = Number((nx * 22).toFixed(2));
  glareX.value = Math.round((nx + 0.5) * 100);
  glareY.value = Math.round((ny + 0.5) * 100);
}

function onArtLeave() {
  hoveringChip.value = false;
  activeCore.value = null;
  tiltX.value = 4;
  tiltY.value = -8;
  glareX.value = 35;
  glareY.value = 25;
}

function pulseCore(core) {
  activeCore.value = core.id;
  rippleSeed.value = { index: core.id - 1, tick: rippleSeed.value.tick + 1 };
}

function isNeighborRipple(core) {
  if (rippleSeed.value.index < 0) return false;
  const originRow = Math.floor(rippleSeed.value.index / 7);
  const originCol = rippleSeed.value.index % 7;
  const dist = Math.abs(core.row - originRow) + Math.abs(core.col - originCol);
  return dist <= 2;
}

const chipTransformStyle = computed(() => ({
  "--tilt-x": `${tiltX.value}deg`,
  "--tilt-y": `${tiltY.value}deg`,
  "--glare-x": `${glareX.value}%`,
  "--glare-y": `${glareY.value}%`
}));

const chipStatusText = computed(() => {
  if (activeCore.value) {
    return `SM #${String(activeCore.value).padStart(2, "0")} · ACTIVE`;
  }
  return hoveringChip.value ? "WARP · SCHEDULING" : "35 SMs · ONLINE";
});

function onTopicClick(topic) {
  const next = props.activeTopic === topic ? "" : topic;
  emit("select-topic", next);
}
</script>

<template>
  <section class="sky-hero" aria-labelledby="hero-title">
    <div class="sky-hero__glow sky-hero__glow--left" aria-hidden="true"></div>
    <div class="sky-hero__glow sky-hero__glow--right" aria-hidden="true"></div>

    <div class="sky-hero__inner">
      <div class="sky-hero__copy">
        <p class="sky-hero__eyebrow">
          <span class="sky-hero__pulse-dot" aria-hidden="true"></span>
          AI INFRA · GPU COMPUTING · SYSTEMS ENGINEERING
        </p>
        <h1 id="hero-title">
          让复杂系统<span>变得清晰可感<em>.</em></span>
        </h1>
        <p class="sky-hero__intro">
          你好，我是 Wynne。这里记录 GPU 并行计算、大模型推理引擎、多卡零知识证明，以及每一次深入底层的性能剖析与工程权衡。
        </p>

        <div class="sky-hero__search-row">
          <label class="sky-hero__search">
            <span class="sky-hero__search-icon" aria-hidden="true">⌕</span>
            <span class="sr-only">搜索技术文章</span>
            <input
              :value="keyword"
              type="search"
              placeholder="搜索 CUDA、KV Cache、ZKP 或技术笔记…"
              @input="emit('update:keyword', $event.target.value)"
            />
            <button
              v-if="keyword"
              type="button"
              class="sky-hero__clear"
              aria-label="清空搜索词"
              @click="emit('update:keyword', '')"
            >
              ×
            </button>
            <button
              type="button"
              class="sky-hero__cmd-hint"
              title="打开全局命令面板 (⌘K)"
              @click="emit('open-search')"
            >
              ⌘K
            </button>
            <a href="#articles" class="sky-hero__jump" aria-label="跳转到文章列表">↗</a>
          </label>
        </div>

        <div class="sky-hero__topics" role="group" aria-label="热门技术主题快捷筛选">
          <button
            v-for="topic in topics"
            :key="topic"
            type="button"
            class="sky-hero__topic"
            :class="{ 'sky-hero__topic--active': activeTopic === topic }"
            @click="onTopicClick(topic)"
          >
            <span>#</span>{{ topic }}
          </button>
        </div>
      </div>

      <div
        ref="artRef"
        class="sky-hero__art"
        :style="chipTransformStyle"
        aria-label="交互式 GPU 核心阵列插画"
        @mousemove="onArtMove"
        @mouseleave="onArtLeave"
      >
        <div class="sky-hero__orbit sky-hero__orbit--one" aria-hidden="true"></div>
        <div class="sky-hero__orbit sky-hero__orbit--two" aria-hidden="true"></div>

        <span class="sky-hero__spark sky-hero__spark--one" aria-hidden="true">✳</span>
        <span class="sky-hero__spark sky-hero__spark--two" aria-hidden="true">✦</span>
        <span class="sky-hero__spark sky-hero__spark--three" aria-hidden="true">✧</span>

        <div class="sky-hero__chip" :class="{ 'sky-hero__chip--interactive': hoveringChip }">
          <div class="sky-hero__chip-glare" aria-hidden="true"></div>
          <div class="sky-hero__chip-head">
            <span>WYNNE / TENSOR-ARCH</span>
            <span class="sky-hero__chip-led"><i></i>LIVE</span>
          </div>

          <div class="sky-hero__grid">
            <button
              v-for="core in cores"
              :key="core.id"
              type="button"
              tabindex="-1"
              class="sky-hero__cell"
              :class="[
                `sky-hero__cell--${core.tone}`,
                {
                  'sky-hero__cell--lit':
                    activeCore === core.id || isNeighborRipple(core)
                }
              ]"
              :style="{ '--cell-delay': core.delay }"
              :aria-label="`SM Core ${core.id}`"
              @mouseenter="pulseCore(core)"
              @click="pulseCore(core)"
            ></button>
          </div>

          <div class="sky-hero__chip-foot">
            <span>GPU · KERNELS</span>
            <span class="sky-hero__chip-telemetry">{{ chipStatusText }}</span>
          </div>
        </div>

        <div class="sky-hero__floating sky-hero__floating--left" aria-hidden="true">
          <span class="sky-hero__dot"></span>
          2D Parallelism
        </div>
        <div class="sky-hero__floating sky-hero__floating--right" aria-hidden="true">
          ⚡ Latency ↓ 42%
        </div>
      </div>
    </div>

    <svg
      class="sky-hero__wave"
      viewBox="0 0 1440 125"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        class="sky-hero__wave-back"
        d="M0,67 C120,16 218,26 341,70 C465,112 545,10 690,40 C818,66 888,123 1041,66 C1162,21 1300,22 1440,75 L1440,125 L0,125Z"
      />
      <path
        class="sky-hero__wave-front"
        d="M0,83 C180,148 312,112 440,94 C572,75 676,128 807,96 C986,51 1103,118 1244,82 C1310,66 1380,68 1440,84 L1440,125 L0,125Z"
      />
    </svg>
  </section>
</template>

<style scoped>
.sky-hero {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  margin: 0;
  min-height: 430px;
  padding: 48px 0 108px;
  background: var(--hero-gradient);
  color: var(--hero-ink);
  transition: background 0.3s ease, color 0.3s ease;
}

.sky-hero__glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(64px);
  pointer-events: none;
  z-index: 0;
}

.sky-hero__glow--left {
  width: 340px;
  height: 340px;
  top: -110px;
  left: -60px;
  background: rgba(255, 255, 255, 0.42);
}

.sky-hero__glow--right {
  width: 380px;
  height: 380px;
  bottom: 10px;
  right: 4%;
  background: rgba(124, 92, 255, 0.18);
}

[data-theme="dark"] .sky-hero__glow--left {
  background: rgba(56, 189, 248, 0.14);
}

[data-theme="dark"] .sky-hero__glow--right {
  background: rgba(155, 135, 245, 0.22);
}

.sky-hero__inner {
  width: min(1216px, 92vw);
  margin: auto;
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(350px, 0.85fr);
  align-items: center;
  gap: 34px;
  position: relative;
  z-index: 2;
}

.sky-hero__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 18px;
  font: 800 11px/1.6 "Space Grotesk", sans-serif;
  letter-spacing: 0.14em;
  color: var(--hero-eyebrow);
}

.sky-hero__pulse-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--brand);
  box-shadow: 0 0 0 4px var(--brand-soft);
  animation: pulse-ring 2.4s ease-in-out infinite;
}

@keyframes pulse-ring {
  0%,
  100% {
    transform: scale(1);
    opacity: 1;
  }
  50% {
    transform: scale(1.22);
    opacity: 0.78;
  }
}

.sky-hero h1 {
  max-width: 660px;
  margin: 0;
  font-size: clamp(38px, 4.6vw, 66px);
  line-height: 1.16;
  font-weight: 800;
  letter-spacing: -0.055em;
  text-wrap: balance;
}

.sky-hero h1 span {
  display: block;
  background: linear-gradient(120deg, #4b35a8 0%, #7a4de0 52%, #c93b84 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

[data-theme="dark"] .sky-hero h1 span {
  background: linear-gradient(120deg, #93c5fd 0%, #b4a4fa 50%, #f472b6 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.sky-hero h1 em {
  font-style: normal;
  color: var(--brand);
}

.sky-hero__intro {
  max-width: 575px;
  font-size: 15.5px;
  line-height: 1.92;
  color: var(--hero-sub);
  margin: 20px 0 26px;
  font-weight: 500;
}

.sky-hero__search {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 7px 8px 7px 16px;
  width: min(490px, 100%);
  background: var(--card);
  border: 1px solid rgba(132, 174, 214, 0.55);
  border-radius: 16px;
  box-shadow: 0 7px 0 rgba(56, 98, 150, 0.1), 0 16px 34px rgba(24, 58, 104, 0.12);
  transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
}

[data-theme="dark"] .sky-hero__search {
  border-color: var(--line-strong);
  box-shadow: 0 8px 0 rgba(6, 10, 26, 0.45), 0 18px 40px rgba(3, 7, 20, 0.55);
}

.sky-hero__search:focus-within {
  transform: translateY(-1px);
  border-color: var(--brand-2);
  outline: 3px solid var(--brand-2-soft);
}

.sky-hero__search-icon {
  font-size: 22px;
  color: var(--brand-2);
  line-height: 1;
}

.sky-hero__search input {
  min-width: 0;
  flex: 1;
  border: 0;
  background: transparent;
  outline: 0;
  color: var(--ink);
  font: 500 13.5px "DM Sans", "Noto Sans SC", sans-serif;
}

.sky-hero__search input::placeholder {
  color: var(--muted-2);
}

.sky-hero__clear {
  cursor: pointer;
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: 50%;
  background: var(--bg-subtle);
  color: var(--muted);
  font-size: 15px;
  line-height: 1;
  display: grid;
  place-items: center;
}

.sky-hero__cmd-hint {
  cursor: pointer;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--bg-subtle);
  color: var(--muted);
  padding: 5px 8px;
  font: 700 11px/1 "JetBrains Mono", monospace;
  transition: border-color 0.16s ease, color 0.16s ease;
}

.sky-hero__cmd-hint:hover {
  border-color: var(--brand-2);
  color: var(--brand-2);
}

.sky-hero__jump {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  background: linear-gradient(145deg, #6348c7, #4933a3);
  color: #ffffff;
  border-radius: 10px;
  font-size: 18px;
  transition: transform 0.18s ease, filter 0.18s ease;
}

.sky-hero__jump:hover {
  transform: translate(1px, -1px);
  filter: brightness(1.08);
}

.sky-hero__topics {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 20px;
}

.sky-hero__topic {
  cursor: pointer;
  background: rgba(255, 255, 255, 0.42);
  color: var(--hero-ink);
  border: 1px solid rgba(45, 86, 128, 0.2);
  border-radius: 999px;
  padding: 6px 13px;
  font: 700 11px/1.4 "Space Grotesk", sans-serif;
  backdrop-filter: blur(6px);
  transition: all 0.18s ease;
}

[data-theme="dark"] .sky-hero__topic {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(148, 163, 216, 0.22);
}

.sky-hero__topic span {
  opacity: 0.6;
  margin-right: 2px;
}

.sky-hero__topic:hover {
  transform: translateY(-2px);
  background: rgba(255, 255, 255, 0.8);
  border-color: var(--brand-2);
  color: var(--brand-2);
}

[data-theme="dark"] .sky-hero__topic:hover {
  background: rgba(155, 135, 245, 0.2);
  color: #ffffff;
}

.sky-hero__topic--active {
  background: var(--brand-2) !important;
  border-color: var(--brand-2) !important;
  color: #ffffff !important;
  box-shadow: 0 6px 16px rgba(82, 58, 171, 0.28);
}

/* ---------- 3D Interactive GPU Chip ---------- */
.sky-hero__art {
  position: relative;
  width: min(100%, 490px);
  height: 325px;
  display: grid;
  place-items: center;
  margin: auto;
  perspective: 960px;
}

.sky-hero__orbit {
  position: absolute;
  border: 2px dashed rgba(68, 76, 172, 0.24);
  border-radius: 50%;
  pointer-events: none;
}

[data-theme="dark"] .sky-hero__orbit {
  border-color: rgba(155, 135, 245, 0.24);
}

.sky-hero__orbit--one {
  width: 416px;
  height: 266px;
  animation: orbit-spin-a 26s linear infinite;
}

.sky-hero__orbit--two {
  width: 348px;
  height: 218px;
  border-color: rgba(255, 255, 255, 0.68);
  animation: orbit-spin-b 20s linear infinite;
}

[data-theme="dark"] .sky-hero__orbit--two {
  border-color: rgba(56, 189, 248, 0.28);
}

@keyframes orbit-spin-a {
  0% {
    transform: rotate(-12deg);
  }
  50% {
    transform: rotate(-4deg) scale(1.02);
  }
  100% {
    transform: rotate(-12deg);
  }
}

@keyframes orbit-spin-b {
  0% {
    transform: rotate(15deg);
  }
  50% {
    transform: rotate(7deg) scale(0.98);
  }
  100% {
    transform: rotate(15deg);
  }
}

.sky-hero__chip {
  position: relative;
  overflow: hidden;
  width: 296px;
  padding: 19px;
  background: linear-gradient(150deg, #2d4080 0%, #192252 65%, #12183d 100%);
  border: 2.5px solid #4559a8;
  border-radius: 26px;
  transform-style: preserve-3d;
  transform: rotateX(var(--tilt-x, 4deg)) rotateY(var(--tilt-y, -8deg)) rotateZ(-5deg);
  box-shadow: 10px 14px 0 rgba(99, 148, 198, 0.55),
    18px 28px 44px rgba(18, 36, 86, 0.3);
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.25s ease;
}

[data-theme="dark"] .sky-hero__chip {
  border-color: #5b6ec4;
  box-shadow: 10px 14px 0 rgba(36, 52, 108, 0.75),
    0 24px 56px rgba(4, 8, 24, 0.7),
    0 0 40px rgba(124, 92, 255, 0.2);
}

.sky-hero__chip--interactive {
  transition: transform 0.08s ease-out;
}

.sky-hero__chip-glare {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(
    circle at var(--glare-x, 35%) var(--glare-y, 25%),
    rgba(255, 255, 255, 0.24),
    transparent 58%
  );
}

.sky-hero__chip-head,
.sky-hero__chip-foot {
  position: relative;
  z-index: 1;
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: #d6e1ff;
  letter-spacing: 0.1em;
  font: 700 10px/1.5 "JetBrains Mono", "Space Grotesk", monospace;
}

.sky-hero__chip-led {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #9ef0a6;
  font-size: 9.5px;
}

.sky-hero__chip-led i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #86efac;
  box-shadow: 0 0 12px #86efac;
  animation: pulse-ring 1.8s ease-in-out infinite;
}

.sky-hero__chip-telemetry {
  color: #fde68a;
}

.sky-hero__grid {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 7px;
  margin: 16px 0;
}

.sky-hero__cell {
  aspect-ratio: 1;
  padding: 0;
  cursor: pointer;
  border-radius: 6.5px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  box-shadow: inset 0 -3px 0 rgba(0, 0, 0, 0.2);
  animation: kernel-wave 3.4s ease-in-out infinite;
  animation-delay: var(--cell-delay, 0s);
  transition: transform 0.16s cubic-bezier(0.34, 1.56, 0.64, 1),
    filter 0.16s ease, box-shadow 0.16s ease;
}

.sky-hero__cell--violet {
  background: #9287f5;
}

.sky-hero__cell--pink {
  background: #ffbad6;
}

.sky-hero__cell--cyan {
  background: #93ecef;
}

.sky-hero__cell--amber {
  background: #ffde82;
}

@keyframes kernel-wave {
  0%,
  100% {
    transform: scale(1);
    filter: brightness(0.96);
  }
  50% {
    transform: scale(1.07);
    filter: brightness(1.16);
  }
}

.sky-hero__cell:hover,
.sky-hero__cell--lit {
  transform: scale(1.22) translateY(-2px) !important;
  filter: brightness(1.28) !important;
  box-shadow: 0 0 14px rgba(255, 255, 255, 0.72);
  z-index: 2;
}

.sky-hero__floating {
  position: absolute;
  z-index: 3;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  background: var(--card);
  border: 1px solid var(--line-strong);
  color: var(--ink);
  padding: 10px 14px;
  border-radius: 13px;
  box-shadow: 5px 7px 0 rgba(47, 69, 143, 0.12), var(--shadow-sm);
  font: 800 11.5px "Space Grotesk", sans-serif;
  pointer-events: none;
}

.sky-hero__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #10b981;
  box-shadow: 0 0 8px rgba(16, 185, 129, 0.65);
}

.sky-hero__floating--left {
  top: 34px;
  left: 0;
  animation: float-badge-a 4.8s ease-in-out infinite;
}

.sky-hero__floating--right {
  bottom: 26px;
  right: 0;
  color: var(--brand-2);
  animation: float-badge-b 5.2s ease-in-out infinite;
}

@keyframes float-badge-a {
  0%,
  100% {
    transform: rotate(-7deg) translateY(0);
  }
  50% {
    transform: rotate(-5deg) translateY(-7px);
  }
}

@keyframes float-badge-b {
  0%,
  100% {
    transform: rotate(6deg) translateY(0);
  }
  50% {
    transform: rotate(8deg) translateY(-8px);
  }
}

.sky-hero__spark {
  position: absolute;
  font-size: 28px;
  pointer-events: none;
  animation: twinkle 3.6s ease-in-out infinite;
}

.sky-hero__spark--one {
  top: 14px;
  right: 54px;
  color: #e34685;
}

.sky-hero__spark--two {
  bottom: 12px;
  left: 48px;
  color: #eab308;
  animation-delay: 1.1s;
}

.sky-hero__spark--three {
  top: 94px;
  right: 6px;
  color: #7c5cff;
  animation-delay: 2.1s;
}

@keyframes twinkle {
  0%,
  100% {
    transform: scale(1) rotate(0deg);
    opacity: 0.82;
  }
  50% {
    transform: scale(1.22) rotate(18deg);
    opacity: 1;
  }
}

.sky-hero__wave {
  display: block;
  position: absolute;
  bottom: -1px;
  left: 0;
  width: 100%;
  height: 114px;
  z-index: 1;
  pointer-events: none;
}

.sky-hero__wave-back {
  fill: var(--hero-wave-back);
  transition: fill 0.28s ease;
}

.sky-hero__wave-front {
  fill: var(--hero-wave-front);
  transition: fill 0.28s ease;
}

@media (max-width: 960px) {
  .sky-hero__inner {
    grid-template-columns: 1fr;
  }

  .sky-hero__art {
    position: absolute;
    right: -12vw;
    top: 6px;
    transform: scale(0.76);
    opacity: 0.22;
    z-index: -1;
    pointer-events: none;
  }

  .sky-hero__copy {
    z-index: 3;
  }
}

@media (max-width: 600px) {
  .sky-hero {
    min-height: 0;
    padding: 38px 0 92px;
  }

  .sky-hero h1 {
    font-size: clamp(34px, 9vw, 46px);
  }

  .sky-hero__eyebrow {
    font-size: 10px;
    letter-spacing: 0.07em;
  }

  .sky-hero__intro {
    font-size: 14.5px;
  }

  .sky-hero__cmd-hint {
    display: none;
  }

  .sky-hero__art {
    display: none;
  }

  .sky-hero__wave {
    height: 76px;
  }
}
</style>
