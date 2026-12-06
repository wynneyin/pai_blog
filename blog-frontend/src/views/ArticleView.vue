<script setup>
import dayjs from "dayjs";
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import api from "../api/client";
import KnowledgeGraph from "../components/KnowledgeGraph.vue";
import BookmarkSidebar from "../components/BookmarkSidebar.vue";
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

    const left = document.createElement("div");
    left.style.display = "inline-flex";
    left.style.alignItems = "center";

    const dots = document.createElement("span");
    dots.className = "code-window__dots";
    dots.setAttribute("aria-hidden", "true");
    dots.innerHTML = "<i></i><i></i><i></i>";

    const langBadge = document.createElement("span");
    langBadge.className = "code-window__lang";
    langBadge.textContent = lang;

    left.appendChild(dots);
    left.appendChild(langBadge);

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "code-window__copy";
    copyBtn.textContent = "复制代码";
    copyBtn.addEventListener("click", async () => {
      const rawText = (codeEl || pre).innerText || "";
      try {
        await navigator.clipboard.writeText(rawText);
        copyBtn.textContent = "已复制 ✓";
        copyBtn.classList.add("code-window__copy--done");
        setTimeout(() => {
          copyBtn.textContent = "复制代码";
          copyBtn.classList.remove("code-window__copy--done");
        }, 1800);
      } catch {
        copyBtn.textContent = "复制失败";
      }
    });

    bar.appendChild(left);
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
        :style="{ width: `${readingProgress}%` }"
      ></div>
    </div>

    <router-link to="/" class="article-page__back">
      <span aria-hidden="true">←</span> 返回文章列表
    </router-link>

    <p v-if="error" class="status status--error">{{ error }}</p>

    <div v-else-if="loading" class="article-skeleton" aria-busy="true">
      <div class="skeleton-line" style="width: 110px; height: 22px"></div>
      <div class="skeleton-line" style="width: 72%; height: 42px; margin-top: 18px"></div>
      <div class="skeleton-line" style="width: 44%; height: 16px; margin-top: 16px"></div>
      <div class="skeleton-line" style="width: 100%; height: 18px; margin-top: 36px"></div>
      <div class="skeleton-line" style="width: 94%; height: 18px; margin-top: 12px"></div>
      <div class="skeleton-line" style="width: 82%; height: 18px; margin-top: 12px"></div>
    </div>

    <div v-else-if="article" class="article-layout">
      <aside
        class="article-toc"
        :style="tocItems.length ? '' : 'visibility:hidden'"
      >
        <div class="article-toc__head">
          <h2>文章目录</h2>
          <span class="article-toc__percent">{{ readingProgress }}%</span>
        </div>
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
          <span>{{ article.category || "技术笔记" }}</span>
          <h1>{{ article.title }}</h1>
          <div class="article__meta">
            <span class="article__author">{{ article.author || "Wynne" }}</span>
            <span aria-hidden="true">·</span>
            <time :datetime="article.createdAt">
              {{ dayjs(article.createdAt).format("YYYY-MM-DD HH:mm") }}
            </time>
            <span aria-hidden="true">·</span>
            <span>约 {{ readingStats.words }} 字</span>
            <span aria-hidden="true">·</span>
            <span class="article__read-time">预计 {{ readingStats.minutes }} 分钟读完</span>
            <template v-if="article.views != null">
              <span aria-hidden="true">·</span>
              <span>{{ article.views }} 阅读</span>
            </template>
          </div>
          <div v-if="article.tags?.length" class="article__tags">
            <span v-for="tag in article.tags" :key="tag">#{{ tag }}</span>
          </div>
        </header>

        <section
          ref="contentRef"
          class="markdown-content"
          v-html="article.content"
        ></section>

        <footer class="article__footer">
          <div class="article__footer-note">
            <strong>感谢阅读</strong>
            <span>如果这篇工程笔记对你有启发，欢迎分享或去 GitHub 交流。</span>
          </div>
          <button
            type="button"
            class="article__share-btn"
            @click="copyArticleLink"
          >
            {{ linkCopied ? "链接已复制 ✓" : "复制文章链接 ↗" }}
          </button>
        </footer>
      </article>

      <aside v-if="relatedArticles.length || article" class="article-related">
        <KnowledgeGraph
          v-if="article"
          :current-slug="article.slug"
          @navigate="(slug) => router.push(`/article/${slug}`)"
        />

        <div class="article-related__divider" aria-hidden="true"></div>

        <template v-if="relatedArticles.length">
          <h2>相关推荐</h2>
          <div class="article-related__tags">
            <span v-for="tag in relatedTags" :key="tag">#{{ tag }}</span>
          </div>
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
          <div class="article-related__divider" aria-hidden="true"></div>
        </template>

        <BookmarkSidebar embedded />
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
  height: 3.5px;
  z-index: 80;
  background: transparent;
  pointer-events: none;
}

.reading-progress__bar {
  height: 100%;
  background: linear-gradient(90deg, #523aab 0%, #c13a7f 55%, #38bdf8 100%);
  box-shadow: 0 0 12px rgba(193, 58, 127, 0.45);
  transition: width 0.1s linear;
}

.article-skeleton {
  max-width: 860px;
  margin: 12px auto;
  padding: 36px;
  border-radius: 26px;
  border: 1px solid var(--line);
  background: var(--card);
}

.article-toc__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.article-toc__head h2 {
  margin: 0;
}

.article-toc__percent {
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--brand-2-soft);
  color: var(--brand-2);
  font: 700 10.5px/1.4 "JetBrains Mono", monospace;
}

.article__author {
  font-weight: 700;
  color: var(--ink);
}

.article__read-time {
  color: var(--brand-2);
  font-weight: 700;
}

.article__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 14px;
}

.article__tags span {
  padding: 4px 10px;
  border-radius: 8px;
  background: var(--bg-subtle);
  border: 1px solid var(--line);
  color: var(--muted);
  font: 600 11.5px/1.3 "JetBrains Mono", monospace;
}

.article__footer {
  margin-top: 42px;
  padding-top: 24px;
  border-top: 1px solid var(--line);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.article__footer-note strong {
  display: block;
  font-size: 15px;
  color: var(--ink);
}

.article__footer-note span {
  display: block;
  margin-top: 4px;
  font-size: 13px;
  color: var(--muted);
}

.article__share-btn {
  cursor: pointer;
  border: 1px solid var(--line-strong);
  border-radius: 11px;
  background: var(--bg-subtle);
  color: var(--brand-2);
  padding: 9px 15px;
  font: 700 12.5px/1.3 "DM Sans", "Noto Sans SC", sans-serif;
  transition: all 0.18s ease;
}

.article__share-btn:hover {
  background: var(--brand-2);
  border-color: var(--brand-2);
  color: #ffffff;
}

.article-related {
  max-height: calc(100vh - 114px);
  overflow-y: auto;
  scrollbar-width: thin;
}

.article-related__divider {
  margin: 18px 0;
  border-top: 1px solid var(--line);
}

@media (max-width: 1120px) {
  .article-related {
    max-height: none;
    overflow: visible;
  }
}
</style>
