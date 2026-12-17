<script setup>
import dayjs from "dayjs";
import { computed, onMounted, onUnmounted, reactive, ref, watch } from "vue";
import api from "../api/client";
import {
  createWebArticle,
  deleteWebArticle,
  getWebArticle,
  listWebArticles,
  previewMarkdown,
  updateWebArticle,
  writerChangePassword,
  writerLogin,
  writerLogout,
  writerResetPassword,
  writerStatus
} from "../api/adminArticles";
import { sanitizeHtmlDocument } from "../utils/sanitizeHtml";

// The login session lives in sessionStorage, so closing the tab means typing the password again.
const SESSION_KEY = "pai_blog_writer_session";
const DRAFT_KEY = "pai_blog_write_draft";

const token = ref(sessionStorage.getItem(SESSION_KEY) || "");
const authed = ref(false);
const gateMode = ref("loading"); // loading | login | setup | reset
const checking = ref(false);
const authError = ref("");
const authNotice = ref("");
const passwordInput = ref("");
const adminTokenInput = ref("");
const newPassword = ref("");
const newPasswordAgain = ref("");

const showChange = ref(false);
const change = reactive({ current: "", next: "", again: "", busy: false, error: "", done: "" });

const posts = ref([]);
const categories = ref([]);

const editingSlug = ref("");
const form = reactive(emptyForm());
const savedSnapshot = ref(JSON.stringify(emptyForm()));

const mode = ref("write");
const previewHtml = ref("");
const previewLoading = ref(false);

const busy = ref(false);
const message = ref("");
const error = ref("");
const publishedSlug = ref("");

function emptyForm() {
  return { title: "", slug: "", category: "", tags: "", summary: "", body: "" };
}

const dirty = computed(() => JSON.stringify(form) !== savedSnapshot.value);
const wordCount = computed(() => {
  const text = form.body.replace(/```[\s\S]*?```/g, " ");
  const cjk = (text.match(/[\u4e00-\u9fa5]/g) || []).length;
  const latin = (text.replace(/[\u4e00-\u9fa5]/g, " ").match(/\b\w+\b/g) || []).length;
  return cjk + latin;
});

function toDraft() {
  return {
    title: form.title,
    slug: form.slug,
    category: form.category,
    summary: form.summary,
    body: form.body,
    tags: form.tags
      .split(/[,，、]/)
      .map((t) => t.trim())
      .filter(Boolean)
  };
}

function fillForm(data) {
  Object.assign(form, emptyForm(), data);
  savedSnapshot.value = JSON.stringify(form);
}

/* ---------- auth ---------- */

const MIN_PASSWORD = 8;

async function checkStatus() {
  gateMode.value = "loading";
  authError.value = "";
  try {
    const status = await writerStatus(token.value);
    if (status.signedIn) {
      await enterEditor();
      return;
    }
    clearSession();
    gateMode.value = status.passwordSet ? "login" : "setup";
  } catch (e) {
    gateMode.value = "login";
    authError.value = e.message || "连接失败";
  }
}

function useSession(session) {
  token.value = session.token;
  sessionStorage.setItem(SESSION_KEY, session.token);
}

function clearSession() {
  token.value = "";
  sessionStorage.removeItem(SESSION_KEY);
}

async function enterEditor() {
  posts.value = await listWebArticles(token.value);
  authed.value = true;
  authError.value = "";
  authNotice.value = "";
  passwordInput.value = "";
  adminTokenInput.value = "";
  newPassword.value = "";
  newPasswordAgain.value = "";
  loadCategories();
  restoreDraft();
}

async function login() {
  if (!passwordInput.value) {
    authError.value = "请输入密码";
    return;
  }
  checking.value = true;
  authError.value = "";
  try {
    useSession(await writerLogin(passwordInput.value));
    await enterEditor();
  } catch (e) {
    passwordInput.value = "";
    authError.value = e.message || "登录失败";
    if (e.status === 409) gateMode.value = "setup";
  } finally {
    checking.value = false;
  }
}

function newPasswordProblem(next, again) {
  if (next.length < MIN_PASSWORD) return `密码至少 ${MIN_PASSWORD} 位`;
  if (next !== again) return "两次输入的密码不一样";
  return "";
}

