<script setup>
import { computed, nextTick, onUnmounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import api from "../api/client";
import { useTheme } from "../composables/useTheme";
import { bookmarks } from "../data/bookmarks";

const props = defineProps({
  modelValue: { type: Boolean, default: false }
});

const emit = defineEmits(["update:modelValue"]);
const router = useRouter();
const { isDark, toggleTheme } = useTheme();

const query = ref("");
const inputRef = ref(null);
const activeIndex = ref(0);
const loadingArticles = ref(false);
const fetchedArticles = ref([]);
let searchTimer = null;
let initialized = false;

function close() {
  emit("update:modelValue", false);
}

async function loadArticles(keyword = "") {
  loadingArticles.value = true;
  try {
    const res = await api.get("/articles", {
      params: {
        page: 1,
        pageSize: 8,
        keyword: keyword.trim() || undefined
      }
    });
    fetchedArticles.value = res.data?.list || [];
  } catch {
    fetchedArticles.value = [];
  } finally {
    loadingArticles.value = false;
  }
}

watch(
  () => props.modelValue,
  async (open) => {
    if (open) {
      activeIndex.value = 0;
      if (!initialized) {
        initialized = true;
        loadArticles("");
      }
      await nextTick();
      inputRef.value?.focus();
    }
  }
);

watch(query, (val) => {
  activeIndex.value = 0;
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    loadArticles(val);
  }, 220);
});

onUnmounted(() => {
  if (searchTimer) clearTimeout(searchTimer);
});

const navActions = computed(() => [
  {
    id: "nav-ai-infra-atlas",
    group: "快捷导航",
    icon: "🌌",
    title: "打开 AI Infra 全景记忆星图",
    subtitle: "72 核心开源项目与闭源剖析利器 · 60fps 力导向交互星图与巡航回路",
    badge: "星图",
    run: () => window.location.assign("/ai-infra/")
  },
  {
    id: "nav-home",
    group: "快捷导航",
    icon: "⌂",
    title: "返回博客首页",
    subtitle: "浏览最新 GPU 计算与 AI Infra 笔记",
    badge: "页面",
    run: () => router.push("/")
  },
  {
    id: "nav-theme",
    group: "快捷导航",
    icon: isDark.value ? "☀" : "☾",
    title: isDark.value ? "切换为日间天蓝模式" : "切换为夜间深空模式",
    subtitle: "即时切换全站配色主题并自动记忆",
    badge: "主题",
    run: () => toggleTheme()
  },
  {
    id: "nav-bookmarks",
    group: "快捷导航",
    icon: "✦",
    title: "打开网站收藏夹",
    subtitle: `共收录 ${bookmarks.length} 个常用架构工具与文档`,
    badge: "页面",
    run: () => router.push("/bookmarks")
  },
  {
    id: "nav-about",
    group: "快捷导航",
    icon: "◈",
    title: "关于 Wynne",
    subtitle: "研究方向、论文成果与工程履历",
    badge: "页面",
    run: () => router.push("/about")
  },
  {
    id: "nav-relay",
    group: "快捷导航",
    icon: "⚡",
    title: "Wynne Relay · API 中转站",
    subtitle: "OpenAI / Claude / Gemini 兼容路由网关",
    badge: "服务",
    run: () => router.push("/relay")
  },
  {
    id: "nav-shop",
    group: "快捷导航",
    icon: "❖",
    title: "Wynne Shop · 额度商城",
    subtitle: "在线选购中转额度包",
    badge: "服务",
    run: () => router.push("/shop")
  }
]);

const filteredActions = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return navActions.value.slice(0, 4);
  return navActions.value.filter((item) =>
    `${item.title} ${item.subtitle}`.toLowerCase().includes(q)
  );
});

const articleItems = computed(() =>
  fetchedArticles.value.slice(0, 6).map((item) => ({
    id: `article-${item.slug}`,
    group: "技术文章",
    icon: "✎",
    title: item.title,
    subtitle: [item.category || "工程笔记", ...(item.tags || []).slice(0, 2).map((t) => `#${t}`)].join(" · "),
    badge: "文章",
    run: () => router.push(`/article/${item.slug}`)
  }))
);

