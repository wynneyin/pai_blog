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
      <a href="/ai-infra/" class="atlas-link">
        <span class="atlas-link__title">AI Infra 全景记忆星图</span>
        <span class="atlas-link__desc">
          用一张交互图谱串起算子 DSL、核心算子库、PD 分离推理、RL 训练与性能剖析工具链。
        </span>
        <span class="atlas-link__arrow" aria-hidden="true">→</span>
      </a>

      <div class="home-layout">
        <section id="articles" class="home-journal" aria-labelledby="articles-title">
          <header class="home-journal__heading">
            <h2 id="articles-title">文章</h2>
            <span v-if="pagination.total" class="home-journal__count">
              {{ pagination.total }} 篇
            </span>
          </header>

          <div v-if="hasActiveFilter" class="home-filter" role="status">
            <span>
              <template v-if="query.category">分类「{{ query.category }}」</template>
              <template v-if="query.tag">标签「{{ query.tag }}」</template>
              <template v-if="query.keyword">搜索「{{ query.keyword }}」</template>
            </span>
            <button type="button" @click="clearAllFilters">清除</button>
          </div>

          <p v-if="error" role="alert" class="status status--error">
            {{ error }}
          </p>

          <div v-else-if="loading" class="home-journal__list" aria-busy="true" aria-label="正在加载文章">
            <div v-for="n in 4" :key="n" class="journal-skeleton">
              <div class="skeleton-line" style="width: 22%; height: 12px"></div>
              <div class="skeleton-line" style="width: 64%; height: 20px; margin-top: 12px"></div>
              <div class="skeleton-line" style="width: 92%; height: 13px; margin-top: 12px"></div>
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
              <p>没有找到匹配的文章。</p>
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
          <section aria-labelledby="categories-heading">
            <h2 id="categories-heading" class="section-label">分类</h2>
            <CategoryTabs
              :categories="categories"
              :active-category="query.category"
              @change="onCategoryChange"
            />
          </section>
          <TagCloud
            v-if="tags.length"
            :tags="tags"
            :active-tag="query.tag"
            @change="onTagChange"
          />
          <BookmarkSidebar />
          <FriendLinks />
        </aside>
      </div>

      <footer class="home-outro">
        <span>© Wynne · Learning in public</span>
        <router-link to="/about">关于我</router-link>
      </footer>
    </main>
  </div>
</template>

<style scoped>
.home-page__main {
  padding-top: 48px;
  padding-bottom: 64px;
}

.atlas-link {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: baseline;
  gap: 16px;
  margin-bottom: 56px;
  padding: 14px 0;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
  font-size: 13.5px;
}

.atlas-link__title {
  color: var(--ink);
  font-weight: 600;
  white-space: nowrap;
}

.atlas-link__desc {
  color: var(--muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.atlas-link__arrow {
  color: var(--muted);
  transition: transform 0.15s ease, color 0.15s ease;
}

.atlas-link:hover .atlas-link__title,
.atlas-link:hover .atlas-link__arrow {
  color: var(--brand);
}

.atlas-link:hover .atlas-link__arrow {
  transform: translateX(3px);
}

.home-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 220px;
  align-items: start;
  gap: 80px;
}

.home-journal {
  min-width: 0;
  scroll-margin-top: 80px;
}

.home-journal__heading {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line);
}

.home-journal__heading h2 {
  margin: 0;
  color: var(--ink);
  font-size: 15px;
  font-weight: 600;
}

.home-journal__count {
  color: var(--muted-2);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}

.home-filter {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
  color: var(--muted);
  font-size: 13px;
}

.home-filter button {
  border: 0;
  background: none;
  padding: 0;
  color: var(--ink);
  font-size: 13px;
  cursor: pointer;
}

.home-filter button:hover {
  color: var(--brand);
}

.home-journal__list {
  display: flex;
  flex-direction: column;
}

.journal-skeleton {
  padding: 26px 0;
  border-bottom: 1px solid var(--line);
}

.home-empty p {
  margin: 0 0 12px;
}

.home-empty__reset {
  border: 0;
  background: none;
  padding: 0;
  color: var(--ink);
  font-size: 13px;
  text-decoration: underline;
  text-underline-offset: 4px;
  cursor: pointer;
}

.home-rail {
  display: flex;
  flex-direction: column;
  gap: 40px;
  min-width: 0;
  padding-top: 4px;
}

.home-outro {
  margin-top: 96px;
  padding-top: 20px;
  border-top: 1px solid var(--line);
  display: flex;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
  color: var(--muted-2);
  font-size: 12.5px;
}

.home-outro a {
  color: var(--muted);
}

.home-outro a:hover {
  color: var(--ink);
}

@media (max-width: 900px) {
  .home-layout {
    grid-template-columns: 1fr;
    gap: 56px;
  }

  .home-page__main {
    padding-top: 32px;
  }
}

@media (max-width: 640px) {
  .atlas-link {
    grid-template-columns: minmax(0, 1fr) auto;
    margin-bottom: 40px;
  }

  .atlas-link__desc {
    grid-column: 1 / -1;
    grid-row: 2;
    white-space: normal;
  }
}
</style>