async function resetPassword() {
  const problem = !adminTokenInput.value.trim()
    ? "请输入后台令牌"
    : newPasswordProblem(newPassword.value, newPasswordAgain.value);
  if (problem) {
    authError.value = problem;
    return;
  }
  checking.value = true;
  authError.value = "";
  try {
    useSession(await writerResetPassword(adminTokenInput.value.trim(), newPassword.value));
    await enterEditor();
    message.value = "密码已设置，以后用这个密码登录";
  } catch (e) {
    authError.value = e.message || "设置失败";
  } finally {
    checking.value = false;
  }
}

function openReset() {
  authError.value = "";
  gateMode.value = "reset";
}

async function signOut() {
  if (dirty.value && !confirm("有未发布的修改，确定退出吗？草稿会保留在这台电脑上。")) return;
  const session = token.value;
  clearSession();
  authed.value = false;
  gateMode.value = "login";
  showChange.value = false;
  try {
    await writerLogout(session);
  } catch {
    // The session is already gone from this browser.
  }
}

/** Called when an editor request comes back 401: the session expired or the password changed. */
function sessionExpired() {
  saveDraftNow();
  clearSession();
  authed.value = false;
  showChange.value = false;
  gateMode.value = "login";
  authNotice.value = "登录已过期，请重新输入密码。没发布的内容已存为本地草稿。";
}

function handleError(e) {
  if (e?.status === 401) {
    sessionExpired();
    return;
  }
  error.value = e?.message || "出错了";
}

async function changePassword() {
  change.error = "";
  change.done = "";
  if (!change.current) {
    change.error = "请输入当前密码";
    return;
  }
  const problem = newPasswordProblem(change.next, change.again);
  if (problem) {
    change.error = problem;
    return;
  }
  change.busy = true;
  try {
    useSession(await writerChangePassword(token.value, change.current, change.next));
    Object.assign(change, { current: "", next: "", again: "", done: "已修改，其他设备需要重新登录" });
  } catch (e) {
    if (e.status === 401 && e.message !== "当前密码不对") {
      sessionExpired();
    } else {
      change.error = e.message || "修改失败";
    }
  } finally {
    change.busy = false;
  }
}

async function loadCategories() {
  try {
    const res = await api.get("/categories");
    categories.value = (res.data || []).map((c) => c.name);
  } catch {
    categories.value = [];
  }
}

async function refreshPosts() {
  try {
    posts.value = await listWebArticles(token.value);
  } catch (e) {
    handleError(e);
  }
}

/* ---------- local draft ---------- */

let draftTimer = null;
watch(
  form,
  () => {
    if (!authed.value) return;
    clearTimeout(draftTimer);
    draftTimer = setTimeout(saveDraftNow, 500);
  },
  { deep: true }
);

function saveDraftNow() {
  clearTimeout(draftTimer);
  if (dirty.value) {
    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ slug: editingSlug.value, form: { ...form }, at: Date.now() })
    );
  }
}

function restoreDraft() {
  try {
    const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
    if (!saved?.form) return;
    editingSlug.value = saved.slug || "";
    Object.assign(form, emptyForm(), saved.form);
    savedSnapshot.value = saved.slug ? "" : JSON.stringify(emptyForm());
    message.value = `已恢复 ${dayjs(saved.at).format("MM-DD HH:mm")} 的本地草稿`;
  } catch {
    localStorage.removeItem(DRAFT_KEY);
  }
}

function clearDraft() {
  localStorage.removeItem(DRAFT_KEY);
}

/* ---------- editing ---------- */

function newPost() {
  if (dirty.value && !confirm("当前修改还没发布，确定丢弃并新建吗？")) return;
  editingSlug.value = "";
  fillForm(emptyForm());
  clearDraft();
  resetStatus();
  mode.value = "write";
}

async function openPost(slug) {
  if (slug === editingSlug.value) return;
  if (dirty.value && !confirm("当前修改还没发布，确定切换吗？")) return;
  resetStatus();
  try {
    const data = await getWebArticle(token.value, slug);
    editingSlug.value = slug;
    fillForm({
      title: data.title || "",
      slug: data.slug,
      category: data.category || "",
      tags: (data.tags || []).join(", "),
      summary: data.summary || "",
      body: data.body || ""
    });
    clearDraft();
    mode.value = "write";
  } catch (e) {
    handleError(e);
  }
}

