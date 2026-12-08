<script setup>
import { computed, onMounted, onUnmounted, reactive, ref, watch } from "vue";
import api from "../api/client";
import BlogHero from "../components/BlogHero.vue";
import CategoryTabs from "../components/CategoryTabs.vue";
import ArticleCard from "../components/ArticleCard.vue";
import PaginationNav from "../components/PaginationNav.vue";
import TagCloud from "../components/TagCloud.vue";
import BookmarkSidebar from "../components/BookmarkSidebar.vue";
import FriendLinks from "../components/FriendLinks.vue";

const emit = defineEmits(["open-search"]);

const loading = ref(false);
const error = ref("");
const articles = ref([]);
const categories = ref([]);
const tags = ref([]);
const keywordInput = ref("");
let keywordTimer = null;
let latestRequest = 0;

const pagination = reactive({ page: 1, pageSize: 6, total: 0, totalPages: 0 });
const query = reactive({ category: "", tag: "", keyword: "" });

const hasActiveFilter = computed(() =>
  Boolean(query.category || query.tag || query.keyword)
);

watch(keywordInput, (value) => {
  if (keywordTimer) clearTimeout(keywordTimer);
  keywordTimer = setTimeout(() => {
    query.keyword = value.trim();
    pagination.page = 1;
    fetchArticles();
  }, 300);
});

async function fetchMeta() {
  try {
    const [categoryRes, tagRes] = await Promise.all([
      api.get("/categories"),
      api.get("/tags")
    ]);
    categories.value = categoryRes.data || [];
    tags.value = tagRes.data || [];
  } catch {
    categories.value = [];
    tags.value = [];
  }
}

async function fetchArticles() {
  const request = ++latestRequest;
  loading.value = true;
  error.value = "";
  try {
    const result = await api.get("/articles", {
      params: {
        page: pagination.page,
        pageSize: pagination.pageSize,
        category: query.category || undefined,
        tag: query.tag || undefined,
        keyword: query.keyword || undefined
      }
    });
    if (request !== latestRequest) return;
    articles.value = result.data?.list || [];
    Object.assign(pagination, result.data?.pagination || {});
  } catch (err) {
    if (request !== latestRequest) return;
    error.value = err.message || "文章暂时无法加载";
  } finally {
    if (request === latestRequest) loading.value = false;
  }
}

