<script setup>
import { computed } from "vue";
import { bookmarks } from "../data/bookmarks";

const props = defineProps({ embedded: { type: Boolean, default: false } });

const shown = computed(() => bookmarks.slice(0, props.embedded ? 5 : 8));
</script>

<template>
  <section class="bookmark-rail" aria-labelledby="bookmark-heading">
    <h2 id="bookmark-heading" class="section-label">收藏</h2>
    <nav class="bookmark-rail__list" aria-label="收藏网站">
      <a
        v-for="site in shown"
        :key="site.url"
        class="bookmark-rail__item"
        :href="site.url"
        :title="site.description"
        target="_blank"
        rel="noopener noreferrer"
      >
        <span>{{ site.name }}</span>
        <small>{{ site.category }}</small>
      </a>
    </nav>
    <router-link to="/bookmarks" class="bookmark-rail__all">
      全部 {{ bookmarks.length }} 个收藏 →
    </router-link>
  </section>
</template>

<style scoped>
.bookmark-rail {
  min-width: 0;
}

.bookmark-rail__list {
  display: flex;
  flex-direction: column;
}

.bookmark-rail__item {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 0;
  font-size: 13.5px;
  color: var(--muted);
  transition: color 0.15s ease;
}

.bookmark-rail__item span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bookmark-rail__item small {
  flex: 0 0 auto;
  color: var(--muted-2);
  font-size: 12px;
}

.bookmark-rail__item:hover {
  color: var(--ink);
}

.bookmark-rail__all {
  display: inline-block;
  margin-top: 10px;
  color: var(--muted-2);
  font-size: 12.5px;
}

.bookmark-rail__all:hover {
  color: var(--ink);
}
</style>
