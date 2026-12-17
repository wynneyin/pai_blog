<script setup>
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import {
  forgotRelayPassword,
  loginRelay,
  registerRelay,
  resetRelayPassword,
  saveRelaySession
} from "../api/relay";
import ThemeToggle from "../components/ThemeToggle.vue";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const route = useRoute();
const router = useRouter();

const email = ref("");
const password = ref("");
const confirmPassword = ref("");
const error = ref("");
const success = ref("");
const submitting = ref(false);
const showPassword = ref(false);

const mode = computed(() => {
  const name = String(route.name || "").toLowerCase();
  const path = String(route.path || "");
  if (name.includes("forgot") || path.includes("forgot-password")) {
    return "forgot";
  }
  if (name.includes("reset") || path.includes("reset-password")) {
    return "reset";
  }
  if (
    name.includes("sign-up") ||
    name.includes("signup") ||
    name.includes("register")
  ) {
    return "signup";
  }
  return path.endsWith("sign-up") || path.endsWith("signup")
    ? "signup"
    : "signin";
});

const isSignUp = computed(() => mode.value === "signup");
const isForgot = computed(() => mode.value === "forgot");
const isReset = computed(() => mode.value === "reset");

const resetToken = computed(() => {
  const raw = String(route.hash || "").replace(/^#/, "");
  if (!raw) return "";
  return (new URLSearchParams(raw).get("token") || "").trim();
});

const heading = computed(
  () =>
    ({
      signin: "登录",
      signup: "创建一个账户",
      forgot: "找回密码",
      reset: "设置新密码"
    })[mode.value]
);

const lead = computed(
  () =>
    ({
      signin: "欢迎回来，继续管理你的中转账户。",
      signup: "注册后即可创建 API 令牌、查看用量和充值。",
      forgot: "输入注册邮箱，我们会发送一封重置密码的邮件。",
      reset: "设置新密码后，旧密码、所有登录会话和 API Key 都会失效。"
    })[mode.value]
);

const switchPath = computed(() => {
  if (isForgot.value || isReset.value) return "/relay/sign-in";
  const path = isSignUp.value ? "/relay/sign-in" : "/relay/sign-up";
  const redirect = route.query.redirect;
  return typeof redirect === "string" && redirect
    ? { path, query: { redirect } }
    : path;
});
const switchLead = computed(() => {
  if (isForgot.value || isReset.value) return "想起密码了？";
  return isSignUp.value ? "已有账户？" : "没有账号？";
});
const switchLabel = computed(() => {
  if (isForgot.value || isReset.value) return "返回登录";
  return isSignUp.value ? "登录" : "注册";
});

const submitLabel = computed(() => {
  if (submitting.value) {
    return {
      signin: "登录中…",
      signup: "创建中…",
      forgot: "发送中…",
      reset: "提交中…"
    }[mode.value];
  }
  return {
    signin: "登录",
    signup: "创建账户",
    forgot: "发送重置邮件",
    reset: "保存新密码"
  }[mode.value];
});

watch(
  () => [route.path, route.hash],
  () => {
    error.value = "";
    success.value = "";
    password.value = "";
    confirmPassword.value = "";
    showPassword.value = false;
  }
);

function emailProblem(value) {
  if (!value) return "请输入邮箱";
  if (value.length > 120) return "邮箱长度不能超过 120 个字符";
  if (!EMAIL_RE.test(value)) return "邮箱格式不正确";
  return "";
}

function passwordProblem(value, label) {
  if (!value) return `请输入${label}`;
  if (value.length < 8 || value.length > 72) return "密码长度需为 8-72 位";
  return "";
}

function validate() {
  if (isForgot.value) return emailProblem(email.value.trim());
  if (isReset.value) {
    if (!resetToken.value) return "重置链接不完整，请重新申请找回密码";
    const problem = passwordProblem(password.value, "新密码");
    if (problem) return problem;
    if (!confirmPassword.value) return "请再次输入新密码";
    if (password.value !== confirmPassword.value) return "两次输入的密码不一致";
    return "";
  }

  const emailIssue = emailProblem(email.value.trim());
  if (emailIssue) return emailIssue;
  if (!password.value) return "请输入密码";
  if (isSignUp.value) {
    const problem = passwordProblem(password.value, "密码");
    if (problem) return problem;
    if (!confirmPassword.value) return "请再次输入密码";
    if (password.value !== confirmPassword.value) {
      return "两次输入的密码不一致";
    }
  }
  return "";
}

function redirectTarget() {
  const raw = route.query.redirect;
  const value = typeof raw === "string" ? raw : "";
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  return "/relay/console";
}

async function submit() {
  if (submitting.value) return;
  error.value = "";
  success.value = "";
  const problem = validate();
  if (problem) {
    error.value = problem;
    return;
  }

  submitting.value = true;
  try {
    if (isForgot.value) {
      await forgotRelayPassword(email.value.trim());
      success.value = "forgot";
      return;
    }
    if (isReset.value) {
      await resetRelayPassword(resetToken.value, password.value);
      success.value = "reset";
      password.value = "";
      confirmPassword.value = "";
      // Drop the consumed token from the address bar and history entry.
      if (typeof window !== "undefined" && window.history?.replaceState) {
        window.history.replaceState(
          window.history.state,
          "",
          route.fullPath.split("#")[0]
        );
      }
      return;
    }

    const data = isSignUp.value
      ? await registerRelay(email.value.trim(), password.value)
      : await loginRelay(email.value.trim(), password.value);
    if (!data?.token) {
      throw new Error("登录响应缺少令牌，请稍后重试");
    }
    saveRelaySession(data.token, data.user || null);
    password.value = "";
    confirmPassword.value = "";
    await router.replace(redirectTarget());
  } catch (e) {
    error.value = e?.message || "操作失败，请稍后重试";
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="auth-page">
    <header class="auth-top">
      <span class="auth-brand">
        <router-link to="/" class="auth-brand__home">Wynne</router-link>
        <span class="auth-brand__sep" aria-hidden="true">/</span>
        <router-link to="/relay" class="auth-brand__sub">中转</router-link>
      </span>
      <ThemeToggle />
    </header>

    <main class="auth-panel">
      <header class="auth-head">
        <h1>{{ heading }}</h1>
        <p class="auth-lead">{{ lead }}</p>
        <p class="auth-switch">
          {{ switchLead }}
          <router-link :to="switchPath">{{ switchLabel }}</router-link>
        </p>
      </header>

      <section v-if="success" class="auth-success" role="status">
        <span class="auth-success__icon" aria-hidden="true">✓</span>
        <div>
          <strong>{{ success === "reset" ? "密码已重置" : "请查收邮件" }}</strong>
          <p v-if="success === 'reset'">
            新密码已经生效，所有旧登录会话和 API Key 已失效。请使用新密码重新登录，并为客户端创建新的 API Key。
          </p>
          <p v-else>
            如果该邮箱已注册，我们已发送重置链接。请检查收件箱和垃圾邮件，链接 30
            分钟内有效且只能使用一次。
          </p>
          <router-link class="auth-success__link" to="/relay/sign-in">
            返回登录 →
          </router-link>
        </div>
      </section>

      <template v-else>
        <p v-if="error" class="auth-error" role="alert">{{ error }}</p>

        <div v-if="isReset && !resetToken" class="auth-error" role="alert">
          重置链接不完整或已失效，请重新申请找回密码。
          <router-link class="auth-inline-link" to="/relay/forgot-password">
            发送新的重置邮件
          </router-link>
        </div>

        <form v-else class="auth-form" novalidate @submit.prevent="submit">
          <label v-if="!isReset" class="auth-field">
            <span>邮箱</span>
            <input
              v-model="email"
              type="email"
              name="email"
              autocomplete="email"
              placeholder="name@example.com"
              maxlength="120"
              :disabled="submitting"
            />
          </label>

          <label v-if="!isForgot" class="auth-field">
            <span>{{ isReset ? "新密码" : "密码" }}</span>
            <span class="auth-field__control">
              <input
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                name="password"
                :autocomplete="isSignUp || isReset ? 'new-password' : 'current-password'"
                :placeholder="
                  isSignUp || isReset ? '8-72 位字符' : '请输入密码'
                "
                maxlength="72"
                :disabled="submitting"
              />
              <button
                class="auth-eye"
                type="button"
                :aria-label="showPassword ? '隐藏密码' : '显示密码'"
                @click="showPassword = !showPassword"
              >
                {{ showPassword ? "隐藏" : "显示" }}
              </button>
            </span>
          </label>

          <label v-if="isSignUp || isReset" class="auth-field">
            <span>确认密码</span>
            <input
              v-model="confirmPassword"
              :type="showPassword ? 'text' : 'password'"
              name="confirm-password"
              autocomplete="new-password"
              :placeholder="isReset ? '再次输入新密码' : '再次输入密码'"
              maxlength="72"
              :disabled="submitting"
            />
          </label>

          <p v-if="mode === 'signin'" class="auth-aside">
            <router-link to="/relay/forgot-password">忘记密码？</router-link>
          </p>

          <button class="auth-submit" type="submit" :disabled="submitting">
            {{ submitLabel }}
          </button>
        </form>
      </template>

      <p class="auth-foot">
        <template v-if="isReset">
          重置链接 30 分钟内有效，只能使用一次。遇到问题请联系管理员重新发送。
        </template>
        <template v-else-if="isForgot">
          出于安全考虑，我们不会提示该邮箱是否已注册。密码长度需为 8-72 位。
        </template>
        <template v-else>
          继续即表示你同意本站的服务条款与隐私政策。密码长度需为 8-72 位。
        </template>
      </p>
    </main>
  </div>
</template>

<style scoped>
.auth-page {
  --text: var(--ink);
  min-height: 100vh;
  padding: 0 20px;
  background: var(--bg);
  color: var(--text);
  font-family: var(--font-sans);
  -webkit-font-smoothing: antialiased;
}

.auth-page a {
  color: inherit;
}

.auth-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  max-width: 1080px;
  height: 60px;
  margin: 0 auto;
}

.auth-brand {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  font-size: 15px;
}

.auth-brand__home {
  font-weight: 600;
  letter-spacing: -0.01em;
}

.auth-brand__sep {
  color: var(--muted-2);
}

.auth-page .auth-brand__sub {
  color: var(--muted);
}

.auth-page .auth-brand__sub:hover {
  color: var(--ink);
}

.auth-panel {
  width: min(380px, 100%);
  margin: 0 auto;
  padding: 72px 0 72px;
}

.auth-head h1 {
  margin: 0;
  font-size: 24px;
  font-weight: 600;
  letter-spacing: -0.015em;
  line-height: 1.3;
}

.auth-lead {
  margin: 8px 0 0;
  color: var(--muted);
  font-size: 14px;
  line-height: 1.65;
}

.auth-switch {
  margin: 12px 0 0;
  font-size: 14px;
  color: var(--muted);
}

.auth-page .auth-switch a {
  color: var(--ink);
  text-decoration: underline;
  text-decoration-color: var(--line-strong);
  text-underline-offset: 3px;
}

.auth-page .auth-switch a:hover {
  text-decoration-color: var(--ink);
}

.auth-error {
  margin: 20px 0 0;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-left: 2px solid var(--danger);
  border-radius: 6px;
  color: var(--danger);
  font-size: 13px;
  line-height: 1.55;
  word-break: break-word;
}

.auth-page .auth-inline-link {
  margin-left: 6px;
  color: var(--danger);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.auth-success {
  display: flex;
  gap: 12px;
  margin-top: 24px;
  padding: 16px;
  border: 1px solid var(--line);
  border-radius: 8px;
}

.auth-success__icon {
  flex: 0 0 22px;
  height: 22px;
  display: grid;
  place-items: center;
  border: 1px solid var(--ok);
  border-radius: 50%;
  color: var(--ok);
  font-size: 12px;
}

.auth-success strong {
  display: block;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.5;
}

.auth-success p {
  margin: 6px 0 0;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.7;
}

.auth-page .auth-success__link {
  display: inline-block;
  margin-top: 10px;
  font-size: 13.5px;
}

.auth-page .auth-success__link:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.auth-form {
  margin-top: 28px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.auth-field > span:first-child {
  display: block;
  margin-bottom: 6px;
  font-size: 13px;
  font-weight: 500;
  color: var(--ink-soft);
}

.auth-field input {
  width: 100%;
  height: 40px;
  padding: 0 12px;
  border: 1px solid var(--line-strong);
  border-radius: 6px;
  background: var(--bg);
  color: var(--text);
  font-size: 14px;
  font-family: var(--font-sans);
  outline: none;
  transition: border-color 0.15s, box-shadow 0.15s;
}

.auth-field input::placeholder {
  color: var(--muted-2);
}

.auth-field input:focus {
  border-color: var(--ink);
  box-shadow: var(--focus-ring);
}

.auth-field input:disabled {
  background: var(--bg-subtle);
  cursor: not-allowed;
}

.auth-field__control {
  position: relative;
  display: block;
}

.auth-field__control input {
  padding-right: 56px;
}

.auth-eye {
  position: absolute;
  top: 50%;
  right: 6px;
  transform: translateY(-50%);
  padding: 4px 8px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--muted);
  font-size: 12.5px;
  font-family: var(--font-sans);
  cursor: pointer;
}

.auth-eye:hover {
  color: var(--ink);
}

.auth-aside {
  margin: -6px 0 0;
  text-align: right;
  font-size: 13px;
}

.auth-page .auth-aside a {
  color: var(--muted);
}

.auth-page .auth-aside a:hover {
  color: var(--ink);
}

.auth-submit {
  width: 100%;
  height: 40px;
  margin-top: 4px;
  border: 1px solid var(--ink);
  border-radius: 6px;
  background: var(--ink);
  color: var(--bg);
  font-size: 14px;
  font-weight: 500;
  font-family: var(--font-sans);
  cursor: pointer;
  transition: opacity 0.15s;
}

.auth-submit:hover:not(:disabled) {
  opacity: 0.86;
}

.auth-submit:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.auth-foot {
  margin: 24px 0 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--muted-2);
}

@media (max-width: 640px) {
  .auth-panel {
    padding-top: 40px;
  }
}
</style>
