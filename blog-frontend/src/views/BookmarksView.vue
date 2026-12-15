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
    <header class="collection-intro">
      <h1>收藏</h1>
      <p class="collection-description">
        常用的 GPU 剖析工具、架构文档和一些有意思的工程发现，共 {{ bookmarks.length }} 个。
      </p>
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
        <input
          v-model="keyword"
          type="search"
          placeholder="搜索"
        />
      </label>
    </section>

    <ul v-if="filtered.length" class="bookmark-list" role="list">
      <li v-for="site in filtered" :key="site.url">
        <a
          :href="site.url"
          target="_blank"
          rel="noopener noreferrer"
          class="bookmark-row"
          :aria-label="`${site.name}（在新标签页打开）`"
        >
          <span class="bookmark-row__name">{{ site.name }}</span>
          <span class="bookmark-row__desc">{{ site.description }}</span>
          <span class="bookmark-row__host">{{ hostname(site.url) }} ↗</span>
        </a>
      </li>
    </ul>

    <div v-else class="collection-empty" role="status">
      <p>没有找到匹配的网站。</p>
      <button type="button" @click="reset">查看全部</button>
    </div>
  </main>
</template>

<style scoped>
.bookmarks-page {
  padding-top: 72px;
}

.collection-intro h1 {
  margin: 0;
  color: var(--ink);
  font-size: clamp(26px, 3.2vw, 34px);
  font-weight: 700;
  letter-spacing: -0.02em;
}

.collection-description {
  margin: 12px 0 0;
  color: var(--muted);
  font-size: 15px;
  line-height: 1.8;
}

.collection-toolbar {
  margin-top: 40px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line);
}

.collection-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
}

.collection-filters button {
  border: 0;
  background: none;
  padding: 0;
  color: var(--muted);
  font-size: 14px;
  cursor: pointer;
  transition: color 0.15s ease;
}

.collection-filters button:hover,
.collection-filters button.selected {
  color: var(--ink);
}

.collection-filters button.selected {
  font-weight: 500;
}

.collection-search input {
  width: 200px;
  border: 0;
  border-bottom: 1px solid var(--line-strong);
  outline: 0;
  padding: 4px 0;
  background: none;
  color: var(--ink);
  font-size: 14px;
}

.collection-search input:focus {
  border-bottom-color: var(--ink);
}

.collection-search input::placeholder {
  color: var(--muted-2);
}

.bookmark-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.bookmark-row {
  display: grid;
  grid-template-columns: 180px minmax(0, 1fr) auto;
  align-items: baseline;
  gap: 24px;
  padding: 14px 0;
  border-bottom: 1px solid var(--line);
  font-size: 14px;
}

.bookmark-row__name {
  color: var(--ink);
  font-weight: 500;
  transition: color 0.15s ease;
}

.bookmark-row__desc {
  color: var(--muted);
}

.bookmark-row__host {
  color: var(--muted-2);
  font-size: 12.5px;
  font-family: var(--font-mono);
  white-space: nowrap;
}

.bookmark-row:hover .bookmark-row__name {
  color: var(--brand);
}

.collection-empty {
  padding: 48px 0;
  color: var(--muted);
  font-size: 14px;
}

.collection-empty p {
  margin: 0 0 10px;
}

.collection-empty button {
  border: 0;
  background: none;
  padding: 0;
  color: var(--ink);
  font-size: 13.5px;
  text-decoration: underline;
  text-underline-offset: 4px;
  cursor: pointer;
}

@media (max-width: 720px) {
  .bookmarks-page {
    padding-top: 40px;
  }

  .bookmark-row {
    grid-template-columns: 1fr;
    gap: 2px;
  }

  .collection-search input {
    width: 100%;
  }

  .collection-search {
    width: 100%;
  }
}
</style>