async function publish() {
  resetStatus();
  if (!form.title.trim()) {
    error.value = "先写个标题";
    return;
  }
  if (!form.body.trim()) {
    error.value = "正文还是空的";
    return;
  }
  busy.value = true;
  try {
    const result = editingSlug.value
      ? await updateWebArticle(token.value, editingSlug.value, toDraft())
      : await createWebArticle(token.value, toDraft());
    const wasNew = !editingSlug.value;
    editingSlug.value = result.slug;
    form.slug = result.slug;
    savedSnapshot.value = JSON.stringify(form);
    clearDraft();
    publishedSlug.value = result.slug;
    message.value = wasNew ? "已发布" : "已更新";
    refreshPosts();
  } catch (e) {
    handleError(e);
  } finally {
    busy.value = false;
  }
}

async function removePost(post) {
  if (!confirm(`确定删除「${post.title}」？删除后无法恢复。`)) return;
  resetStatus();
  try {
    await deleteWebArticle(token.value, post.slug);
    if (editingSlug.value === post.slug) {
      editingSlug.value = "";
      fillForm(emptyForm());
      clearDraft();
    }
    message.value = "已删除";
    refreshPosts();
  } catch (e) {
    handleError(e);
  }
}

function resetStatus() {
  message.value = "";
  error.value = "";
  publishedSlug.value = "";
}

/* ---------- preview ---------- */

async function showPreview() {
  mode.value = "preview";
  previewLoading.value = true;
  try {
    const html = await previewMarkdown(token.value, form.body);
    previewHtml.value = sanitizeHtmlDocument(html).body.innerHTML;
  } catch (e) {
    previewHtml.value = "";
    handleError(e);
  } finally {
    previewLoading.value = false;
  }
}

/* ---------- textarea helpers ---------- */

function onWindowKeydown(event) {
  if (!authed.value || busy.value) return;
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
    event.preventDefault();
    publish();
  }
}

function onEditorKeydown(event) {
  if (event.key === "Tab" && !event.shiftKey) {
    event.preventDefault();
    const el = event.target;
    const { selectionStart: start, selectionEnd: end } = el;
    form.body = form.body.slice(0, start) + "  " + form.body.slice(end);
    requestAnimationFrame(() => {
      el.selectionStart = el.selectionEnd = start + 2;
    });
  }
}

function onBeforeUnload(event) {
  if (authed.value && dirty.value) {
    event.preventDefault();
    event.returnValue = "";
  }
}

onMounted(() => {
  window.addEventListener("beforeunload", onBeforeUnload);
  window.addEventListener("keydown", onWindowKeydown);
  checkStatus();
});

onUnmounted(() => {
  window.removeEventListener("beforeunload", onBeforeUnload);
  window.removeEventListener("keydown", onWindowKeydown);
  clearTimeout(draftTimer);
});
</script>

