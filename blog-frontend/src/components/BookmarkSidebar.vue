<script setup>
import { bookmarks } from "../data/bookmarks";
defineProps({ embedded: { type: Boolean, default: false } });
</script>

<template>
  <section
    class="bookmark-rail"
    :class="{ 'bookmark-rail--embedded': embedded }"
    aria-labelledby="bookmark-heading"
  >
    <header class="bookmark-rail__header">
      <div>
        <p class="bookmark-rail__kicker">HANDPICKED LINKS</p>
        <h2 id="bookmark-heading">网站收藏<span>.</span></h2>
      </div>
      <span
        class="bookmark-rail__count"
        :aria-label="'共 ' + bookmarks.length + ' 个收藏'"
      >
        {{ bookmarks.length }}
      </span>
    </header>
    <p class="bookmark-rail__intro">常用 GPU 工具、技术文档与阅读发现。</p>
    <nav class="bookmark-rail__list" aria-label="全部收藏网站">
      <a
        v-for="site in bookmarks"
        :key="site.url"
        class="bookmark-rail__item"
        :href="site.url"
        :title="site.description"
        target="_blank"
        rel="noopener noreferrer"
      >
        <span
          class="bookmark-rail__icon"
          :style="{ '--bookmark-color': site.color }"
          aria-hidden="true"
        >
          {{ site.mark }}
        </span>
        <span class="bookmark-rail__info">
          <strong>{{ site.name }}</strong>
          <small>{{ site.category }}</small>
        </span>
        <span class="bookmark-rail__arrow" aria-hidden="true">↗</span>
      </a>
    </nav>
    <router-link to="/bookmarks" class="bookmark-rail__all">
      分类查看全部收藏 <span aria-hidden="true">→</span>
    </router-link>
  </section>
</template>

<style scoped>
.bookmark-rail {
  min-width: 0;
  position: relative;
}

.bookmark-rail__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.bookmark-rail__kicker {
  margin: 0 0 9px;
  color: var(--brand);
  font: 800 11px/1.4 "Space Grotesk", sans-serif;
  letter-spacing: 0.13em;
}

.bookmark-rail__header h2 {
  font-size: 20px;
  line-height: 1.3;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: var(--ink);
  margin: 0;
}

.bookmark-rail__header h2 span {
  color: var(--brand);
}

.bookmark-rail__count {
  font: 800 15px "Space Grotesk", sans-serif;
  color: var(--brand-2);
  background: var(--brand-2-soft);
  border-radius: 9px;
  padding: 3px 10px;
}

.bookmark-rail__intro {
  font-size: 12.5px;
  color: var(--muted);
  line-height: 1.75;
  margin: 8px 0 12px;
}

.bookmark-rail__list {
  display: flex;
  flex-direction: column;
  max-height: 440px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--line-strong) transparent;
}

.bookmark-rail__item {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 54px;
  padding: 9px 6px;
  border-radius: 10px;
  border-bottom: 1px solid var(--line);
  transition: background-color 0.17s ease;
}

.bookmark-rail__item:hover {
  background: var(--bg-subtle);
}

.bookmark-rail__icon {
  flex: 0 0 35px;
  width: 35px;
  height: 35px;
  display: grid;
  place-items: center;
  border-radius: 10px;
  color: #ffffff;
  background: var(--bookmark-color);
  font: 800 10px "Space Grotesk", sans-serif;
}

.bookmark-rail__info {
  min-width: 0;
  flex: 1;
}

.bookmark-rail__info strong {
  display: block;
  color: var(--ink);
  font: 700 12.5px/1.45 "DM Sans", "Noto Sans SC", sans-serif;
  overflow-wrap: anywhere;
}

.bookmark-rail__info small {
  display: block;
  color: var(--muted);
  font-size: 10.5px;
  margin-top: 2px;
}

.bookmark-rail__arrow {
  color: var(--muted);
  align-self: center;
  transition: transform 0.18s ease, color 0.18s ease;
}

.bookmark-rail__item:hover .bookmark-rail__arrow {
  color: var(--brand-2);
  transform: translate(2px, -2px);
}

.bookmark-rail__all {
  display: inline-flex;
  gap: 6px;
  margin-top: 14px;
  color: var(--brand-2);
  font: 800 12.5px/1.5 "DM Sans", "Noto Sans SC", sans-serif;
}

.bookmark-rail--embedded .bookmark-rail__list {
  max-height: 310px;
}
</style>