const bookmarkItems = computed(() => {
  const q = query.value.trim().toLowerCase();
  const matched = bookmarks.filter((site) =>
    !q
      ? true
      : `${site.name} ${site.description} ${site.category}`.toLowerCase().includes(q)
  );
  const limit = q ? 5 : 3;
  return matched.slice(0, limit).map((site) => ({
    id: `bm-${site.url}`,
    group: "精选书签",
    icon: site.mark,
    color: site.color,
    title: site.name,
    subtitle: site.description,
    badge: "外链 ↗",
    run: () => window.open(site.url, "_blank", "noopener,noreferrer")
  }));
});

const flatItems = computed(() => [
  ...articleItems.value,
  ...filteredActions.value,
  ...bookmarkItems.value
]);

const groupedSections = computed(() => {
  const map = new Map();
  flatItems.value.forEach((item, globalIndex) => {
    if (!map.has(item.group)) map.set(item.group, []);
    map.get(item.group).push({ ...item, globalIndex });
  });
  return Array.from(map.entries()).map(([label, items]) => ({ label, items }));
});

function executeItem(item) {
  if (!item) return;
  item.run();
  close();
}

function onKeydown(event) {
  if (event.key === "Escape") {
    event.preventDefault();
    close();
    return;
  }
  if (!flatItems.value.length) return;
  if (event.key === "ArrowDown") {
    event.preventDefault();
    activeIndex.value = (activeIndex.value + 1) % flatItems.value.length;
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    activeIndex.value =
      (activeIndex.value - 1 + flatItems.value.length) % flatItems.value.length;
  } else if (event.key === "Enter") {
    event.preventDefault();
    executeItem(flatItems.value[activeIndex.value]);
  }
}
</script>

<template>
  <Teleport to="body">
    <Transition name="cmd-fade">
      <div
        v-if="modelValue"
        class="cmd-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label="全局搜索与快捷命令"
        @mousedown.self="close"
      >
        <div class="cmd-modal" @keydown="onKeydown">
          <div class="cmd-search">
            <span class="cmd-search__icon" aria-hidden="true">⌕</span>
            <input
              ref="inputRef"
              v-model="query"
              type="search"
              placeholder="搜索技术文章、GPU 工具书签或快捷跳转…"
              aria-label="输入关键词搜索"
            />
            <span v-if="loadingArticles" class="cmd-search__spinner" aria-hidden="true"></span>
            <button type="button" class="cmd-search__esc" @click="close">ESC</button>
          </div>

          <div class="cmd-body">
            <template v-if="groupedSections.length">
              <section
                v-for="section in groupedSections"
                :key="section.label"
                class="cmd-group"
              >
                <p class="cmd-group__title">{{ section.label }}</p>
                <button
                  v-for="item in section.items"
                  :key="item.id"
                  type="button"
                  class="cmd-item"
                  :class="{ 'cmd-item--active': item.globalIndex === activeIndex }"
                  @mouseenter="activeIndex = item.globalIndex"
                  @click="executeItem(item)"
                >
                  <span
                    class="cmd-item__icon"
                    :style="item.color ? { background: item.color, color: '#fff' } : {}"
                  >
                    {{ item.icon }}
                  </span>
                  <span class="cmd-item__main">
                    <strong>{{ item.title }}</strong>
                    <small>{{ item.subtitle }}</small>
                  </span>
                  <span class="cmd-item__badge">{{ item.badge }}</span>
                </button>
              </section>
            </template>
            <div v-else class="cmd-empty">
              <p>没有找到与 “{{ query }}” 匹配的内容</p>
              <small>试试搜索 CUDA、ZKP、推理、Roofline 或分类名</small>
            </div>
          </div>

          <footer class="cmd-footer">
            <span><kbd>↑</kbd><kbd>↓</kbd> 上下选择</span>
            <span><kbd>↵</kbd> 立即打开</span>
            <span><kbd>⌘K</kbd> 随时呼出</span>
          </footer>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.cmd-backdrop {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: min(11vh, 96px) 16px 24px;
  background: rgba(11, 15, 31, 0.52);
  backdrop-filter: blur(8px);
}

