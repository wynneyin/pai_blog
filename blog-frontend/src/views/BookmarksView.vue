<script setup>
import { computed, ref } from "vue";
import { bookmarks } from "../data/bookmarks";

const keyword = ref("");
const category = ref("全部");
const categories = ["全部", ...new Set(bookmarks.map((site) => site.category))];

const filtered = computed(() => {
  const query = keyword.value.trim().toLocaleLowerCase();
  return bookmarks.filter(
    (site) =>
      (category.value === "全部" || site.category === category.value) &&
      [site.name, site.description, site.url, site.category]
        .join(" ")
        .toLocaleLowerCase()
        .includes(query)
  );
});

const hostname = (url) => new URL(url).hostname.replace(/^www\./, "");

function reset() {
  keyword.value = "";
  category.value = "全部";
}
</script>

<template>
  <main class="container bookmarks-page">
    <router-link to="/" class="article-page__back">
      <span aria-hidden="true">←</span> 返回首页
    </router-link>

    <header class="collection-intro">
      <div>
        <p class="collection-eyebrow">BOOKMARKS / 网络书签与科研工具箱</p>
        <h1>值得反复打开的网站<span>。</span></h1>
        <p class="collection-description">
          把好用的 GPU 剖析工具、常读的架构文档和有趣的工程发现，收进同一个角落。
        </p>
      </div>
      <div class="collection-total">
        <strong>{{ bookmarks.length.toString().padStart(2, "0") }}</strong>
        <span>个精选站点 · 持续收录</span>
      </div>
    </header>

    <section class="collection-toolbar" aria-label="筛选收藏">
      <div class="collection-filters" role="group" aria-label="网站分类">
        <button
          v-for="item in categories"
          :key="item"
          type="button"
          :aria-pressed="category === item"
          :class="{ selected: category === item }"
          @click="category = item"
        >
          {{ item }}
        </button>
      </div>
      <label class="collection-search">
        <span class="sr-only">搜索收藏网站</span>
        <span aria-hidden="true">⌕</span>
        <input
          v-model="keyword"
          type="search"
          placeholder="搜索名称、描述或网址…"
        />
      </label>
    </section>

    <p class="collection-caption" role="status" aria-live="polite">
      {{ category === "全部" ? "所有收藏" : category }}
      <span>/ {{ filtered.length }} 个网站</span>
    </p>

    <div v-if="filtered.length" class="bookmark-grid">
      <a
        v-for="site in filtered"
        :key="site.url"
        :href="site.url"
        target="_blank"
        rel="noopener noreferrer"
        class="bookmark-card"
        :style="{ '--mark-color': site.color }"
        :aria-label="`${site.name}（在新标签页打开）`"
      >
        <div class="bookmark-card__top">
          <span class="bookmark-mark">{{ site.mark }}</span>
          <span class="bookmark-category">{{ site.category }}</span>
          <span class="bookmark-arrow" aria-hidden="true">↗</span>
        </div>
        <h2>{{ site.name }}</h2>
        <p>{{ site.description }}</p>
        <div class="bookmark-card__bottom">
          <span>{{ hostname(site.url) }}</span>
          <span>访问网站 ↗</span>
        </div>
      </a>
    </div>

    <div v-else class="collection-empty">
      <span aria-hidden="true">⌕</span>
      <h2>还没有找到这个网站</h2>
      <p>换个关键词，或看看其他分类。</p>
      <button type="button" @click="reset">查看全部收藏</button>
    </div>

    <footer class="collection-footer">
      <span>好工具与好文章，慢慢攒。</span>
      <span>所有链接均在新标签页打开 ↗</span>
    </footer>
  </main>
</template>

<style scoped>
.bookmarks-page {
  width: min(1190px, 92vw);
  padding-top: 32px;
}

.collection-intro {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 24px;
  padding-bottom: 30px;
  border-bottom: 1px solid var(--line);
}

.collection-eyebrow {
  margin: 0 0 14px;
  font: 800 11.5px/1.5 "Space Grotesk", sans-serif;
  letter-spacing: 0.15em;
  color: var(--brand);
}

.collection-intro h1 {
  font-size: clamp(32px, 4.1vw, 52px);
  line-height: 1.28;
  margin: 0 0 14px;
  letter-spacing: -0.045em;
  font-weight: 800;
  color: var(--ink);
}

.collection-intro h1 span {
  color: var(--brand);
}

.collection-description {
  color: var(--muted);
  margin: 0;
  font-size: 15px;
  line-height: 1.82;
}

.collection-total {
  display: grid;
  text-align: right;
  flex-shrink: 0;
  gap: 6px;
  padding: 16px 20px;
  border-radius: 18px;
  background: var(--bg-subtle);
  border: 1px solid var(--line);
}

