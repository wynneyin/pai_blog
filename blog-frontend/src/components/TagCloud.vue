<script setup>
import { computed, ref } from "vue";

const props = defineProps({
  tags: {
    type: Array,
    default: () => []
  },
  activeTag: {
    type: String,
    default: ""
  },
  limit: {
    type: Number,
    default: 18
  }
});

const emit = defineEmits(["change"]);

const expanded = ref(false);
const visibleTags = computed(() => {
  if (expanded.value || props.tags.length <= props.limit) return props.tags;
  const head = props.tags.slice(0, props.limit);
  const active = props.tags.find((t) => t.name === props.activeTag);
  return active && !head.includes(active) ? [...head, active] : head;
});
</script>

<template>
  <section class="tags">
    <h3>标签</h3>
    <div class="tags__list">
      <button
        v-for="tag in visibleTags"
        :key="tag.name"
        type="button"
        class="tags__item"
        :class="{ 'tags__item--active': activeTag === tag.name }"
        :aria-pressed="activeTag === tag.name"
        @click="emit('change', activeTag === tag.name ? '' : tag.name)"
      >
        {{ tag.name }}<small>{{ tag.count }}</small>
      </button>
      <button
        v-if="tags.length > limit"
        type="button"
        class="tags__item tags__more"
        @click="expanded = !expanded"
      >
        {{ expanded ? "收起" : `全部 ${tags.length} 个` }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.tags__more {
  color: var(--muted-2);
}
</style>