<template>
  <main class="container write-page">
    <section v-if="!authed" class="write-gate">
      <h1>写文章</h1>

      <p v-if="gateMode === 'loading'">正在检查登录状态…</p>

      <template v-else-if="gateMode === 'login'">
        <p>这里只有站长能用。输入写作密码登录。</p>
        <form class="write-gate__form" @submit.prevent="login">
          <input type="text" name="username" autocomplete="username" value="writer" hidden />
          <label class="sr-only" for="writer-password">写作密码</label>
          <input
            id="writer-password"
            v-model="passwordInput"
            type="password"
            autocomplete="current-password"
            placeholder="密码"
            :disabled="checking"
            autofocus
          />
          <button type="submit" :disabled="checking">{{ checking ? "登录中…" : "登录" }}</button>
        </form>
        <button type="button" class="write-gate__link" @click="openReset">忘记密码？</button>
      </template>

      <template v-else>
        <p v-if="gateMode === 'setup'">
          第一次使用：先设置一个写作密码。需要输入一次服务器上的后台令牌（<code>BLOG_ADMIN_TOKEN</code>），以后只要密码就能登录。
        </p>
        <p v-else>用服务器上的后台令牌（<code>BLOG_ADMIN_TOKEN</code>）重设写作密码。</p>
        <form class="write-gate__stack" @submit.prevent="resetPassword">
          <input type="text" name="username" autocomplete="username" value="writer" hidden />
          <label>
            <span>后台令牌</span>
            <input v-model="adminTokenInput" type="password" autocomplete="off" :disabled="checking" />
          </label>
          <label>
            <span>新密码</span>
            <input
              v-model="newPassword"
              type="password"
              autocomplete="new-password"
              placeholder="至少 8 位"
              :disabled="checking"
            />
          </label>
          <label>
            <span>再输一次</span>
            <input v-model="newPasswordAgain" type="password" autocomplete="new-password" :disabled="checking" />
          </label>
          <button type="submit" :disabled="checking">{{ checking ? "保存中…" : "设置密码并登录" }}</button>
        </form>
        <button v-if="gateMode === 'reset'" type="button" class="write-gate__link" @click="gateMode = 'login'">
          ← 返回登录
        </button>
      </template>

      <p v-if="authError" class="write-error" role="alert">{{ authError }}</p>
      <p v-else-if="authNotice" class="write-notice" role="status">{{ authNotice }}</p>
    </section>

    <div v-else class="write-layout">
      <aside class="write-side">
        <button type="button" class="write-side__new" @click="newPost">+ 新文章</button>
        <h2 class="section-label">网页发布的文章</h2>
        <p v-if="!posts.length" class="write-side__empty">还没有</p>
        <ul class="write-side__list">
          <li v-for="post in posts" :key="post.slug" :class="{ 'is-active': post.slug === editingSlug }">
            <button type="button" class="write-side__open" @click="openPost(post.slug)">
              <span>{{ post.title }}</span>
              <small>{{ post.date ? dayjs(post.date).format("YYYY-MM-DD") : "" }}</small>
            </button>
            <button type="button" class="write-side__delete" title="删除" @click="removePost(post)">删除</button>
          </li>
        </ul>
        <div class="write-side__account">
          <button type="button" class="write-side__signout" @click="showChange = !showChange">修改密码</button>
          <button type="button" class="write-side__signout" @click="signOut">退出</button>
        </div>
        <form v-if="showChange" class="write-side__change" @submit.prevent="changePassword">
          <input type="text" name="username" autocomplete="username" value="writer" hidden />
          <input v-model="change.current" type="password" autocomplete="current-password" placeholder="当前密码" />
          <input v-model="change.next" type="password" autocomplete="new-password" placeholder="新密码（至少 8 位）" />
          <input v-model="change.again" type="password" autocomplete="new-password" placeholder="再输一次" />
          <button type="submit" :disabled="change.busy">{{ change.busy ? "保存中…" : "保存新密码" }}</button>
          <p v-if="change.error" class="write-error">{{ change.error }}</p>
          <p v-else-if="change.done" class="write-notice">{{ change.done }}</p>
        </form>
      </aside>

      <section class="write-main">
        <div class="write-toolbar">
          <span class="write-toolbar__state">
            {{ editingSlug ? "编辑中" : "新文章" }}
            <template v-if="dirty"> · 未发布的修改</template>
          </span>
          <div class="write-toolbar__actions">
            <div class="write-tabs" role="tablist">
              <button type="button" role="tab" :aria-selected="mode === 'write'" :class="{ 'is-active': mode === 'write' }" @click="mode = 'write'">写作</button>
              <button type="button" role="tab" :aria-selected="mode === 'preview'" :class="{ 'is-active': mode === 'preview' }" @click="showPreview">预览</button>
            </div>
            <button type="button" class="write-publish" :disabled="busy" @click="publish">
              {{ busy ? "发布中…" : editingSlug ? "更新" : "发布" }}
            </button>
          </div>
        </div>

        <p v-if="error" class="write-error" role="alert">{{ error }}</p>
        <p v-else-if="message" class="write-message" role="status">
          {{ message }}
          <router-link v-if="publishedSlug" :to="`/article/${publishedSlug}`">查看文章 →</router-link>
        </p>

        <input v-model="form.title" class="write-title" type="text" placeholder="标题" maxlength="200" />

        <div class="write-meta">
          <label>
            <span>分类</span>
            <input v-model="form.category" list="write-categories" placeholder="默认" maxlength="100" />
            <datalist id="write-categories">
              <option v-for="c in categories" :key="c" :value="c" />
            </datalist>
          </label>
          <label>
            <span>标签</span>
            <input v-model="form.tags" placeholder="用逗号分隔" />
          </label>
          <label>
            <span>链接名</span>
            <input
              v-model="form.slug"
              :disabled="Boolean(editingSlug)"
              placeholder="可选，如 my-post"
              maxlength="80"
              :title="editingSlug ? '发布后链接名不能改' : '只能用小写字母、数字和连字符；留空会自动生成'"
            />
          </label>
          <label class="write-meta__wide">
            <span>摘要</span>
            <input v-model="form.summary" placeholder="可选，留空会从正文截取" maxlength="500" />
          </label>
        </div>

        <textarea
          v-show="mode === 'write'"
          v-model="form.body"
          class="write-body"
          placeholder="用 Markdown 写正文…"
          spellcheck="false"
          @keydown="onEditorKeydown"
        ></textarea>

        <div v-show="mode === 'preview'" class="write-preview">
          <p v-if="previewLoading" class="status">正在生成预览…</p>
          <p v-else-if="!form.body.trim()" class="status">正文还是空的</p>
          <article v-else class="markdown-content" v-html="previewHtml"></article>
        </div>

        <p class="write-foot">{{ wordCount }} 字 · ⌘/Ctrl + S 发布 · 草稿自动保存在这台电脑上</p>
      </section>
    </div>
  </main>
