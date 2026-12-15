<script setup>
const props = defineProps({
  current: {
    type: Number,
    default: 1
  },
  totalPages: {
    type: Number,
    default: 0
  }
});

const emit = defineEmits(["change"]);

function goto(page) {
  if (page < 1 || page > props.totalPages || page === props.current) {
    return;
  }
  emit("change", page);
}
</script>

<template>
  <nav v-if="totalPages > 1" class="pager" aria-label="文章分页导航">
    <button
      type="button"
      :disabled="current <= 1"
      @click="goto(current - 1)"
    >
      ← 上一页
    </button>
    <span class="pager__indicator">
      <strong>{{ current }}</strong> / {{ totalPages }}
    </span>
    <button
      type="button"
      :disabled="current >= totalPages"
      @click="goto(current + 1)"
    >
      下一页 →
    </button>
  </nav>
</template>

<style scoped>
.pager__indicator {
  font-variant-numeric: tabular-nums;
}

.pager__indicator strong {
  color: var(--ink);
  font-weight: 500;
}
</style>
