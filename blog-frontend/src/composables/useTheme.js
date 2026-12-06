import { computed, ref } from "vue";

const STORAGE_KEY = "pai_blog_theme";

function detectInitialTheme() {
  if (typeof window === "undefined") return "light";
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    /* ignore storage restrictions */
  }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

const theme = ref(detectInitialTheme());

function applyThemeToDom(next) {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-theme", next);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", next === "dark" ? "#0d1329" : "#a8daf2");
  }
}

applyThemeToDom(theme.value);

export function useTheme() {
  const isDark = computed(() => theme.value === "dark");

  function setTheme(next) {
    const normalized = next === "dark" ? "dark" : "light";
    theme.value = normalized;
    applyThemeToDom(normalized);
    try {
      localStorage.setItem(STORAGE_KEY, normalized);
    } catch {
      /* ignore storage restrictions */
    }
  }

  function toggleTheme() {
    setTheme(theme.value === "dark" ? "light" : "dark");
  }

  return {
    theme,
    isDark,
    setTheme,
    toggleTheme
  };
}
