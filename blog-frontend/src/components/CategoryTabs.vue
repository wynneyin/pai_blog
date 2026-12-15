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
      全部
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
  flex-direction: column;
}

.topic-filters__item {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 0;
  border: 0;
  background: none;
  color: var(--muted);
  font-size: 13.5px;
  text-align: left;
  cursor: pointer;
  transition: color 0.15s ease;
}

.topic-filters__item span {
  color: var(--muted-2);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.topic-filters__item:hover,
.topic-filters__item--active {
  color: var(--ink);
}

.topic-filters__item--active {
  font-weight: 500;
}
</style>
