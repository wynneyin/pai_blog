<script setup>
import dayjs from "dayjs";
import { computed } from "vue";

const props = defineProps({
  article: { type: Object, required: true },
  index: { type: Number, default: 0 }
});

const emit = defineEmits(["select-tag", "select-category"]);

const readingMinutes = computed(() => {
  if (props.article.readingMinutes) return props.article.readingMinutes;
  const raw = String(props.article.content || props.article.summary || "")
    .replace(/<[^>]+>/g, "")
    .trim();
  if (!raw) return 4;
  // Estimate full post reading time when list endpoint only returns summary
  const charCount = props.article.content ? raw.length : Math.max(raw.length * 9, 1200);
  return Math.max(2, Math.min(25, Math.round(charCount / 360)));
});
</script>

<template>
  <article class="entry">
    <div class="entry__meta">
      <time :datetime="article.createdAt">
        {{ dayjs(article.createdAt).format("YYYY-MM-DD") }}
      </time>
      <span aria-hidden="true">·</span>
      <button
        type="button"
        class="entry__category"
        @click="emit('select-category', article.category || '')"
      >
        {{ article.category || "笔记" }}
      </button>
      <span aria-hidden="true">·</span>
      <span>{{ readingMinutes }} 分钟</span>
    </div>

    <h3 class="entry__title">
      <router-link :to="'/article/' + article.slug">
        {{ article.title }}
      </router-link>
    </h3>

    <p v-if="article.summary" class="entry__excerpt">
      {{ article.summary }}
    </p>

    <div v-if="article.tags?.length" class="entry__tags">
      <button
        v-for="tag in article.tags.slice(0, 4)"
        :key="tag"
        type="button"
        @click="emit('select-tag', tag)"
      >
        #{{ tag }}
      </button>
    </div>
  </article>
</template>

<style scoped>
.entry {
  padding: 26px 0;
  border-bottom: 1px solid var(--line);
}

.entry__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  color: var(--muted-2);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
}

.entry__category {
  border: 0;
  background: none;
  padding: 0;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.entry__category:hover {
  color: var(--ink);
}

.entry__title {
  margin: 8px 0 0;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.5;
  letter-spacing: -0.01em;
  color: var(--ink);
}

.entry__title a {
  transition: color 0.15s ease;
}

.entry__title a:hover {
  color: var(--brand);
}

.entry__excerpt {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin: 8px 0 0;
  max-width: 68ch;
  color: var(--muted);
  font-size: 14px;
  line-height: 1.8;
}

.entry__tags {
  margin-top: 10px;
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
}

.entry__tags button {
  border: 0;
  background: none;
  padding: 0;
  color: var(--muted-2);
  font-size: 12.5px;
  cursor: pointer;
  transition: color 0.15s ease;
}

.entry__tags button:hover {
  color: var(--ink);
}
</style>
