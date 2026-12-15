<script setup>
import dayjs from "dayjs";
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import api from "../api/client";
import KnowledgeGraph from "../components/KnowledgeGraph.vue";
import { sanitizeHtmlDocument } from "../utils/sanitizeHtml";

const route = useRoute();
const router = useRouter();

const loading = ref(false);
const error = ref("");
const article = ref(null);
const tocItems = ref([]);
const relatedArticles = ref([]);
const relatedTags = ref([]);
const activeHeadingId = ref("");
const readingProgress = ref(0);
const linkCopied = ref(false);

const articleRef = ref(null);
const contentRef = ref(null);

const readingStats = computed(() => {
  if (!article.value?.content) return { words: 0, minutes: 1 };
  const plain = article.value.content
    .replace(/<pre[\s\S]*?<\/pre>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const cjk = (plain.match(/[\u4e00-\u9fa5]/g) || []).length;
  const latin = (plain.replace(/[\u4e00-\u9fa5]/g, " ").match(/\b\w+\b/g) || []).length;
  const total = cjk + latin;
  const minutes = Math.max(1, Math.round(total / 340));
  return { words: total, minutes };
});

function slugify(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\u4e00-\u9fa5\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function buildTocAndContent(html) {
  if (!html) {
    return { content: "", toc: [] };
  }

  const doc = sanitizeHtmlDocument(html);
  const headings = Array.from(doc.querySelectorAll("h2, h3, h4"));
  const idCount = new Map();
  const toc = [];

  headings.forEach((heading) => {
    const text = heading.textContent?.trim();
    if (!text) return;

    const baseId = slugify(text) || "section";
    const next = (idCount.get(baseId) || 0) + 1;
    idCount.set(baseId, next);
    const id = next === 1 ? baseId : `${baseId}-${next}`;

    heading.id = id;
    toc.push({
      id,
      text,
      level: Number(heading.tagName.slice(1))
    });
  });

  return { content: doc.body.innerHTML, toc };
}

function detectCodeLanguage(codeEl) {
  if (!codeEl) return "CODE";
  const cls = codeEl.className || "";
  const match = cls.match(/(?:language-|lang-)([a-z0-9_+-]+)/i);
  if (match && match[1]) return match[1].toUpperCase();
  return "CODE";
}

function enhanceCodeBlocks() {
  const root = contentRef.value;
  if (!root) return;
  const pres = Array.from(root.querySelectorAll("pre"));
  pres.forEach((pre) => {
    if (pre.parentElement?.classList.contains("code-window")) return;

    const codeEl = pre.querySelector("code");
    const lang = detectCodeLanguage(codeEl);

    const wrapper = document.createElement("div");
    wrapper.className = "code-window";

    const bar = document.createElement("div");
    bar.className = "code-window__bar";

    const langBadge = document.createElement("span");
    langBadge.className = "code-window__lang";
    langBadge.textContent = lang === "CODE" ? "" : lang;

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "code-window__copy";
    copyBtn.textContent = "复制";
    copyBtn.addEventListener("click", async () => {
      const rawText = (codeEl || pre).innerText || "";
      try {
        await navigator.clipboard.writeText(rawText);
        copyBtn.textContent = "已复制";
        copyBtn.classList.add("code-window__copy--done");
        setTimeout(() => {
          copyBtn.textContent = "复制";
          copyBtn.classList.remove("code-window__copy--done");
        }, 1800);
      } catch {
        copyBtn.textContent = "复制失败";
      }
    });

    bar.appendChild(langBadge);
    bar.appendChild(copyBtn);

    pre.classList.add("code-window__pre");
    pre.parentNode?.insertBefore(wrapper, pre);
    wrapper.appendChild(bar);
    wrapper.appendChild(pre);
  });
}

function updateScrollTracking() {
  const el = articleRef.value;
  if (el) {
    const rect = el.getBoundingClientRect();
    const viewportH = window.innerHeight;
    const totalScrollable = Math.max(1, el.offsetHeight - viewportH * 0.55);
    const scrolled = Math.max(0, -rect.top + 96);
    readingProgress.value = Math.min(
      100,
      Math.round((scrolled / totalScrollable) * 100)
    );
  }

  if (!tocItems.value.length || !contentRef.value) return;
  let currentId = tocItems.value[0]?.id || "";
  for (const item of tocItems.value) {
    const headingEl = document.getElementById(item.id);
    if (!headingEl) continue;
    const top = headingEl.getBoundingClientRect().top;
    if (top <= 132) {
      currentId = item.id;
    } else {
      break;
    }
  }
  activeHeadingId.value = currentId;
}

function countCommonTags(articleItem, tagSet) {
  if (!Array.isArray(articleItem.tags)) return 0;
  return articleItem.tags.reduce(
    (count, tag) => (tagSet.has(tag) ? count + 1 : count),
    0
  );
}

async function fetchRelatedArticles(currentArticle) {
  const tags = Array.isArray(currentArticle.tags)
    ? currentArticle.tags.filter(Boolean)
    : [];
  relatedTags.value = tags;

  if (!tags.length) {
    relatedArticles.value = [];
    return;
  }

  const tagSet = new Set(tags);
  const requests = tags.slice(0, 3).map((tag) =>
    api
      .get("/articles", {
        params: {
          tag,
          page: 1,
          pageSize: 8
        }
      })
      .catch(() => null)
  );

  const responses = await Promise.all(requests);
  const articleMap = new Map();

  responses.forEach((res) => {
    const list = res?.data?.list || [];
    list.forEach((item) => {
      if (!item?.slug || item.slug === currentArticle.slug) return;
      if (!articleMap.has(item.slug)) {
        articleMap.set(item.slug, item);
      }
    });
  });

  relatedArticles.value = Array.from(articleMap.values())
    .sort((a, b) => countCommonTags(b, tagSet) - countCommonTags(a, tagSet))
    .slice(0, 6);
}

async function fetchArticle(slug) {
  loading.value = true;
  error.value = "";
  readingProgress.value = 0;
  relatedArticles.value = [];
  relatedTags.value = [];
  try {
    const result = await api.get(`/articles/${slug}`);
    const parsed = buildTocAndContent(result.data.content);
    article.value = {
      ...result.data,
      content: parsed.content
    };
    tocItems.value = parsed.toc;
    activeHeadingId.value = parsed.toc[0]?.id || "";
    await nextTick();
    enhanceCodeBlocks();
    updateScrollTracking();
    await fetchRelatedArticles(result.data);
  } catch (err) {
    error.value = err.message;
    tocItems.value = [];
    relatedArticles.value = [];
    relatedTags.value = [];
  } finally {
    loading.value = false;
    await nextTick();
    enhanceCodeBlocks();
    updateScrollTracking();
  }
}

async function copyArticleLink() {
  try {
    await navigator.clipboard.writeText(window.location.href);
    linkCopied.value = true;
    setTimeout(() => {
      linkCopied.value = false;
    }, 2000);
  } catch {
    /* ignore */
  }
}

watch(
  () => route.params.slug,
  (slug) => {
    if (slug) {
      fetchArticle(String(slug));
    }
  }
);

onMounted(() => {
  fetchArticle(String(route.params.slug));
  window.addEventListener("scroll", updateScrollTracking, { passive: true });
  window.addEventListener("resize", updateScrollTracking, { passive: true });
});

onUnmounted(() => {
  window.removeEventListener("scroll", updateScrollTracking);
  window.removeEventListener("resize", updateScrollTracking);
});
</script>

<template>
  <main class="container article-page">
    <div
      v-if="article"
      class="reading-progress"
      role="progressbar"
      aria-label="文章阅读进度"
      :aria-valuenow="readingProgress"
      aria-valuemin="0"
      aria-valuemax="100"
    >
      <div
        class="reading-progress__bar"
        :style="{ transform: `scaleX(${readingProgress / 100})` }"
      ></div>
    </div>

    <router-link to="/" class="article-page__back">
      <span aria-hidden="true">←</span> 文章列表
    </router-link>

    <p v-if="error" class="status status--error">{{ error }}</p>

    <div v-else-if="loading" class="article-skeleton" aria-busy="true">
      <div class="skeleton-line" style="width: 80px; height: 14px"></div>
      <div class="skeleton-line" style="width: 72%; height: 32px; margin-top: 16px"></div>
      <div class="skeleton-line" style="width: 40%; height: 14px; margin-top: 16px"></div>
      <div class="skeleton-line" style="width: 100%; height: 15px; margin-top: 48px"></div>
      <div class="skeleton-line" style="width: 94%; height: 15px; margin-top: 14px"></div>
      <div class="skeleton-line" style="width: 82%; height: 15px; margin-top: 14px"></div>
    </div>

    <div v-else-if="article" class="article-layout">
      <aside
        class="article-toc"
        :style="tocItems.length ? '' : 'visibility:hidden'"
      >
        <h2>目录</h2>
        <nav aria-label="文章章节导航">
          <a
            v-for="item in tocItems"
            :key="item.id"
            :href="`#${item.id}`"
            :class="[
              `article-toc__item article-toc__item--h${item.level}`,
              { 'article-toc__item--active': activeHeadingId === item.id }
            ]"
          >
            {{ item.text }}
          </a>
        </nav>
      </aside>

      <article ref="articleRef" class="article">
        <header class="article__header">
          <span>{{ article.category || "笔记" }}</span>
          <h1>{{ article.title }}</h1>
          <div class="article__meta">
            <span>{{ article.author || "Wynne" }}</span>
            <span aria-hidden="true">·</span>
            <time :datetime="article.createdAt">
              {{ dayjs(article.createdAt).format("YYYY-MM-DD") }}
            </time>
            <span aria-hidden="true">·</span>
            <span>{{ readingStats.words }} 字</span>
            <span aria-hidden="true">·</span>
            <span>{{ readingStats.minutes }} 分钟</span>
            <template v-if="article.views != null">
              <span aria-hidden="true">·</span>
              <span>{{ article.views }} 次阅读</span>
            </template>
          </div>
        </header>

        <section
          ref="contentRef"
          class="markdown-content"
          v-html="article.content"
        ></section>

        <footer class="article__footer">
          <div v-if="article.tags?.length" class="article__tags">
            <span v-for="tag in article.tags" :key="tag">#{{ tag }}</span>
          </div>
          <button
            type="button"
            class="article__share-btn"
            @click="copyArticleLink"
          >
            {{ linkCopied ? "已复制链接" : "复制链接" }}
          </button>
        </footer>
      </article>

      <aside class="article-related">
        <section v-if="relatedArticles.length">
          <h2>相关文章</h2>
          <nav class="article-related__list">
            <router-link
              v-for="item in relatedArticles"
              :key="item.slug"
              :to="`/article/${item.slug}`"
              class="article-related__item"
            >
              <p>{{ item.title }}</p>
              <small>{{ dayjs(item.createdAt).format("YYYY-MM-DD") }}</small>
            </router-link>
          </nav>
        </section>

        <KnowledgeGraph
          :current-slug="article.slug"
          @navigate="(slug) => router.push(`/article/${slug}`)"
        />
      </aside>
    </div>
  </main>
</template>

<style scoped>
.reading-progress {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  z-index: 80;
  pointer-events: none;
}

.reading-progress__bar {
  height: 100%;
  background: var(--ink);
  opacity: 0.6;
  transform-origin: left center;
  transition: transform 0.1s linear;
}

.article-skeleton {
  max-width: 720px;
  margin: 0 auto;
}

.article__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  color: var(--muted);
  font-size: 13px;
}

.article__footer {
  margin-top: 56px;
  padding-top: 20px;
  border-top: 1px solid var(--line);
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.article__share-btn {
  margin-left: auto;
  border: 0;
  background: none;
  padding: 0;
  color: var(--muted);
  font-size: 13px;
  cursor: pointer;
}

.article__share-btn:hover {
  color: var(--ink);
}

</style>
