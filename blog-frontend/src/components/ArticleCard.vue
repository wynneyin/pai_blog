<script setup>
import dayjs from "dayjs";
import { computed, ref } from "vue";

const props = defineProps({
  article: { type: Object, required: true },
  index: { type: Number, default: 0 }
});

const emit = defineEmits(["select-tag", "select-category"]);

const cardRef = ref(null);
const mouseX = ref(0);
const mouseY = ref(0);
const isHovered = ref(false);

function onMouseMove(event) {
  const el = cardRef.value;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  mouseX.value = Math.round(event.clientX - rect.left);
  mouseY.value = Math.round(event.clientY - rect.top);
  isHovered.value = true;
}

function onMouseLeave() {
  isHovered.value = false;
}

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
  <article
    ref="cardRef"
    class="journal-entry"
    :class="{ 'journal-entry--hovered': isHovered }"
    :style="{
      '--mx': `${mouseX}px`,
      '--my': `${mouseY}px`,
      '--stagger': `${Math.min(index, 6) * 55}ms`
    }"
    @mousemove="onMouseMove"
    @mouseleave="onMouseLeave"
  >
    <div class="journal-entry__spotlight" aria-hidden="true"></div>

    <div class="journal-entry__meta">
      <button
        type="button"
        class="journal-entry__category"
        @click="emit('select-category', article.category || '')"
      >
        {{ article.category || "工程笔记" }}
      </button>
      <span aria-hidden="true">·</span>
      <time :datetime="article.createdAt">
        {{ dayjs(article.createdAt).format("YYYY 年 MM 月 DD 日") }}
      </time>
      <span aria-hidden="true">·</span>
      <span class="journal-entry__reading">约 {{ readingMinutes }} 分钟阅读</span>
      <template v-if="article.views != null">
        <span aria-hidden="true">·</span>
        <span>{{ article.views }} 阅读</span>
      </template>
    </div>

    <h3 class="journal-entry__title">
      <router-link :to="'/article/' + article.slug">
        {{ article.title }}
      </router-link>
    </h3>

    <p v-if="article.summary" class="journal-entry__excerpt">
      {{ article.summary }}
    </p>

    <div class="journal-entry__footer">
      <router-link class="journal-entry__read" :to="'/article/' + article.slug">
        阅读全文 <span aria-hidden="true">→</span>
      </router-link>

      <div v-if="article.tags?.length" class="journal-entry__tags">
        <button
          v-for="tag in article.tags.slice(0, 4)"
          :key="tag"
          type="button"
          class="journal-entry__tag"
          @click="emit('select-tag', tag)"
        >
          #{{ tag }}
        </button>
      </div>
    </div>
  </article>
</template>

<style scoped>
.journal-entry {
  position: relative;
  overflow: hidden;
  padding: 26px 26px 28px;
  border-radius: 20px;
  border: 1px solid var(--line);
  background: var(--card);
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1),
    border-color 0.22s ease, box-shadow 0.22s ease, background-color 0.22s ease;
  animation: card-rise 0.42s cubic-bezier(0.22, 1, 0.36, 1) both;
  animation-delay: var(--stagger, 0ms);
}

@keyframes card-rise {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.journal-entry:hover {
  transform: translateY(-3px);
  border-color: var(--line-strong);
  box-shadow: var(--shadow);
  background: var(--card-hover);
}

.journal-entry__spotlight {
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0;
  background: radial-gradient(
    360px circle at var(--mx, 50%) var(--my, 50%),
    var(--brand-2-soft),
    transparent 65%
  );
  transition: opacity 0.25s ease;
}

.journal-entry--hovered .journal-entry__spotlight {
  opacity: 1;
}

.journal-entry > *:not(.journal-entry__spotlight) {
  position: relative;
  z-index: 1;
}

.journal-entry__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  color: var(--muted);
  font: 600 11.5px/1.5 "DM Sans", "Noto Sans SC", sans-serif;
}

.journal-entry__category {
  cursor: pointer;
  padding: 3px 10px;
  border: 0;
  border-radius: 999px;
  background: var(--brand-soft);
  color: var(--brand);
  font: 800 11px/1.4 "Space Grotesk", "Noto Sans SC", sans-serif;
  letter-spacing: 0.04em;
  transition: transform 0.16s ease, filter 0.16s ease;
}

.journal-entry__category:hover {
  transform: scale(1.03);
  filter: brightness(1.06);
}

.journal-entry__reading {
  font-family: "Space Grotesk", "Noto Sans SC", sans-serif;
  color: var(--brand-2);
}

.journal-entry__title {
  margin: 13px 0 11px;
  font-size: clamp(21px, 2vw, 27px);
  font-weight: 800;
  letter-spacing: -0.032em;
  line-height: 1.36;
  color: var(--ink);
}

.journal-entry__title a {
  transition: color 0.18s ease;
}

.journal-entry__title a:hover {
  color: var(--brand-2);
}

.journal-entry__excerpt {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  color: var(--muted);
  font-size: 14.5px;
  line-height: 1.9;
  max-width: 70ch;
  margin: 0 0 18px;
}

.journal-entry__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding-top: 14px;
  border-top: 1px dashed var(--line);
}

.journal-entry__read {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font: 800 12.5px/1.5 "DM Sans", "Noto Sans SC", sans-serif;
  color: var(--brand-2);
}

.journal-entry__read span {
  display: inline-block;
  transition: transform 0.18s ease;
}

.journal-entry:hover .journal-entry__read span {
  transform: translateX(5px);
}

.journal-entry__tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.journal-entry__tag {
  cursor: pointer;
  border: 1px solid var(--line);
  color: var(--muted);
  background: var(--bg-subtle);
  font: 600 11px/1.3 "JetBrains Mono", "DM Sans", sans-serif;
  border-radius: 7px;
  padding: 4px 8px;
  transition: all 0.16s ease;
}

.journal-entry__tag:hover {
  border-color: var(--brand-2);
  color: var(--brand-2);
  background: var(--brand-2-soft);
}

@media (max-width: 600px) {
  .journal-entry {
    padding: 20px 18px 22px;
  }

  .journal-entry__title {
    font-size: 21px;
  }
}
</style>
