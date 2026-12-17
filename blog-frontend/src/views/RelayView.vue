<script setup>
import { computed, onMounted, ref } from "vue";
import { fetchRelayCatalog } from "../api/relay";

const FALLBACK_APPS = [
  "Cherry Studio",
  "CC Switch",
  "ChatBox",
  "Dify"
];

const FALLBACK_FEATURES = [
  { title: "极速", desc: "优化的网络架构，确保毫秒级响应时间" },
  { title: "安全可靠", desc: "企业级安全，提供全面的权限管理" },
  { title: "全球覆盖", desc: "多区域部署，实现稳定的全球访问" },
  { title: "开发者友好", desc: "兼容常见 AI 应用工作流的 API 路由" },
  { title: "高性能", desc: "支持高并发和自动负载均衡" },
  { title: "透明计费", desc: "按量付费，实时监控使用情况" },
  { title: "团队协作", desc: "多用户管理，灵活分配权限" },
  { title: "开源项目", desc: "社区驱动，可自托管、易于扩展" }
];

const FALLBACK_STEPS = [
  { title: "配置", desc: "注册账户，充值并创建 API 密钥" },
  { title: "连接", desc: "通过 OpenAI、Claude、Gemini 以及其他兼容 API 路由接入" },
  { title: "监控", desc: "通过实时分析跟踪用量、成本和性能" }
];




const RESPONSE_SAMPLE = `{
  "id": "chatcmpl-9x2k",
  "object": "chat.completion",
  "created": 1764139200,
  "choices": [{ "message": { "content": "你好！" } }],
  "usage": { "prompt_tokens": 8, "completion_tokens": 23,
             "total_tokens": 31 }
}`;

const catalog = ref(null);
const loading = ref(true);
const error = ref("");
const activeSample = ref(0);

const brand = computed(
  () =>
    catalog.value?.brand || {
      name: "Wynne Relay",
      baseUrl: "",
      consoleUrl: "/relay/console"
    }
);

