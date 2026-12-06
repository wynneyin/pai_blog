<script setup>
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useRoute } from "vue-router";
import SiteHeader from "./components/SiteHeader.vue";
import CommandPalette from "./components/CommandPalette.vue";
import RelayHeader from "./components/relay/RelayHeader.vue";
import RelayFooter from "./components/relay/RelayFooter.vue";
import ShopHeader from "./components/shop/ShopHeader.vue";

const route = useRoute();

const isRelay = computed(
  () => route.path === "/relay" || route.path.startsWith("/relay/")
);
const isShop = computed(
  () => route.path === "/shop" || route.path.startsWith("/shop/")
);
const isBlog = computed(() => !isRelay.value && !isShop.value);

const showRelayFooter = computed(
  () => isRelay.value && !route.meta.hideFooter
);

const paletteOpen = ref(false);
const showBackTop = ref(false);
const scrollProgress = ref(0);

function onKeydown(event) {
  if (!isBlog.value) return;
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    paletteOpen.value = !paletteOpen.value;
  }
}

function onScroll() {
  const scrollTop = window.scrollY || document.documentElement.scrollTop;
  const docHeight =
    document.documentElement.scrollHeight - window.innerHeight;
  showBackTop.value = scrollTop > 380;
  scrollProgress.value =
    docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: "smooth" });
}

onMounted(() => {
  window.addEventListener("keydown", onKeydown);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
});

onUnmounted(() => {
  window.removeEventListener("keydown", onKeydown);
  window.removeEventListener("scroll", onScroll);
});
</script>

<template>
  <div
    class="app-shell"
    :class="{
      'blog-shell': isBlog,
      'relay-shell': isRelay,
      'shop-shell': isShop
    }"
  >
    <ShopHeader v-if="isShop && !route.meta.hideHeader" />
    <RelayHeader v-else-if="isRelay && !route.meta.hideHeader" />
    <SiteHeader v-else-if="isBlog" @open-search="paletteOpen = true" />

    <router-view v-if="!isBlog" />
    <router-view v-else v-slot="{ Component }">
      <Transition name="page-fade" mode="out-in">
        <component :is="Component" @open-search="paletteOpen = true" />
      </Transition>
    </router-view>

    <RelayFooter v-if="showRelayFooter" />

    <CommandPalette v-if="isBlog" v-model="paletteOpen" />

    <Transition name="page-fade">
      <button
        v-if="isBlog && showBackTop"
        type="button"
        class="back-top-btn"
        aria-label="回到页面顶部"
        title="回到顶部"
        @click="scrollToTop"
      >
        <svg viewBox="0 0 36 36" class="back-top-btn__ring" aria-hidden="true">
          <circle cx="18" cy="18" r="15.5" class="back-top-btn__track" />
          <circle
            cx="18"
            cy="18"
            r="15.5"
            class="back-top-btn__fill"
            :stroke-dasharray="`${(scrollProgress * 97.4) / 100} 97.4`"
          />
        </svg>
        <span aria-hidden="true">↑</span>
      </button>
    </Transition>
  </div>
</template>

<style scoped>
.back-top-btn {
  position: fixed;
  right: 24px;
  bottom: 26px;
  z-index: 45;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--card);
  color: var(--brand-2);
  box-shadow: var(--shadow);
  display: grid;
  place-items: center;
  cursor: pointer;
  font: 800 16px/1 "Space Grotesk", sans-serif;
  transition: transform 0.2s ease, background-color 0.2s ease;
}

.back-top-btn:hover {
  transform: translateY(-3px);
  background: var(--card-hover);
}

.back-top-btn__ring {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

.back-top-btn__track {
  fill: none;
  stroke: var(--line);
  stroke-width: 2.4;
}

.back-top-btn__fill {
  fill: none;
  stroke: var(--brand-2);
  stroke-width: 2.4;
  stroke-linecap: round;
  transition: stroke-dasharray 0.12s linear;
}
</style>