.cmd-modal {
  width: min(640px, 100%);
  max-height: min(74vh, 600px);
  display: flex;
  flex-direction: column;
  border-radius: 20px;
  border: 1px solid var(--line-strong);
  background: var(--card);
  color: var(--ink);
  box-shadow: var(--shadow-lg);
  overflow: hidden;
}

.cmd-search {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 15px 18px;
  border-bottom: 1px solid var(--line);
  background: var(--bg-elevated);
}

.cmd-search__icon {
  font-size: 22px;
  line-height: 1;
  color: var(--brand-2);
}

.cmd-search input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--ink);
  font-size: 15px;
  font-weight: 500;
}

.cmd-search input::placeholder {
  color: var(--muted-2);
}

.cmd-search__spinner {
  width: 15px;
  height: 15px;
  border-radius: 50%;
  border: 2px solid var(--line);
  border-top-color: var(--brand-2);
  animation: cmd-spin 0.65s linear infinite;
}

@keyframes cmd-spin {
  to {
    transform: rotate(360deg);
  }
}

.cmd-search__esc {
  cursor: pointer;
  border: 1px solid var(--line);
  border-radius: 7px;
  background: var(--bg-subtle);
  color: var(--muted);
  padding: 4px 8px;
  font: 700 10.5px/1 "JetBrains Mono", "Space Grotesk", monospace;
}

.cmd-body {
  flex: 1;
  overflow-y: auto;
  padding: 10px;
  scrollbar-width: thin;
}

.cmd-group + .cmd-group {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid var(--line);
}

.cmd-group__title {
  margin: 4px 10px 6px;
  font: 800 10.5px/1.4 "Space Grotesk", "Noto Sans SC", sans-serif;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--brand);
}

.cmd-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.14s ease;
}

.cmd-item--active {
  background: var(--brand-2-soft);
}

.cmd-item__icon {
  flex: 0 0 34px;
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border-radius: 10px;
  background: var(--bg-subtle);
  color: var(--brand-2);
  font: 800 12px/1 "Space Grotesk", sans-serif;
}

.cmd-item--active .cmd-item__icon {
  background: var(--brand-2);
  color: #ffffff;
}

.cmd-item__main {
  flex: 1;
  min-width: 0;
}

.cmd-item__main strong {
  display: block;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cmd-item__main small {
  display: block;
  margin-top: 2px;
  font-size: 11.5px;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cmd-item__badge {
  flex-shrink: 0;
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--bg-subtle);
  color: var(--muted);
  font-size: 10.5px;
  font-weight: 700;
}

.cmd-item--active .cmd-item__badge {
  background: var(--brand-2);
  color: #ffffff;
}

.cmd-empty {
  padding: 36px 20px;
  text-align: center;
  color: var(--muted);
}

.cmd-empty p {
  margin: 0 0 6px;
  font-weight: 700;
  color: var(--ink);
}

.cmd-footer {
  display: flex;
  align-items: center;
  gap: 18px;
  flex-wrap: wrap;
  padding: 10px 18px;
  border-top: 1px solid var(--line);
  background: var(--bg-subtle);
  color: var(--muted);
  font-size: 11.5px;
}

.cmd-footer kbd {
  display: inline-block;
  margin-right: 4px;
  padding: 2px 6px;
  border-radius: 5px;
  border: 1px solid var(--line-strong);
  background: var(--card);
  color: var(--ink);
  font: 600 10.5px/1.2 "JetBrains Mono", monospace;
}

.cmd-fade-enter-active,
.cmd-fade-leave-active {
  transition: opacity 0.18s ease;
}

.cmd-fade-enter-active .cmd-modal,
.cmd-fade-leave-active .cmd-modal {
  transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease;
}

.cmd-fade-enter-from,
.cmd-fade-leave-to {
  opacity: 0;
}

.cmd-fade-enter-from .cmd-modal,
.cmd-fade-leave-to .cmd-modal {
  transform: translateY(-10px) scale(0.98);
  opacity: 0;
}
</style>
