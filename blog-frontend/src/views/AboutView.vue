<script setup>
import { onMounted, ref } from "vue";
import api from "../api/client";
import ProfileSidebar from "../components/ProfileSidebar.vue";

const articleCount = ref(0);
const categoryCount = ref(0);
const tagCount = ref(0);
const tags = ref([]);

const focusAreas = [
  {
    badge: "CUDA / KERNELS",
    title: "GPU 并行计算与性能剖析",
    desc: "深入 SM Warp 调度、共享内存 Bank Conflict 消除、算子融合与 CUPTI Roofline 瓶颈诊断。"
  },
  {
    badge: "LLM INFERENCE",
    title: "大模型高吞吐推理系统",
    desc: "探索 PagedAttention KV Cache、CUDA Graph 捕获、投机解码与多机多卡通信重叠。"
  },
  {
    badge: "CRYPTO × GPU",
    title: "多 GPU 零知识证明加速",
    desc: "面向大规模 NTT 与 MSM 算子的显存感知二维并行（TetrisZK）及端到端流水线（Pipelonk）。"
  }
];

const milestones = [
  {
    period: "2026.05 – 2026.08",
    title: "Momenta（魔门塔自动驾驶）",
    subtitle: "平台工程师 · GPU 训练平台",
    tag: "实习"
  },
  {
    period: "2026.03 – 2026.05",
    title: "比特大陆算能科技",
    subtitle: "算法工程师 · Openclaw 一体机开发",
    tag: "实习"
  },
  {
    period: "ICCD 2026 · 第一作者",
    title: "TetrisZK: Memory-Aware 2D Parallelism for Multi-GPU ZKP",
    subtitle: "显存感知多 GPU 零知识证明二维并行加速框架",
    tag: "论文"
  },
  {
    period: "PPoPP 2026 · 第三作者",
    title: "Pipelonk: End-to-End ZKP Generation on GPUs",
    subtitle: "GPU 端到端零知识证明流水线生成系统",
    tag: "论文"
  }
];

onMounted(async () => {
  const results = await Promise.allSettled([
    api.get("/articles", { params: { page: 1, pageSize: 1 } }),
    api.get("/categories"),
    api.get("/tags")
  ]);
  if (results[0].status === "fulfilled") {
    articleCount.value = results[0].value.data?.pagination?.total || 0;
  }
  if (results[1].status === "fulfilled") {
    categoryCount.value = (results[1].value.data || []).length;
  }
  if (results[2].status === "fulfilled") {
    tags.value = results[2].value.data || [];
    tagCount.value = tags.value.length;
  }
});
</script>

<template>
  <main class="container about-page">
    <router-link class="article-page__back" to="/">
      <span aria-hidden="true">←</span> 返回首页
    </router-link>

    <header class="about-hero">
      <div class="about-hero__copy">
        <p class="about-hero__kicker">ABOUT / WYNNE · SYSTEMS RESEARCHER</p>
        <h1>你好，我是 Wynne<span>.</span></h1>
        <p class="about-hero__subtitle">
          研究与工程并行。专注于高性能 GPU 计算、大模型推理系统与可信密码学硬件加速，把硬核系统问题拆解得清晰、扎实、可复现。
        </p>
        <div class="about-hero__pills">
          <span>ICCD '26 一作</span>
          <span>PPoPP '26</span>
          <span>CUDA &amp; AI Infra</span>
          <span>Multi-GPU ZKP</span>
        </div>
      </div>
    </header>

    <section class="about-bento" aria-label="核心研究方向">
      <article
        v-for="item in focusAreas"
        :key="item.badge"
        class="about-bento__card"
      >
        <span class="about-bento__badge">{{ item.badge }}</span>
        <h2>{{ item.title }}</h2>
        <p>{{ item.desc }}</p>
      </article>
    </section>

    <div class="about-page__layout">
      <ProfileSidebar
        :article-count="articleCount"
        :category-count="categoryCount"
        :tag-count="tagCount"
        :tags="tags"
      />

      <div class="about-page__content">
        <section class="about-card">
          <p class="about-card__kicker">PHILOSOPHY</p>
          <h2>为什么写这个技术博客？</h2>
          <p>
            系统工程里最迷人的部分往往藏在抽象层之下——一个不起眼的显存对齐、一次流水线气泡消除，或者一个跨卡通信拓扑的调整，都可能带来数量级的吞吐跃升。
          </p>
          <p>
            这里既是分享论文与实验成果的窗口，也是长期沉淀工程权衡、Profiling 实战与源码剖析的数字花园。希望每一篇笔记都能帮你少踩一个坑，多看清一层底层逻辑。
          </p>
        </section>

        <section class="about-card">
          <p class="about-card__kicker">MILESTONES</p>
          <h2>近期科研与工程足迹</h2>
          <div class="about-timeline">
            <div
              v-for="(m, idx) in milestones"
              :key="idx"
              class="about-timeline__item"
            >
              <div class="about-timeline__meta">
                <span class="about-timeline__tag">{{ m.tag }}</span>
                <span class="about-timeline__period">{{ m.period }}</span>
              </div>
              <h3>{{ m.title }}</h3>
              <p>{{ m.subtitle }}</p>
            </div>
          </div>

          <div class="about-page__actions">
            <a
              href="https://github.com/wynneyin"
              target="_blank"
              rel="noopener noreferrer"
              class="about-btn about-btn--primary"
            >
              访问 GitHub 主页 ↗
            </a>
            <router-link to="/bookmarks" class="about-btn">
              浏览我收藏的技术工具 →
            </router-link>
          </div>
        </section>
      </div>
    </div>
  </main>