function scrollToArticles() {
  const el = document.getElementById("articles");
  if (el) {
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function onCategoryChange(category) {
  query.category = category;
  query.tag = "";
  pagination.page = 1;
  fetchArticles();
}

function onTagChange(tag) {
  query.tag = query.tag === tag ? "" : tag;
  query.category = "";
  pagination.page = 1;
  fetchArticles();
  scrollToArticles();
}

function onHeroTopicSelect(topic) {
  keywordInput.value = topic;
  query.keyword = topic;
  query.category = "";
  query.tag = "";
  pagination.page = 1;
  fetchArticles();
  if (topic) scrollToArticles();
}

function clearAllFilters() {
  keywordInput.value = "";
  query.keyword = "";
  query.category = "";
  query.tag = "";
  pagination.page = 1;
  fetchArticles();
}

function onPageChange(page) {
  pagination.page = page;
  fetchArticles();
  scrollToArticles();
}

onMounted(() => {
  fetchMeta();
  fetchArticles();
});

onUnmounted(() => {
  if (keywordTimer) clearTimeout(keywordTimer);
});
</script>

<template>
  <div class="home-page">
    <BlogHero
      v-model:keyword="keywordInput"
      :active-topic="query.keyword"
      @select-topic="onHeroTopicSelect"
      @open-search="emit('open-search')"
    />

    <main class="container home-page__main">
      <section class="atlas-spotlight" aria-labelledby="atlas-spotlight-title">
        <div class="atlas-spotlight__glow" aria-hidden="true"></div>
        <div class="atlas-spotlight__content">
          <div class="atlas-spotlight__meta">
            <span class="atlas-spotlight__badge">✦ INTERACTIVE REACT ATLAS</span>
            <span class="atlas-spotlight__stats">7 CONSTELLATIONS · 72 PROJECTS &amp; PROFILERS · 88 SYNAPSES</span>
          </div>
          <h2 id="atlas-spotlight-title">
            AI Infra 全景记忆星图 <span>· Neural Memory Atlas</span>
          </h2>
          <p class="atlas-spotlight__desc">
            以力导向星云记忆图谱串联现代 AI 基础设施全栈：涵盖
            <strong>算子 DSL（Triton / CuTe DSL / TileLang / Helion / Mirage）</strong>、
            <strong>核心算子库（FlashInfer / FA4 / DeepGEMM / FlashMLA / Liger）</strong>、
            <strong>PD 分离推理（vLLM / SGLang / Dynamo / Mooncake / NIXL）</strong>、
            <strong>RLVR 强化学习与 MoE 通信（verl / Slime / AReaL / DeepEP / 3FS）</strong> 以及
            <strong>闭源+开源性能剖析工具链（Nsight Systems &amp; Compute / Proton / HTA / Memory Viz）</strong>。
          </p>
          <div class="atlas-spotlight__pills">
            <span># 60fps 力导向星图</span>
            <span># 五大实战自动巡航回路</span>
            <span># 1H/2H 跨层记忆扩散</span>
            <span># 开源 + 闭源剖析 SOP</span>
          </div>
        </div>
        <div class="atlas-spotlight__cta">
          <a href="/ai-infra/" class="atlas-spotlight__btn">
            进入全屏交互星图 <span aria-hidden="true">↗</span>
          </a>
        </div>
      </section>

      <div class="home-layout">
        <section id="articles" class="home-journal" aria-labelledby="articles-title">
          <div class="home-journal__heading">
            <div class="home-journal__heading-top">
              <div>
                <p class="home-kicker">ARTICLES &amp; TUTORIALS</p>
                <h2 id="articles-title">文章与技术笔记<span>.</span></h2>
              </div>
              <span v-if="pagination.total" class="home-journal__count">
                {{ String(pagination.total).padStart(2, "0") }} 篇笔记
              </span>
            </div>
            <p>深入理解系统原理，也记录真实的工程实践与性能实验。</p>
          </div>

          <div v-if="hasActiveFilter" class="home-filter-banner" role="status">
            <div class="home-filter-banner__pills">
              <span class="home-filter-banner__label">当前筛选：</span>
              <span v-if="query.category" class="home-filter-pill">
                分类 · {{ query.category }}
              </span>
              <span v-if="query.tag" class="home-filter-pill">
                标签 · #{{ query.tag }}
              </span>
              <span v-if="query.keyword" class="home-filter-pill">
                关键词 · “{{ query.keyword }}”
              </span>
            </div>
            <button type="button" class="home-filter-clear" @click="clearAllFilters">
              清除筛选 ×
            </button>
          </div>

          <p v-if="error" role="alert" class="status status--error">
            {{ error }}
          </p>

          <div v-else-if="loading" class="home-journal__list" aria-busy="true" aria-label="正在加载文章">
            <div v-for="n in 3" :key="n" class="journal-skeleton">
              <div class="skeleton-line" style="width: 34%; height: 14px"></div>
              <div class="skeleton-line" style="width: 78%; height: 26px; margin-top: 14px"></div>
              <div class="skeleton-line" style="width: 96%; height: 15px; margin-top: 14px"></div>
              <div class="skeleton-line" style="width: 68%; height: 15px; margin-top: 9px"></div>
            </div>
          </div>

          <template v-else>
            <div v-if="articles.length" class="home-journal__list">
              <ArticleCard
                v-for="(article, idx) in articles"
                :key="article.id || article.slug"
                :article="article"
                :index="idx"
                @select-category="onCategoryChange"
                @select-tag="onTagChange"
              />
            </div>
            <div v-else class="status home-empty">
              <p>还没有找到匹配的文章，试试其他关键词或分类。</p>
              <button
                v-if="hasActiveFilter"
                type="button"
                class="home-empty__reset"
                @click="clearAllFilters"
              >
                查看全部文章
              </button>
            </div>
            <PaginationNav
              :current="pagination.page"
              :total-pages="pagination.totalPages"
              @change="onPageChange"
            />
          </template>
        </section>

        <aside class="home-rail" aria-label="文章导航与网站收藏">
          <section class="home-rail__section" aria-labelledby="categories-heading">
            <p class="home-kicker">EXPLORE</p>
            <h2 id="categories-heading">按主题浏览<span>.</span></h2>
            <CategoryTabs
              :categories="categories"
              :active-category="query.category"
              @change="onCategoryChange"
            />
          </section>
          <BookmarkSidebar />
          <FriendLinks />
          <div v-if="tags.length" class="home-rail__tags">
            <TagCloud
              :tags="tags"
              :active-tag="query.tag"
              @change="onTagChange"
            />
          </div>
        </aside>
      </div>

      <footer class="home-outro">
        <span>Learning in public · Exploring GPUs, AI Infra &amp; Cryptographic Systems.</span>
        <router-link to="/about">
          更多关于我 <span aria-hidden="true">↗</span>
        </router-link>
      </footer>
    </main>
  </div>
</template>

<style scoped>
.home-page__main {
  width: min(1190px, 92vw);
  padding-top: 40px;
  padding-bottom: 85px;
}

.atlas-spotlight {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 28px;
  margin-bottom: 40px;
  padding: 26px 30px;
  border-radius: 22px;
  background: linear-gradient(135deg, #070d1f 0%, #101b3b 55%, #17234b 100%);
  border: 1px solid rgba(56, 189, 248, 0.32);
  box-shadow: 0 18px 42px rgba(10, 18, 46, 0.18);
  color: #f8fafc;
}

.atlas-spotlight__glow {
  position: absolute;
  right: -80px;
  top: -80px;
  width: 280px;
  height: 280px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(56, 189, 248, 0.25), transparent 70%);
  pointer-events: none;
}

.atlas-spotlight__content {
  position: relative;
  z-index: 1;
  min-width: 0;
  flex: 1;
}

.atlas-spotlight__meta {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.atlas-spotlight__badge {
  padding: 4px 11px;
  border-radius: 999px;
  background: linear-gradient(90deg, #38bdf8, #34d399);
  color: #05101f;
  font: 800 11px/1.3 "Space Grotesk", sans-serif;
  letter-spacing: 0.06em;
}

.atlas-spotlight__stats {
  color: #94a3b8;
  font: 600 11px/1.3 "JetBrains Mono", monospace;
}

.atlas-spotlight h2 {
  margin: 0 0 9px;
  color: #ffffff;
  font: 800 clamp(20px, 2.2vw, 25px)/1.35 "Space Grotesk", "Noto Sans SC", sans-serif;
  letter-spacing: -0.025em;
}

.atlas-spotlight h2 span {
  color: #7dd3fc;
  font-weight: 700;
}

.atlas-spotlight__desc {
  margin: 0 0 14px;
  color: #cbd5e1;
  font-size: 13.5px;
  line-height: 1.75;
}

.atlas-spotlight__desc strong {
  color: #f1f5f9;
  font-weight: 600;
}

.atlas-spotlight__pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.atlas-spotlight__pills span {
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.13);
  border: 1px solid rgba(56, 189, 248, 0.24);
  color: #bae6fd;
  font: 600 11.5px/1.4 "DM Sans", "Noto Sans SC", sans-serif;
}

.atlas-spotlight__cta {
  position: relative;
  z-index: 1;
  flex-shrink: 0;
}

.atlas-spotlight__btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 12px 22px;
  border-radius: 14px;
  background: linear-gradient(135deg, #38bdf8, #818cf8);
  color: #050814;
  font: 800 13.5px/1 "DM Sans", "Noto Sans SC", sans-serif;
  box-shadow: 0 8px 24px rgba(56, 189, 248, 0.35);
  transition: transform 0.2s ease, filter 0.2s ease;
  white-space: nowrap;
}

.atlas-spotlight__btn:hover {
  transform: translateY(-2px);
  filter: brightness(1.08);
}

@media (max-width: 780px) {
  .atlas-spotlight {
    flex-direction: column;
    align-items: flex-start;
    padding: 22px 20px;
  }

  .atlas-spotlight__cta,
  .atlas-spotlight__btn {
    width: 100%;
    justify-content: center;
  }
}

.home-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  align-items: start;
  gap: clamp(36px, 4.6vw, 68px);
}

.home-journal {
  min-width: 0;
  scroll-margin-top: 90px;
}

.home-kicker {
  margin: 0 0 10px;
  color: var(--brand);
  font: 800 11px/1.5 "Space Grotesk", sans-serif;
  letter-spacing: 0.14em;
}

.home-journal__heading {
  padding: 0 0 22px;
  margin-bottom: 22px;
  border-bottom: 1px solid var(--line);
}

.home-journal__heading-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 16px;
  flex-wrap: wrap;
}

.home-journal__heading h2 {
  margin: 0 0 8px;
  color: var(--ink);
  font-size: clamp(29px, 3vw, 40px);
  font-weight: 800;
  letter-spacing: -0.045em;
  line-height: 1.3;
}

.home-journal__heading h2 span,
.home-rail__section h2 span {
  color: var(--brand);
}

.home-journal__count {
  padding: 5px 12px;
  border-radius: 999px;
  background: var(--brand-2-soft);
  color: var(--brand-2);
  font: 800 12px/1.4 "Space Grotesk", "Noto Sans SC", sans-serif;
  margin-bottom: 10px;
}

.home-journal__heading > p:last-child {
  font-size: 14.5px;
  color: var(--muted);
  line-height: 1.75;
  margin: 0;
}

.home-filter-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 18px;
  padding: 11px 15px;
  border-radius: 14px;
  border: 1px solid var(--line-strong);
  background: var(--bg-subtle);
}

