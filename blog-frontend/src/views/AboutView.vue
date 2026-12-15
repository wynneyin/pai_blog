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
    badge: "CUDA / Kernels",
    title: "GPU 并行计算与性能剖析",
    desc: "深入 SM Warp 调度、共享内存 Bank Conflict 消除、算子融合与 CUPTI Roofline 瓶颈诊断。"
  },
  {
    badge: "LLM Inference",
    title: "大模型高吞吐推理系统",
    desc: "探索 PagedAttention KV Cache、CUDA Graph 捕获、投机解码与多机多卡通信重叠。"
  },
  {
    badge: "Crypto × GPU",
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
    <header class="about-hero">
      <h1>你好，我是 Wynne</h1>
      <p class="about-hero__subtitle">
        研究与工程并行。专注于高性能 GPU 计算、大模型推理系统与可信密码学硬件加速，把硬核系统问题拆解得清晰、扎实、可复现。
      </p>
      <p class="about-hero__pills">ICCD '26 一作 · PPoPP '26 · CUDA &amp; AI Infra · Multi-GPU ZKP</p>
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
          <h2>为什么写这个博客</h2>
          <p>
            系统工程里最迷人的部分往往藏在抽象层之下——一个不起眼的显存对齐、一次流水线气泡消除，或者一个跨卡通信拓扑的调整，都可能带来数量级的吞吐跃升。
          </p>
          <p>
            这里既是分享论文与实验成果的窗口，也是长期沉淀工程权衡、Profiling 实战与源码剖析的数字花园。希望每一篇笔记都能帮你少踩一个坑，多看清一层底层逻辑。
          </p>
        </section>

        <section class="about-card">
          <h2>经历</h2>
          <ol class="about-timeline">
            <li
              v-for="(m, idx) in milestones"
              :key="idx"
              class="about-timeline__item"
            >
              <span class="about-timeline__period">{{ m.tag }} · {{ m.period }}</span>
              <div>
                <h3>{{ m.title }}</h3>
                <p>{{ m.subtitle }}</p>
              </div>
            </li>
          </ol>

          <div class="about-page__actions">
            <a
              href="https://github.com/wynneyin"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub ↗
            </a>
            <router-link to="/bookmarks">收藏的工具 →</router-link>
          </div>
        </section>
      </div>
    </div>
  </main>
</template>

<style scoped>
.about-page {
  padding-top: 72px;
}

.about-hero h1 {
  margin: 0;
  color: var(--ink);
  font-size: clamp(26px, 3.2vw, 34px);
  font-weight: 700;
  letter-spacing: -0.02em;
}

.about-hero__subtitle {
  max-width: 600px;
  margin: 14px 0 0;
  color: var(--muted);
  font-size: 15px;
  line-height: 1.8;
}

.about-hero__pills {
  margin: 12px 0 0;
  color: var(--muted-2);
  font-size: 13px;
}

.about-bento {
  margin-top: 56px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 40px;
  padding-top: 24px;
  border-top: 1px solid var(--line);
}

.about-bento__badge {
  color: var(--muted-2);
  font-size: 12px;
}

.about-bento__card h2 {
  margin: 6px 0 8px;
  color: var(--ink);
  font-size: 15px;
  font-weight: 600;
}

.about-bento__card p {
  margin: 0;
  color: var(--muted);
  font-size: 13.5px;
  line-height: 1.75;
}

.about-page__layout {
  margin-top: 64px;
  display: grid;
  grid-template-columns: 240px minmax(0, 1fr);
  gap: 80px;
  align-items: start;
}

.about-page__content {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 48px;
}

.about-card h2 {
  margin: 0 0 14px;
  color: var(--ink);
  font-size: 15px;
  font-weight: 600;
}

.about-card > p {
  margin: 0 0 12px;
  color: var(--ink-soft);
  font-size: 15px;
  line-height: 1.9;
}

.about-timeline {
  margin: 0;
  padding: 0;
  list-style: none;
}

.about-timeline__item {
  display: grid;
  grid-template-columns: 180px minmax(0, 1fr);
  gap: 16px;
  padding: 14px 0;
  border-top: 1px solid var(--line);
}

.about-timeline__item:last-child {
  border-bottom: 1px solid var(--line);
}

.about-timeline__period {
  color: var(--muted-2);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}

.about-timeline__item h3 {
  margin: 0;
  color: var(--ink);
  font-size: 14.5px;
  font-weight: 500;
  line-height: 1.55;
}

.about-timeline__item p {
  margin: 2px 0 0;
  color: var(--muted);
  font-size: 13px;
}

.about-page__actions {
  margin-top: 24px;
  display: flex;
  gap: 24px;
  font-size: 13.5px;
}

.about-page__actions a {
  color: var(--ink);
  border-bottom: 1px solid var(--line-strong);
}

.about-page__actions a:hover {
  color: var(--brand);
  border-color: var(--brand);
}

@media (max-width: 860px) {
  .about-page {
    padding-top: 40px;
  }

  .about-bento {
    grid-template-columns: 1fr;
    gap: 24px;
  }

  .about-page__layout {
    grid-template-columns: 1fr;
    gap: 48px;
  }

  .about-timeline__item {
    grid-template-columns: 1fr;
    gap: 4px;
  }
}
</style>