</template>

<style scoped>
.write-page {
  padding-top: 40px;
}

/* ---------- gate ---------- */
.write-gate {
  max-width: 420px;
  margin: 48px auto 0;
}

.write-gate h1 {
  margin: 0;
  font-size: 26px;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.write-gate p {
  margin: 10px 0 0;
  color: var(--muted);
  font-size: 14px;
  line-height: 1.8;
}

.write-gate code {
  font-family: var(--font-mono);
  font-size: 0.9em;
}

.write-gate__form {
  margin-top: 24px;
  display: flex;
  gap: 12px;
}

.write-gate__form input {
  flex: 1;
  min-width: 0;
  border: 0;
  border-bottom: 1px solid var(--line-strong);
  outline: 0;
  padding: 8px 0;
  background: none;
  color: var(--ink);
  font-size: 15px;
}

.write-gate__form input:focus {
  border-bottom-color: var(--ink);
}

/* ---------- shared buttons ---------- */
.write-gate__form button,
.write-publish {
  border: 1px solid var(--ink);
  border-radius: 6px;
  background: var(--ink);
  color: var(--bg);
  padding: 7px 18px;
  font-size: 14px;
  cursor: pointer;
}

.write-gate__form button:disabled,
.write-publish:disabled {
  opacity: 0.5;
  cursor: default;
}

.write-gate__link {
  margin-top: 14px;
  border: 0;
  background: none;
  padding: 0;
  color: var(--muted-2);
  font-size: 13px;
  cursor: pointer;
}

.write-gate__link:hover {
  color: var(--ink);
}

.write-gate__stack {
  margin-top: 24px;
  display: grid;
  gap: 14px;
}

.write-gate__stack label {
  display: grid;
  gap: 4px;
  font-size: 13px;
  color: var(--muted-2);
}

.write-gate__stack input,
.write-side__change input {
  border: 0;
  border-bottom: 1px solid var(--line-strong);
  outline: 0;
  padding: 6px 0;
  background: none;
  color: var(--ink);
  font-size: 15px;
}

.write-gate__stack input:focus,
.write-side__change input:focus {
  border-bottom-color: var(--ink);
}

.write-gate__stack button {
  justify-self: start;
  margin-top: 6px;
  border: 1px solid var(--ink);
  border-radius: 6px;
  background: var(--ink);
  color: var(--bg);
  padding: 7px 18px;
  font-size: 14px;
  cursor: pointer;
}

.write-gate__stack button:disabled {
  opacity: 0.5;
  cursor: default;
}

.write-notice {
  color: var(--muted);
  font-size: 13.5px;
}

.write-error {
  color: #b42318;
  font-size: 13.5px;
}

[data-theme="dark"] .write-error {
  color: #f97066;
}

/* ---------- layout ---------- */
.write-layout {
  display: grid;
  grid-template-columns: 200px minmax(0, 1fr);
  gap: 56px;
  align-items: start;
}

.write-side {
  position: sticky;
  top: 88px;
  font-size: 13.5px;
}

.write-side__new {
  border: 0;
  background: none;
  padding: 0;
  margin-bottom: 28px;
  color: var(--ink);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
}

.write-side__empty {
  margin: 0;
  color: var(--muted-2);
}

.write-side__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.write-side__list li {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 6px 0;
}

.write-side__open {
  flex: 1;
  min-width: 0;
  border: 0;
  background: none;
  padding: 0;
  text-align: left;
  color: var(--muted);
  cursor: pointer;
}

.write-side__open span {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.write-side__open small {
  color: var(--muted-2);
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
}

.write-side__open:hover,
.is-active .write-side__open {
  color: var(--ink);
}

.write-side__delete,
.write-side__signout {
  border: 0;
  background: none;
  padding: 0;
  color: var(--muted-2);
  font-size: 12px;
  cursor: pointer;
}

.write-side__delete {
  opacity: 0;
}

.write-side__list li:hover .write-side__delete,
.write-side__delete:focus-visible {
  opacity: 1;
}

.write-side__delete:hover {
  color: #b42318;
}

.write-side__account {
  margin-top: 28px;
  display: flex;
  gap: 16px;
}

.write-side__change {
  margin-top: 14px;
  display: grid;
  gap: 8px;
}

.write-side__change input {
  font-size: 13px;
}

.write-side__change button {
  justify-self: start;
  margin-top: 4px;
  border: 1px solid var(--line-strong);
  border-radius: 6px;
  background: none;
  color: var(--ink);
  padding: 4px 12px;
  font-size: 12.5px;
  cursor: pointer;
}

.write-side__change p {
  margin: 0;
  font-size: 12.5px;
}

.write-side__signout:hover {
  color: var(--ink);
}

/* ---------- editor ---------- */
.write-main {
  min-width: 0;
}

.write-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line);
}

