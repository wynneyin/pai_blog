<script setup>
defineProps({
  categories: { type: Array, default: () => [] },
  activeCategory: { type: String, default: "" }
});
const emit = defineEmits(["change"]);
</script>

<template>
  <div class="topic-filters" role="group" aria-label="按文章分类筛选">
    <button
      type="button"
      class="topic-filters__item"
      :class="{ 'topic-filters__item--active': !activeCategory }"
      :aria-pressed="!activeCategory"
      @click="emit('change', '')"
    >
      全部文章
    </button>
    <button
      v-for="item in categories"
      :key="item.name"
      type="button"
      class="topic-filters__item"
      :class="{ 'topic-filters__item--active': activeCategory === item.name }"
      :aria-pressed="activeCategory === item.name"
      @click="emit('change', item.name)"
    >
      {{ item.name }}
      <span>{{ item.count }}</span>
    </button>
  </div>
</template>

<style scoped>
.topic-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.topic-filters__item {
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--bg-subtle);
  color: var(--muted);
  padding: 7px 12px;
  font: 700 12px/1.4 "DM Sans", "Noto Sans SC", sans-serif;
  transition: all 0.18s ease;
}

.topic-filters__item span {
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--card);
  color: var(--muted-2);
  font: 700 10.5px/1.4 "Space Grotesk", sans-serif;
}

.topic-filters__item:hover {
  border-color: var(--line-strong);
  color: var(--brand-2);
  background: var(--brand-2-soft);
  transform: translateY(-1px);
}

.topic-filters__item--active {
  background: var(--brand-2);
  color: #ffffff;
  border-color: var(--brand-2);
  box-shadow: 0 6px 16px rgba(82, 58, 171, 0.22);
}

.topic-filters__item--active:hover {
  background: var(--brand-2-hover);
  color: #ffffff;
}

.topic-filters__item--active span {
  background: rgba(255, 255, 255, 0.2);
  color: #ffffff;
}
</style>
