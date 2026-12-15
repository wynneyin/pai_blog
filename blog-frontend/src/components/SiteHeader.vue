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
  scrolled.value = window.scrollY > 8;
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
        Wynne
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
          文章
        </router-link>
        <a href="/ai-infra/" class="site-header__link">星图</a>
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
          class="site-header__link"
          href="https://github.com/wynneyin"
          target="_blank"
          rel="noopener noreferrer"
        >
          GitHub
        </a>
      </nav>

      <div class="site-header__actions">
        <button
          type="button"
          class="site-header__icon-btn"
          aria-label="搜索 (⌘K)"
          title="搜索 (⌘K)"
          @click="emit('open-search')"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="m20 20-4.2-4.2" />
          </svg>
        </button>

        <button
          type="button"
          class="site-header__icon-btn"
          :aria-label="isDark ? '切换为日间模式' : '切换为夜间模式'"
          :title="isDark ? '切换为日间模式' : '切换为夜间模式'"
          @click="toggleTheme"
        >
          <svg
            v-if="!isDark"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />
          </svg>
          <svg
            v-else
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="4" />
            <path d="M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M5.6 18.4l1.1-1.1M17.3 6.7l1.1-1.1" />
          </svg>
        </button>

        <button
          class="site-header__icon-btn site-header__menu"
          type="button"
          aria-controls="site-navigation"
          :aria-expanded="menuOpen"
          aria-label="切换导航菜单"
          @click="menuOpen = !menuOpen"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
            <path v-if="!menuOpen" d="M4 8h16M4 16h16" />
            <path v-else d="M6 6l12 12M18 6 6 18" />
          </svg>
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
  background: var(--bg);
  border-bottom: 1px solid transparent;
  transition: border-color 0.2s ease, background-color 0.2s ease;
}

.site-header--scrolled {
  background: var(--header-glass);
  backdrop-filter: saturate(180%) blur(12px);
  -webkit-backdrop-filter: saturate(180%) blur(12px);
  border-bottom-color: var(--line);
}

.site-header__inner {
  width: min(1080px, 90vw);
  height: 60px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  gap: 32px;
}

.site-header__brand {
  color: var(--ink);
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.site-header__nav {
  display: flex;
  align-items: center;
  gap: 22px;
  margin-right: auto;
  font-size: 14px;
}

.site-header__link {
  color: var(--muted);
  transition: color 0.15s ease;
}

.site-header__link:hover,
.site-header__link--active {
  color: var(--ink);
}

.site-header__actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.site-header__icon-btn {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--muted);
  cursor: pointer;
  transition: color 0.15s ease, background-color 0.15s ease;
}

.site-header__icon-btn:hover {
  color: var(--ink);
  background: var(--bg-subtle);
}

.site-header__icon-btn svg {
  width: 18px;
  height: 18px;
}

.site-header__menu {
  display: none;
}

@media (max-width: 720px) {
  .site-header__inner {
    justify-content: space-between;
  }

  .site-header__menu {
    display: grid;
  }

  .site-header__nav {
    display: none;
    position: absolute;
    top: 60px;
    left: 0;
    right: 0;
    margin: 0;
    padding: 8px 5vw 16px;
    flex-direction: column;
    align-items: stretch;
    gap: 0;
    background: var(--bg);
    border-bottom: 1px solid var(--line);
  }

  .site-header__nav--open {
    display: flex;
  }

  .site-header__link {
    padding: 10px 0;
    font-size: 15px;
  }
}
</style>
