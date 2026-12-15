<template>
  <section class="friend-links" aria-labelledby="friend-links-heading">
    <h2 id="friend-links-heading" class="section-label">站点服务</h2>
    <router-link
      to="/relay"
      target="_blank"
      rel="noopener"
      class="friend-links__item"
      aria-label="Wynne Relay（在新标签页打开）"
    >
      <span>Wynne Relay</span>
      <small>OpenAI 兼容 API</small>
    </router-link>
    <router-link
      to="/shop"
      target="_blank"
      rel="noopener"
      class="friend-links__item"
      aria-label="Wynne Shop（在新标签页打开）"
    >
      <span>Wynne Shop</span>
      <small>中转额度包</small>
    </router-link>
  </section>
</template>

<style scoped>
.friend-links__item {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 0;
  font-size: 13.5px;
  color: var(--muted);
  transition: color 0.15s ease;
}

.friend-links__item small {
  color: var(--muted-2);
  font-size: 12px;
}

.friend-links__item:hover {
  color: var(--ink);
}
</style>
