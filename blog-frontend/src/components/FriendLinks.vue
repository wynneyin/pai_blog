<template>
  <section class="friend-links" aria-labelledby="friend-links-heading">
    <p class="friend-links__kicker">SERVICES &amp; FRIENDS</p>
    <h2 id="friend-links-heading">站点服务<span>.</span></h2>
    <router-link
      to="/relay"
      target="_blank"
      rel="noopener"
      class="friend-links__item"
      aria-label="Wynne Relay（在新标签页打开）"
    >
      <span class="friend-links__icon" aria-hidden="true">WR</span>
      <span class="friend-links__info">
        <strong>Wynne Relay</strong>
        <small>OpenAI 兼容 API · 按量计费</small>
      </span>
      <span class="friend-links__arrow" aria-hidden="true">↗</span>
    </router-link>
    <router-link
      to="/shop"
      target="_blank"
      rel="noopener"
      class="friend-links__item"
      aria-label="Wynne Shop（在新标签页打开）"
    >
      <span
        class="friend-links__icon friend-links__icon--shop"
        aria-hidden="true"
      >
        WS
      </span>
      <span class="friend-links__info">
        <strong>Wynne Shop</strong>
        <small>中转额度包 · 确认后自动到账</small>
      </span>
      <span class="friend-links__arrow" aria-hidden="true">↗</span>
    </router-link>
  </section>
</template>

<style scoped>
.friend-links {
  padding: 0 0 26px;
  border-bottom: 1px solid var(--line);
}

.friend-links__kicker {
  margin: 0 0 9px;
  color: var(--brand);
  font: 800 11px/1.4 "Space Grotesk", sans-serif;
  letter-spacing: 0.13em;
}

.friend-links h2 {
  margin: 0 0 14px;
  color: var(--ink);
  font-size: 20px;
  font-weight: 800;
  letter-spacing: -0.025em;
}

.friend-links h2 span {
  color: var(--brand);
}

.friend-links__item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 13px;
  border: 1px solid var(--line);
  border-radius: 13px;
  background: var(--card);
  transition: border-color 0.18s ease, transform 0.18s ease,
    box-shadow 0.18s ease, background-color 0.18s ease;
}

.friend-links__item:hover {
  border-color: var(--line-strong);
  background: var(--card-hover);
  transform: translateY(-2px);
  box-shadow: var(--shadow-sm);
}

.friend-links__icon {
  flex: 0 0 36px;
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  border-radius: 10px;
  background: linear-gradient(145deg, #3ea4ec, #2563eb);
  color: #ffffff;
  font: 800 10.5px "Space Grotesk", sans-serif;
}

.friend-links__icon--shop {
  background: linear-gradient(145deg, #8b5cf6, #6d28d9);
}

.friend-links__item + .friend-links__item {
  margin-top: 9px;
}

.friend-links__info {
  min-width: 0;
  flex: 1;
}

.friend-links__info strong {
  display: block;
  color: var(--ink);
  font: 700 12.5px/1.45 "DM Sans", "Noto Sans SC", sans-serif;
}

.friend-links__info small {
  display: block;
  margin-top: 2px;
  color: var(--muted);
  font-size: 10.5px;
}

.friend-links__arrow {
  color: var(--muted);
  transition: transform 0.18s ease, color 0.18s ease;
}

.friend-links__item:hover .friend-links__arrow {
  color: var(--brand-2);
  transform: translate(2px, -2px);
}
</style>