</template>

<style scoped>
.about-page {
  width: min(1180px, 92vw);
}

.about-hero {
  position: relative;
  overflow: hidden;
  margin: 8px 0 28px;
  padding: clamp(28px, 4vw, 46px);
  border-radius: 28px;
  background: var(--hero-gradient);
  border: 1px solid var(--header-border);
  color: var(--hero-ink);
  box-shadow: var(--shadow-sm);
}

.about-hero__kicker {
  margin: 0 0 12px;
  font: 800 11.5px/1.4 "Space Grotesk", sans-serif;
  letter-spacing: 0.15em;
  color: var(--brand);
}

.about-hero h1 {
  font-size: clamp(34px, 4.6vw, 56px);
  margin: 0 0 14px;
  letter-spacing: -0.045em;
  font-weight: 800;
}

.about-hero h1 span {
  color: var(--brand);
}

.about-hero__subtitle {
  max-width: 66ch;
  margin: 0;
  color: var(--hero-sub);
  font-size: 15.5px;
  line-height: 1.88;
}

.about-hero__pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 20px;
}

.about-hero__pills span {
  padding: 5px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.55);
  border: 1px solid rgba(59, 98, 158, 0.2);
  font: 700 11px/1.4 "JetBrains Mono", "Space Grotesk", sans-serif;
  color: var(--hero-ink);
}

[data-theme="dark"] .about-hero__pills span {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(155, 135, 245, 0.25);
}

.about-bento {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 32px;
}

.about-bento__card {
  padding: 22px 24px;
  border-radius: 22px;
  border: 1px solid var(--line);
  background: var(--card);
  box-shadow: var(--shadow-sm);
  transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.about-bento__card:hover {
  transform: translateY(-3px);
  border-color: var(--line-strong);
  box-shadow: var(--shadow);
}

.about-bento__badge {
  display: inline-block;
  padding: 3px 9px;
  border-radius: 999px;
  background: var(--brand-2-soft);
  color: var(--brand-2);
  font: 800 10.5px/1.4 "JetBrains Mono", monospace;
  letter-spacing: 0.06em;
}

.about-bento__card h2 {
  margin: 13px 0 8px;
  font-size: 18px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--ink);
}

.about-bento__card p {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.78;
  color: var(--muted);
}

.about-page__layout {
  display: grid;
  grid-template-columns: 310px minmax(0, 1fr);
  gap: 32px;
  align-items: start;
}

.about-page__content {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.about-card {
  padding: clamp(22px, 3vw, 32px);
  border-radius: 24px;
  border: 1px solid var(--line);
  background: var(--card);
  box-shadow: var(--shadow-sm);
}

.about-card__kicker {
  margin: 0 0 8px;
  font: 800 11px/1.4 "Space Grotesk", sans-serif;
  letter-spacing: 0.14em;
  color: var(--brand);
}

.about-card h2 {
  margin: 0 0 14px;
  font-size: 23px;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: var(--ink);
}

.about-card > p {
  margin: 0 0 14px;
  color: var(--ink-soft);
  font-size: 15px;
  line-height: 1.95;
}

.about-card > p:last-child {
  margin-bottom: 0;
}

.about-timeline {
  display: grid;
  gap: 12px;
  margin-top: 16px;
}

.about-timeline__item {
  padding: 15px 18px;
  border-radius: 15px;
  border: 1px solid var(--line);
  background: var(--bg-subtle);
  transition: border-color 0.18s ease, transform 0.18s ease;
}

.about-timeline__item:hover {
  border-color: var(--brand-2);
  transform: translateX(3px);
}

.about-timeline__meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.about-timeline__tag {
  padding: 2px 8px;
  border-radius: 6px;
  background: var(--brand-soft);
  color: var(--brand);
  font-size: 11px;
  font-weight: 800;
}

.about-timeline__period {
  font: 600 11.5px/1.3 "JetBrains Mono", monospace;
  color: var(--muted);
}

.about-timeline__item h3 {
  margin: 0 0 4px;
  font-size: 15px;
  font-weight: 700;
  color: var(--ink);
}

.about-timeline__item p {
  margin: 0;
  font-size: 13px;
  color: var(--muted);
}

.about-page__actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 26px;
}

.about-btn {
  padding: 10px 17px;
  border-radius: 12px;
  border: 1px solid var(--line-strong);
  background: var(--bg-subtle);
  color: var(--brand-2);
  font-size: 13px;
  font-weight: 800;
  transition: all 0.18s ease;
}

.about-btn:hover {
  transform: translateY(-2px);
  border-color: var(--brand-2);
}

.about-btn--primary {
  background: var(--brand-2);
  border-color: var(--brand-2);
  color: #ffffff;
}

.about-btn--primary:hover {
  background: var(--brand-2-hover);
  color: #ffffff;
}

@media (max-width: 920px) {
  .about-bento {
    grid-template-columns: 1fr;
  }

  .about-page__layout {
    grid-template-columns: 1fr;
  }
}
</style>