.collection-total strong {
  font: 800 44px/1 "Space Grotesk", sans-serif;
  color: var(--brand-2);
}

.collection-total span {
  color: var(--muted);
  font-size: 12px;
}

.collection-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 26px 0 14px;
  flex-wrap: wrap;
}

.collection-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.collection-filters button {
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--bg-subtle);
  padding: 8px 15px;
  color: var(--muted);
  cursor: pointer;
  font-size: 13px;
  font-weight: 700;
  transition: all 0.18s ease;
}

.collection-filters button:hover:not(.selected) {
  border-color: var(--line-strong);
  color: var(--brand-2);
  background: var(--brand-2-soft);
}

.collection-filters button.selected {
  background: var(--brand-2);
  border-color: var(--brand-2);
  color: #ffffff;
  box-shadow: 0 6px 16px rgba(82, 58, 171, 0.22);
}

.collection-search {
  display: flex;
  gap: 9px;
  align-items: center;
  border: 1px solid var(--line);
  border-radius: 13px;
  padding: 9px 14px;
  background: var(--card);
  color: var(--muted);
  transition: border-color 0.18s ease;
}

.collection-search input {
  border: 0;
  background: transparent;
  min-width: 0;
  width: 220px;
  outline: 0;
  font-size: 13.5px;
  color: var(--ink);
}

.collection-search input::placeholder {
  color: var(--muted-2);
}

.collection-search:focus-within {
  border-color: var(--brand-2);
  outline: 3px solid var(--brand-2-soft);
}

.collection-caption {
  margin: 10px 0 18px;
  font-size: 13px;
  font-weight: 700;
  color: var(--ink);
}

.collection-caption span {
  color: var(--muted);
  font-weight: 500;
  margin-left: 6px;
}

.bookmark-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}

.bookmark-card {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 20px;
  padding: 24px;
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1),
    border-color 0.22s ease, box-shadow 0.22s ease, background-color 0.22s ease;
}

.bookmark-card::before {
  content: "";
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: var(--mark-color, var(--brand-2));
  opacity: 0.72;
}

.bookmark-card:hover {
  transform: translateY(-4px);
  border-color: var(--line-strong);
  box-shadow: var(--shadow);
  background: var(--card-hover);
}

.bookmark-card__top {
  display: flex;
  align-items: center;
  gap: 12px;
}

.bookmark-mark {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 13px;
  background: var(--mark-color);
  color: #ffffff;
  font: 800 14px/1 "Space Grotesk", sans-serif;
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.14);
}

.bookmark-category {
  padding: 3px 9px;
  border-radius: 999px;
  background: var(--bg-subtle);
  font-size: 11px;
  font-weight: 700;
  color: var(--muted);
}

.bookmark-arrow {
  margin-left: auto;
  color: var(--brand-2);
  font-size: 19px;
  transition: transform 0.18s ease;
}

.bookmark-card:hover .bookmark-arrow {
  transform: translate(3px, -3px);
}

.bookmark-card h2 {
  color: var(--ink);
  font-size: 18.5px;
  font-weight: 800;
  line-height: 1.38;
  margin: 20px 0 10px;
}

.bookmark-card p {
  color: var(--muted);
  font-size: 13.8px;
  line-height: 1.85;
  margin: 0 0 22px;
  flex: 1;
}

.bookmark-card__bottom {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  border-top: 1px dashed var(--line);
  padding-top: 14px;
  font: 600 11.5px/1.5 "JetBrains Mono", "DM Sans", sans-serif;
  color: var(--muted);
  overflow-wrap: anywhere;
}

.bookmark-card__bottom span:last-child {
  color: var(--brand-2);
  font-family: "DM Sans", "Noto Sans SC", sans-serif;
  font-weight: 700;
  white-space: nowrap;
}

.collection-footer {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 38px;
  padding-top: 22px;
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-size: 12.5px;
}

.collection-empty {
  text-align: center;
  padding: 48px 20px;
  border: 1px dashed var(--line-strong);
  border-radius: 20px;
  background: var(--bg-subtle);
}

.collection-empty > span {
  font-size: 36px;
  color: var(--brand-2);
}

.collection-empty h2 {
  font-size: 20px;
  color: var(--ink);
}

.collection-empty p {
  color: var(--muted);
}

.collection-empty button {
  border: 0;
  padding: 11px 18px;
  background: var(--brand-2);
  color: #ffffff;
  border-radius: 11px;
  font-weight: 700;
  cursor: pointer;
}

@media (max-width: 960px) {
  .bookmark-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 600px) {
  .bookmarks-page {
    padding-top: 24px;
  }

  .collection-intro {
    align-items: flex-start;
  }

  .collection-total {
    display: none;
  }

  .bookmark-grid {
    grid-template-columns: 1fr;
  }

  .collection-search,
  .collection-search input {
    width: 100%;
  }
}
</style>
