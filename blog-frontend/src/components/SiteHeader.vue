<script setup>
import { onMounted, onUnmounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { useTheme } from "../composables/useTheme";

const emit = defineEmits(["open-search"]);
const route = useRoute();
const { isDark, toggleTheme } = useTheme();

const menuOpen = ref(false);
const scrolled = ref(false);

function handleScroll() {
  scrolled.value = window.scrollY > 18;
}

watch(
  () => route.fullPath,
  () => {
    menuOpen.value = false;
  }
);

onMounted(() => {
  handleScroll();
  window.addEventListener("scroll", handleScroll, { passive: true });
});

onUnmounted(() => {
  window.removeEventListener("scroll", handleScroll);
});
</script>

<template>
  <header class="site-header" :class="{ 'site-header--scrolled': scrolled }">
    <div class="site-header__inner">
      <router-link to="/" class="site-header__brand" aria-label="Wynne，返回首页">
        <span class="site-header__mark">W<span>.</span></span>
        <span class="site-header__brand-text">
          Wynne
          <small>/ GPU &amp; AI Infra</small>
        </span>
      </router-link>

      <nav
        id="site-navigation"
        class="site-header__nav"
        :class="{ 'site-header__nav--open': menuOpen }"
        aria-label="主导航"
      >
        <router-link
          to="/"
          class="site-header__link"
          exact-active-class="site-header__link--active"
        >
          首页
        </router-link>
        <router-link :to="{ path: '/', hash: '#articles' }" class="site-header__link">
          文章
        </router-link>
        <a
          href="/ai-infra/"
          class="site-header__link site-header__link--atlas"
        >
          星图
        </a>
        <router-link
          to="/bookmarks"
          class="site-header__link"
          active-class="site-header__link--active"
        >
          收藏
        </router-link>
        <router-link
          to="/relay"
          class="site-header__link"
          active-class="site-header__link--active"
        >
          中转
        </router-link>
        <router-link
          to="/shop"
          class="site-header__link"
          active-class="site-header__link--active"
        >
          商城
        </router-link>
        <router-link
          to="/about"
          class="site-header__link"
          active-class="site-header__link--active"
        >
          关于
        </router-link>
        <a
          class="site-header__github site-header__github--mobile"
          href="https://github.com/wynneyin"
          target="_blank"
          rel="noopener noreferrer"
        >
          GitHub <span aria-hidden="true">↗</span>
        </a>
      </nav>

      <div class="site-header__actions">
        <button
          type="button"
          class="site-header__cmd"
          aria-label="打开全局搜索 (⌘K)"
          @click="emit('open-search')"
        >
          <span class="site-header__cmd-icon" aria-hidden="true">⌕</span>
          <span class="site-header__cmd-text">搜索</span>
          <kbd>⌘K</kbd>
        </button>

        <button
          type="button"
          class="site-header__theme"
          :aria-label="isDark ? '切换为日间模式' : '切换为夜间模式'"
          :title="isDark ? '切换为日间模式' : '切换为夜间模式'"
          @click="toggleTheme"
        >
          <svg
            v-if="!isDark"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="4.5" />
            <path d="M12 2v2.2M12 19.8V22M4.93 4.93l1.56 1.56M17.51 17.51l1.56 1.56M2 12h2.2M19.8 12H22M4.93 19.07l1.56-1.56M17.51 6.49l1.56-1.56" />
          </svg>
          <svg
            v-else
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79Z" />
          </svg>
        </button>

        <a
          class="site-header__github site-header__github--desktop"
          href="https://github.com/wynneyin"
          target="_blank"
          rel="noopener noreferrer"
        >
          GitHub <span aria-hidden="true">↗</span>
        </a>

        <button
          class="site-header__menu"
          type="button"
          aria-controls="site-navigation"
          :aria-expanded="menuOpen"
          aria-label="切换导航菜单"
          @click="menuOpen = !menuOpen"
        >
          <span></span><span></span><span></span>
        </button>
      </div>
    </div>
  </header>
</template>

<style scoped>
.site-header {
  position: sticky;
  top: 0;
  z-index: 50;
  background: var(--header-bg);
  color: var(--header-ink);
  border-bottom: 1px solid transparent;
  transition: background-color 0.26s ease, border-color 0.26s ease, box-shadow 0.26s ease;
}

.site-header--scrolled {
  background: var(--header-glass);
  backdrop-filter: blur(18px) saturate(165%);
  -webkit-backdrop-filter: blur(18px) saturate(165%);
  border-bottom-color: var(--header-border);
  box-shadow: 0 8px 30px rgba(20, 28, 66, 0.08);
}

.site-header__inner {
  width: min(1216px, 92vw);
  min-height: 72px;
  margin: auto;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 18px;
}

.site-header__brand {
  display: flex;
  align-items: center;
  gap: 10px;
  font: 800 17px/1 "Space Grotesk", sans-serif;
  letter-spacing: -0.04em;
  white-space: nowrap;
}

.site-header__brand-text {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.site-header__brand small {
  font: 600 11.5px/1.4 "JetBrains Mono", "DM Sans", sans-serif;
  letter-spacing: -0.01em;
  opacity: 0.72;
}

.site-header__mark {
  width: 37px;
  height: 37px;
  display: grid;
  place-items: center;
  background: linear-gradient(145deg, #2b3f8c, #1d2963);
  color: #ffffff;
  border-radius: 11px;
  font-size: 19px;
  box-shadow: 0 4px 0 rgba(59, 98, 158, 0.42);
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.site-header__brand:hover .site-header__mark {
  transform: rotate(-6deg) scale(1.05);
}

.site-header__mark span {
  color: #ff9ec2;
}

.site-header__nav {
  display: flex;
  align-items: center;
  gap: 6px;
  font: 700 13.5px/1.5 "DM Sans", "Noto Sans SC", sans-serif;
}

.site-header__link {
  position: relative;
  padding: 7px 12px;
  border-radius: 999px;
  color: var(--header-link);
  transition: color 0.18s ease, background-color 0.18s ease;
}

.site-header__link:hover {
  color: var(--brand-2);
  background: rgba(255, 255, 255, 0.34);
}

[data-theme="dark"] .site-header__link:hover {
  background: rgba(155, 135, 245, 0.14);
}

.site-header__link--active {
  color: var(--brand-2);
  background: rgba(255, 255, 255, 0.56);
  box-shadow: 0 2px 8px rgba(42, 54, 118, 0.08);
}

[data-theme="dark"] .site-header__link--active {
  background: rgba(155, 135, 245, 0.2);
  color: #ffffff;
}

.site-header__link--atlas {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.site-header__link--atlas::before {
  content: "✦";
  font-size: 11px;
  color: #38bdf8;
}

.site-header__actions {
  display: flex;
  align-items: center;
  gap: 9px;
}

.site-header__cmd {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 10px 7px 12px;
  border-radius: 999px;
  border: 1px solid var(--header-border);
  background: rgba(255, 255, 255, 0.48);
  color: var(--header-ink);
  cursor: pointer;
  font: 600 12.5px/1 "DM Sans", "Noto Sans SC", sans-serif;
  transition: all 0.18s ease;
}

[data-theme="dark"] .site-header__cmd {
  background: rgba(255, 255, 255, 0.06);
}

.site-header__cmd:hover {
  background: rgba(255, 255, 255, 0.82);
  border-color: var(--brand-2);
  transform: translateY(-1px);
}

[data-theme="dark"] .site-header__cmd:hover {
  background: rgba(155, 135, 245, 0.18);
}

.site-header__cmd-icon {
  font-size: 15px;
  color: var(--brand-2);
}

.site-header__cmd kbd {
  padding: 3px 6px;
  border-radius: 6px;
  background: rgba(36, 56, 126, 0.1);
  color: var(--brand-2);
  font: 700 10.5px/1 "JetBrains Mono", monospace;
}

[data-theme="dark"] .site-header__cmd kbd {
  background: rgba(155, 135, 245, 0.2);
  color: #dfd7ff;
}

.site-header__theme {
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  border-radius: 11px;
  border: 1px solid var(--header-border);
  background: rgba(255, 255, 255, 0.48);
  color: var(--header-ink);
  cursor: pointer;
  transition: transform 0.24s cubic-bezier(0.34, 1.56, 0.64, 1), background-color 0.18s ease,
    border-color 0.18s ease;
}

[data-theme="dark"] .site-header__theme {
  background: rgba(255, 255, 255, 0.07);
  color: #fde68a;
}

.site-header__theme:hover {
  transform: rotate(16deg) scale(1.06);
  border-color: var(--brand-2);
}

.site-header__theme svg {
  width: 17px;
  height: 17px;
}

.site-header__github {
  color: #ffffff;
  background: linear-gradient(145deg, #3549a8, #253686);
  padding: 9px 14px;
  border-radius: 11px;
  font: 700 12.5px/1 "Space Grotesk", sans-serif;
  box-shadow: 0 3px 0 rgba(25, 39, 98, 0.24);
  transition: transform 0.18s ease, filter 0.18s ease;
}

.site-header__github:hover {
  transform: translateY(-1px);
  filter: brightness(1.08);
}

.site-header__github--mobile {
  display: none;
}

.site-header__menu {
  display: none;
}

@media (max-width: 880px) {
  .site-header__brand small {
    display: none;
  }

  .site-header__cmd-text {
    display: none;
  }

  .site-header__nav {
    gap: 2px;
  }

  .site-header__link {
    padding: 6px 9px;
    font-size: 13px;
  }
}

@media (max-width: 720px) {
  .site-header__inner {
    min-height: 64px;
  }

  .site-header__github--desktop {
    display: none;
  }

  .site-header__github--mobile {
    display: block;
    text-align: center;
    margin-top: 6px;
  }

  .site-header__cmd kbd {
    display: none;
  }

  .site-header__cmd {
    width: 36px;
    height: 36px;
    padding: 0;
    justify-content: center;
    border-radius: 11px;
  }

  .site-header__menu {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 4px;
    width: 36px;
    height: 36px;
    padding: 8px;
    background: rgba(255, 255, 255, 0.48);
    border: 1px solid var(--header-border);
    border-radius: 11px;
    cursor: pointer;
  }

  [data-theme="dark"] .site-header__menu {
    background: rgba(255, 255, 255, 0.08);
  }

  .site-header__menu span {
    width: 100%;
    height: 2px;
    border-radius: 2px;
    background: var(--header-ink);
  }

  .site-header__nav {
    display: none;
    position: absolute;
    top: calc(100% + 8px);
    right: 4vw;
    width: min(280px, 92vw);
    padding: 12px;
    flex-direction: column;
    align-items: stretch;
    gap: 4px;
    background: var(--card);
    border: 1px solid var(--line-strong);
    border-radius: 16px;
    box-shadow: var(--shadow-lg);
  }

  .site-header__nav--open {
    display: flex;
  }

  .site-header__link {
    padding: 10px 12px;
    border-radius: 10px;
    color: var(--ink);
  }
}
</style>
