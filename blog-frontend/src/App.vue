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

function onKeydown(event) {
  if (!isBlog.value) return;
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    paletteOpen.value = !paletteOpen.value;
  }
}

function onScroll() {
  const scrollTop = window.scrollY || document.documentElement.scrollTop;
  showBackTop.value = scrollTop > 600;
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
        <span aria-hidden="true">↑</span>
      </button>
    </Transition>
  </div>
</template>

<style scoped>
.back-top-btn {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 45;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 1px solid var(--line);
  border-radius: 50%;
  background: var(--bg);
  color: var(--muted);
  display: grid;
  place-items: center;
  cursor: pointer;
  font-size: 14px;
  transition: color 0.15s ease, border-color 0.15s ease;
}

.back-top-btn:hover {
  color: var(--ink);
  border-color: var(--line-strong);
}
</style>