.home-filter-banner__pills {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 12.5px;
}

.home-filter-banner__label {
  color: var(--muted);
  font-weight: 600;
}

.home-filter-pill {
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--brand-2);
  color: #ffffff;
  font-size: 11.5px;
  font-weight: 700;
}

.home-filter-clear {
  cursor: pointer;
  border: 0;
  border-radius: 8px;
  padding: 5px 10px;
  background: var(--card);
  color: var(--brand);
  font-size: 12px;
  font-weight: 700;
}

.home-journal__list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.journal-skeleton {
  padding: 26px;
  border-radius: 20px;
  border: 1px solid var(--line);
  background: var(--card);
}

.home-empty p {
  margin: 0 0 14px;
}

.home-empty__reset {
  cursor: pointer;
  border: 0;
  border-radius: 10px;
  padding: 9px 16px;
  background: var(--brand-2);
  color: #ffffff;
  font-size: 13px;
  font-weight: 700;
}

.home-rail {
  display: flex;
  flex-direction: column;
  gap: 28px;
  min-width: 0;
}

.home-rail__section {
  padding: 0 0 26px;
  border-bottom: 1px solid var(--line);
}

.home-rail__section h2 {
  margin: 0 0 16px;
  color: var(--ink);
  font-size: 20px;
  font-weight: 800;
  letter-spacing: -0.025em;
}

.home-rail__tags :deep(.tags) {
  padding: 16px 0 0;
  background: transparent;
  border: 0;
  box-shadow: none;
  border-top: 1px solid var(--line);
  border-radius: 0;
}

.home-rail__tags :deep(.tags h3) {
  color: var(--ink);
  font-size: 17px;
}

.home-outro {
  margin-top: 60px;
  padding-top: 26px;
  border-top: 1px solid var(--line);
  display: flex;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
  color: var(--muted);
  font: 500 12.5px/1.6 "DM Sans", "Noto Sans SC", sans-serif;
}

.home-outro a {
  color: var(--brand-2);
  font-weight: 800;
}

@media (max-width: 900px) {
  .home-layout {
    grid-template-columns: 1fr;
    gap: 42px;
  }

  .home-page__main {
    padding-top: 24px;
  }
}
</style>