.write-toolbar__state {
  color: var(--muted-2);
  font-size: 13px;
}

.write-toolbar__actions {
  display: flex;
  align-items: center;
  gap: 20px;
}

.write-tabs {
  display: flex;
  gap: 14px;
}

.write-tabs button {
  border: 0;
  background: none;
  padding: 0;
  color: var(--muted);
  font-size: 14px;
  cursor: pointer;
}

.write-tabs button.is-active {
  color: var(--ink);
  text-decoration: underline;
  text-underline-offset: 6px;
}

.write-message {
  color: var(--muted);
  font-size: 13.5px;
}

.write-message a {
  margin-left: 8px;
  color: var(--brand);
}

.write-title {
  width: 100%;
  margin-top: 28px;
  border: 0;
  outline: 0;
  padding: 0;
  background: none;
  color: var(--ink);
  font-size: clamp(24px, 3vw, 32px);
  font-weight: 700;
  letter-spacing: -0.015em;
}

.write-gate__stack input::placeholder,
.write-side__change input::placeholder,
.write-title::placeholder,
.write-meta input::placeholder,
.write-body::placeholder {
  color: var(--muted-2);
}

.write-meta {
  margin-top: 18px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px 24px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--line);
}

.write-meta label {
  display: flex;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
  font-size: 13.5px;
}

.write-meta__wide {
  grid-column: 1 / -1;
}

.write-meta span {
  flex: 0 0 auto;
  color: var(--muted-2);
}

.write-meta input {
  flex: 1;
  min-width: 0;
  border: 0;
  border-bottom: 1px solid transparent;
  outline: 0;
  padding: 2px 0;
  background: none;
  color: var(--ink);
  font-size: 13.5px;
}

.write-meta input:focus {
  border-bottom-color: var(--line-strong);
}

.write-meta input:disabled {
  color: var(--muted);
}

.write-body {
  display: block;
  width: 100%;
  min-height: 62vh;
  margin-top: 20px;
  border: 0;
  outline: 0;
  padding: 0;
  resize: vertical;
  background: none;
  color: var(--ink-soft);
  font: 14.5px/1.85 var(--font-mono);
}

.write-preview {
  min-height: 62vh;
  margin-top: 20px;
}

.write-preview .markdown-content {
  margin-top: 0;
  padding-top: 0;
  border-top: 0;
  max-width: 720px;
}

.write-foot {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
  color: var(--muted-2);
  font-size: 12px;
}

@media (max-width: 860px) {
  .write-layout {
    grid-template-columns: 1fr;
    gap: 32px;
  }

  .write-side {
    position: static;
    order: 2;
  }

  .write-meta {
    grid-template-columns: 1fr;
  }

  .write-toolbar {
    flex-wrap: wrap;
  }
}
</style>