const baseUrl = computed(() => {
  const raw = String(brand.value?.baseUrl || "").trim().replace(/\/+$/, "");
  if (raw) return raw;
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}/v1`;
  }
  return "/v1";
});

const samples = computed(() =>
  Array.isArray(catalog.value?.codeSamples) ? catalog.value.codeSamples : []
);

const activeSampleData = computed(
  () => samples.value[activeSample.value] || samples.value[0] || null
);

const resolvedCode = computed(() => {
  const code = activeSampleData.value?.code || "";
  return code.replaceAll("{baseUrl}", baseUrl.value);
});

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

const CODE_TOKEN_RE =
  /("(?:[^"\\]|\\.)*")(\s*:)?|(\b(?:true|false|null)\b)|(-?\b\d+(?:\.\d+)?\b)|(\/\/[^\n]*)/g;

function highlight(code) {
  return escapeHtml(code).replace(
    CODE_TOKEN_RE,
    (match, str, colon, bool, num, comment) => {
      if (str) {
        return colon
          ? `<span class="tok-key">${str}</span>${colon}`
          : `<span class="tok-str">${str}</span>`;
      }
      if (bool) return `<span class="tok-bool">${bool}</span>`;
      if (num) return `<span class="tok-num">${num}</span>`;
      if (comment) return `<span class="tok-com">${comment}</span>`;
      return match;
    }
  );
}

const highlightedCode = computed(() =>
  highlight(resolvedCode.value || "暂无代码示例")
);
const highlightedResponse = computed(() => highlight(RESPONSE_SAMPLE));

const stats = computed(() =>
  Array.isArray(catalog.value?.stats) ? catalog.value.stats : []
);

const apps = computed(() => {
  const raw = catalog.value?.apps;
  if (!Array.isArray(raw) || !raw.length) return FALLBACK_APPS;
  return raw
    .map((item) => (typeof item === "string" ? item : item?.name || ""))
    .filter((item) => item && item !== "更多");
});


const features = computed(() => {
  const raw = catalog.value?.features;
  if (!Array.isArray(raw) || !raw.length) return FALLBACK_FEATURES;
  return raw.map((item, index) => ({
    title:
      (typeof item === "string" ? item : item?.title || item?.name) ||
      FALLBACK_FEATURES[index % FALLBACK_FEATURES.length].title,
    desc:
      (typeof item === "object" && (item?.desc || item?.description)) ||
      FALLBACK_FEATURES[index % FALLBACK_FEATURES.length].desc
  }));
});

const steps = computed(() => {
  const raw = catalog.value?.steps;
  if (!Array.isArray(raw) || !raw.length) return FALLBACK_STEPS;
  return raw.map((item, index) => ({
    title:
      (typeof item === "string" ? item : item?.title || item?.name) ||
      FALLBACK_STEPS[index % FALLBACK_STEPS.length].title,
    desc:
      (typeof item === "object" && (item?.desc || item?.description)) ||
      FALLBACK_STEPS[index % FALLBACK_STEPS.length].desc
  }));
});


async function load(force = false) {
  loading.value = true;
  error.value = "";
  try {
    catalog.value = await fetchRelayCatalog({ force });
    if (activeSample.value >= samples.value.length) activeSample.value = 0;
  } catch (e) {
    error.value = e?.message || "中转目录加载失败";
  } finally {
    loading.value = false;
  }
}

function pad(index) {
  return String(index + 1).padStart(2, "0");
}

onMounted(() => load());
</script>

<template>
  <main>
    <section v-if="loading" class="relay-loading" aria-busy="true" aria-live="polite">
      <div class="relay-loading__left">
        <div class="r-skeleton" style="width: 132px; height: 30px"></div>
        <div class="r-skeleton" style="width: 92%; height: 64px"></div>
        <div class="r-skeleton" style="width: 72%; height: 64px"></div>
        <div class="r-skeleton" style="width: 88%; height: 20px"></div>
        <div class="r-skeleton" style="width: 64%; height: 20px"></div>
        <div class="r-skeleton" style="width: 260px; height: 44px; margin-top: 10px"></div>
      </div>
      <div class="r-skeleton" style="height: 420px"></div>
    </section>

    <section v-else-if="error" class="r-state">
      <p class="r-error">{{ error }}</p>
      <p>中转目录暂时无法加载，请稍后重试。</p>
      <button class="r-btn" type="button" @click="load(true)">重新加载</button>
    </section>

    <template v-else>
      <section class="r-hero-wrap">
        <div class="r-hero">
          <div class="r-hero__body">
            <p class="relay-eyebrow">{{ catalog?.hero?.badge || "人工智能应用基座" }}</p>
            <h1>
              {{ catalog?.hero?.title || "统一 API 网关，服务于" }}<br />
              <span class="relay-accent">{{ catalog?.hero?.accent || "海量 AI 模型" }}</span>
            </h1>
            <p class="r-hero__lead">
              {{
                catalog?.hero?.subtitle ||
                catalog?.hero?.description ||
                "通过统一、标准的接口协议接入海量模型。承载 AI 应用，高效管理数字资产，连接未来。"
              }}
            </p>
            <div class="r-hero__actions">
              <router-link class="r-btn" to="/relay/sign-up">开始使用</router-link>
              <router-link class="r-btn r-btn--ghost" to="/relay/pricing">查看定价</router-link>
              <router-link class="r-text-link" to="/relay/docs">接入文档 →</router-link>
            </div>
            <p v-if="apps.length" class="r-apps">
              <span>常用应用</span>
              <template v-for="(app, index) in apps" :key="app">
                <span v-if="index" class="r-apps__sep" aria-hidden="true">·</span>{{ app }}
              </template>
            </p>
          </div>

          <div class="relay-codecard">
            <div class="relay-codecard__bar">
              <div class="relay-codecard__tabs" role="tablist" aria-label="代码示例语言">
                <button
                  v-for="(sample, index) in samples"
                  :key="sample.label || index"
                  class="relay-codecard__tab"
                  :class="{ 'relay-codecard__tab--active': activeSample === index }"
                  type="button"
                  role="tab"
                  :aria-selected="activeSample === index"
                  @click="activeSample = index"
                >
                  {{ sample.label || `示例 ${index + 1}` }}
                </button>
              </div>
              <span class="relay-codecard__endpoint">POST /v1/chat/completions</span>
            </div>

            <div class="relay-codecard__body">
              <p class="relay-codecard__label">请求</p>
              <pre><code v-html="highlightedCode"></code></pre>
              <p class="relay-codecard__label">响应</p>
              <pre><code v-html="highlightedResponse"></code></pre>
            </div>
          </div>
        </div>
      </section>

      <section v-if="stats.length" class="r-stats" aria-label="站点统计">
        <div v-for="stat in stats" :key="stat.label" class="r-stat">
          <strong>{{ stat.value }}</strong>
          <span>{{ stat.label }}</span>
        </div>
      </section>

      <section class="r-section">
        <h2 class="r-section__title">为什么用它</h2>
        <ol class="r-features">
          <li v-for="(feature, index) in features" :key="`${feature.title}-${index}`">
            <span class="r-features__num">{{ pad(index) }}</span>
            <h3>{{ feature.title }}</h3>
            <p>{{ feature.desc }}</p>
          </li>
        </ol>
      </section>

      <section class="r-section">
        <h2 class="r-section__title">三步上手</h2>
        <ol class="r-steps">
          <li v-for="(step, index) in steps" :key="`${step.title}-${index}`">
            <span class="r-steps__num">{{ index + 1 }}</span>
            <div>
              <h3>{{ step.title }}</h3>
              <p>{{ step.desc }}</p>
            </div>
          </li>
        </ol>
      </section>

      <section class="r-section r-cta">
        <h2>准备好简化你的 AI 集成了吗？</h2>
        <p>注册后创建 API 令牌，把 SDK 的 base_url 换成本站地址即可。</p>
        <div class="r-cta__actions">
          <router-link class="r-btn" to="/relay/sign-up">开始使用</router-link>
          <router-link class="r-btn r-btn--ghost" to="/relay/pricing">查看定价</router-link>
        </div>
      </section>
    </template>
  </main>
</template>
