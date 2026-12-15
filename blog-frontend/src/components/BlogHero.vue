<script setup>
const props = defineProps({
  keyword: { type: String, default: "" },
  activeTopic: { type: String, default: "" }
});

const emit = defineEmits(["update:keyword", "select-topic", "open-search"]);

const topics = ["CUDA", "LLM Inference", "Multi-GPU", "ZKP", "Roofline"];

function onTopicClick(topic) {
  const next = props.activeTopic === topic ? "" : topic;
  emit("select-topic", next);
}
</script>

<template>
  <section class="intro" aria-labelledby="hero-title">
    <h1 id="hero-title">让复杂系统变得清晰可感</h1>
    <p class="intro__text">
      你好，我是 Wynne。这里记录 GPU 并行计算、大模型推理引擎、多卡零知识证明，以及每一次深入底层的性能剖析与工程权衡。
    </p>

    <div class="intro__search">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="6.5" />
        <path d="m20 20-4.2-4.2" />
      </svg>
      <label class="sr-only" for="intro-search">搜索文章</label>
      <input
        id="intro-search"
        :value="keyword"
        type="search"
        placeholder="搜索文章"
        @input="emit('update:keyword', $event.target.value)"
      />
      <button
        v-if="keyword"
        type="button"
        class="intro__clear"
        aria-label="清空搜索词"
        @click="emit('update:keyword', '')"
      >
        清除
      </button>
      <button
        v-else
        type="button"
        class="intro__kbd"
        title="打开全局搜索"
        @click="emit('open-search')"
      >
        ⌘K
      </button>
    </div>

    <div class="intro__topics" role="group" aria-label="常看的主题">
      <button
        v-for="topic in topics"
        :key="topic"
        type="button"
        :class="{ 'is-active': activeTopic === topic }"
        :aria-pressed="activeTopic === topic"
        @click="onTopicClick(topic)"
      >
        {{ topic }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.intro {
  width: min(1080px, 90vw);
  margin: 0 auto;
  padding: 72px 0 8px;
}

.intro h1 {
  margin: 0;
  color: var(--ink);
  font-size: clamp(26px, 3.2vw, 34px);
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.3;
}

.intro__text {
  max-width: 560px;
  margin: 14px 0 0;
  color: var(--muted);
  font-size: 15px;
  line-height: 1.8;
}

.intro__search {
  max-width: 420px;
  margin-top: 32px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 0 10px;
  border-bottom: 1px solid var(--line-strong);
  color: var(--muted-2);
  transition: border-color 0.15s ease;
}

.intro__search:focus-within {
  border-bottom-color: var(--ink);
}

.intro__search svg {
  flex: 0 0 auto;
  width: 16px;
  height: 16px;
}

.intro__search input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  padding: 0;
  background: none;
  color: var(--ink);
  font-size: 15px;
}

.intro__search input::placeholder {
  color: var(--muted-2);
}

.intro__search input::-webkit-search-cancel-button {
  display: none;
}

.intro__clear,
.intro__kbd {
  flex: 0 0 auto;
  border: 0;
  background: none;
  padding: 0;
  color: var(--muted-2);
  font-size: 12px;
  cursor: pointer;
}

.intro__kbd {
  font-family: var(--font-mono);
}

.intro__clear:hover,
.intro__kbd:hover {
  color: var(--ink);
}

.intro__topics {
  margin-top: 16px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
}

.intro__topics button {
  border: 0;
  background: none;
  padding: 0;
  color: var(--muted);
  font-size: 13px;
  cursor: pointer;
  transition: color 0.15s ease;
}

.intro__topics button:hover {
  color: var(--ink);
}

.intro__topics button.is-active {
  color: var(--ink);
  text-decoration: underline;
  text-underline-offset: 4px;
}

@media (max-width: 600px) {
  .intro {
    padding-top: 40px;
  }
}
</style>
