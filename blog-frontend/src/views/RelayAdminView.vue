<script setup>
import { onMounted, ref } from "vue";
import dayjs from "dayjs";
import {
  fetchAdminRelayTopups,
  fetchAdminRelayUsers,
  updateAdminRelayTopupStatus
} from "../api/relay";

const TOKEN_KEY = "pai_relay_admin_token";

const TOPUP_STATUS = {
  pending: "待支付",
  paid: "已支付",
  cancelled: "已取消"
};

const token = ref(sessionStorage.getItem(TOKEN_KEY) || "");
const tab = ref("topups");
const topupStatus = ref("");
const users = ref([]);
const usersTotal = ref(0);
const topups = ref([]);
const topupsTotal = ref(0);
const loading = ref(false);
const error = ref("");
const loaded = ref(false);
const updating = ref("");

const statusFilters = [
  { value: "", label: "全部" },
  { value: "pending", label: "待支付" },
  { value: "paid", label: "已支付" },
  { value: "cancelled", label: "已取消" }
];

function cents(value) {
  const number = Number(value);
  return Number.isFinite(number) ? (number / 100).toFixed(2) : "0.00";
}

function formatTime(iso) {
  return iso ? dayjs(iso).format("YYYY-MM-DD HH:mm") : "—";
}

function statusText(status) {
  return TOPUP_STATUS[status] || status || "—";
}

function errorMessage(e, fallback) {
  if (e?.status === 401) return "管理员令牌不正确，请重新输入";
  return e?.message || fallback;
}

async function load() {
  const key = token.value.trim();
  if (!key) {
    error.value = "请输入管理员令牌（服务端 BLOG_ADMIN_TOKEN）";
    loaded.value = false;
    return;
  }
  loading.value = true;
  error.value = "";
  try {
    if (tab.value === "users") {
      const data = await fetchAdminRelayUsers(key, { limit: 100 });
      users.value = Array.isArray(data?.list) ? data.list : [];
      usersTotal.value = Number(data?.total) || users.value.length;
    } else {
      const data = await fetchAdminRelayTopups(key, {
        status: topupStatus.value,
        limit: 100
      });
      topups.value = Array.isArray(data?.list) ? data.list : [];
      topupsTotal.value = Number(data?.total) || topups.value.length;
    }
    sessionStorage.setItem(TOKEN_KEY, key);
    loaded.value = true;
  } catch (e) {
    error.value = errorMessage(e, "加载失败");
    loaded.value = false;
  } finally {
    loading.value = false;
  }
}

function switchTab(next) {
  if (tab.value === next) return;
  tab.value = next;
  error.value = "";
  if (token.value.trim()) load();
}

function setTopupFilter(value) {
  if (topupStatus.value === value) return;
  topupStatus.value = value;
  if (token.value.trim()) load();
}

async function setTopupStatus(order, status) {
  if (!order?.orderNo) return;
  updating.value = order.orderNo;
  error.value = "";
  try {
    await updateAdminRelayTopupStatus(token.value.trim(), order.orderNo, status);
    await load();
  } catch (e) {
    error.value = errorMessage(e, "状态更新失败");
  } finally {
    updating.value = "";
  }
}

onMounted(() => {
  if (token.value) load();
});
</script>

<template>
  <main class="relay-admin">
    <div class="ra-wrap">
      <header class="ra-head">
        <h1 class="ra-title">中转后台</h1>
        <p class="ra-desc">
          管理已注册用户与充值订单，查看余额流水，并处理待支付的订单。令牌仅保存在当前标签页。
        </p>
      </header>

      <form class="ra-token" @submit.prevent="load">
        <input
          v-model="token"
          class="ra-input"
          type="password"
          placeholder="管理员令牌"
          autocomplete="off"
          aria-label="管理员令牌"
          :disabled="loading"
        />
        <button class="ra-btn ra-btn--primary" type="submit" :disabled="loading">
          {{ loading ? "加载中…" : "加载数据" }}
        </button>
      </form>

      <div v-if="error" class="ra-alert" role="alert">
        <span class="ra-alert__dot" aria-hidden="true">!</span>
        <span>{{ error }}</span>
      </div>

      <section class="ra-panel" :aria-busy="loading">
        <div v-if="loading" class="ra-progress" aria-hidden="true"><span></span></div>

        <div class="ra-panel__head">
          <div class="ra-tabs" role="tablist" aria-label="后台数据类型">
            <button
              class="ra-tab"
              :class="{ 'ra-tab--active': tab === 'users' }"
              type="button"
              role="tab"
              :aria-selected="tab === 'users'"
              @click="switchTab('users')"
            >
              用户
            </button>
            <button
              class="ra-tab"
              :class="{ 'ra-tab--active': tab === 'topups' }"
              type="button"
              role="tab"
              :aria-selected="tab === 'topups'"
              @click="switchTab('topups')"
            >
              充值订单
            </button>
          </div>
          <span v-if="loaded" class="ra-count">
            <template v-if="tab === 'users'">共 {{ usersTotal }} 位用户</template>
            <template v-else>共 {{ topupsTotal }} 笔订单</template>
          </span>
        </div>

        <div v-if="tab === 'topups'" class="ra-filters" role="group" aria-label="订单状态筛选">
          <button
            v-for="item in statusFilters"
            :key="item.value"
            class="ra-chip"
            :class="{ 'ra-chip--active': topupStatus === item.value }"
            type="button"
            @click="setTopupFilter(item.value)"
          >
            {{ item.label }}
          </button>
        </div>

        <template v-if="tab === 'users'">
          <div v-if="users.length" class="ra-table-wrap">
            <table class="ra-table ra-table--users">
              <thead>
                <tr>
                  <th scope="col">邮箱</th>
                  <th scope="col">余额</th>
                  <th scope="col">令牌数</th>
                  <th scope="col">累计实付</th>
                  <th scope="col">注册时间</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in users" :key="item.id || item.email">
                  <td class="ra-table__email">{{ item.email || "—" }}</td>
                  <td class="ra-money">¥{{ cents(item.balanceCents) }}</td>
                  <td>{{ item.keyCount ?? 0 }}</td>
                  <td class="ra-money ra-money--paid">¥{{ cents(item.paidTopupCents) }}</td>
                  <td class="ra-time">{{ formatTime(item.createdAt) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-else-if="loading" class="ra-state">
            <span class="ra-spinner" aria-hidden="true"></span>
            正在加载用户…
          </p>
          <p v-else-if="loaded" class="ra-state">暂无用户。</p>
          <p v-else class="ra-state">输入管理员令牌后加载数据。</p>
        </template>

        <template v-else>
          <div v-if="topups.length" class="ra-table-wrap">
            <table class="ra-table ra-table--topups">
              <thead>
                <tr>
                  <th scope="col">订单号</th>
                  <th scope="col">邮箱</th>
                  <th scope="col">档位</th>
                  <th scope="col">实付 / 到账</th>
                  <th scope="col">状态</th>
                  <th scope="col">创建时间</th>
                  <th scope="col">操作</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="order in topups" :key="order.orderNo">
                  <td class="ra-table__order">{{ order.orderNo }}</td>
                  <td class="ra-table__email">{{ order.email || "—" }}</td>
                  <td>{{ order.planName || "—" }}</td>
                  <td>
                    <span class="ra-money">¥{{ cents(order.amountCents) }}</span>
                    <span class="ra-sub">到账 ¥{{ cents(order.creditCents) }}</span>
                  </td>
                  <td>
                    <span class="ra-status" :class="`ra-status--${order.status}`">
                      {{ statusText(order.status) }}
                    </span>
                  </td>
                  <td class="ra-time">{{ formatTime(order.createdAt) }}</td>
                  <td>
                    <div v-if="order.status === 'pending'" class="ra-actions">
                      <button
                        class="ra-btn ra-btn--primary ra-btn--sm"
                        type="button"
                        :disabled="updating === order.orderNo"
                        @click="setTopupStatus(order, 'paid')"
                      >
                        {{ updating === order.orderNo ? "处理中…" : "标记已支付" }}
                      </button>
                      <button
                        class="ra-btn ra-btn--ghost ra-btn--sm"
                        type="button"
                        :disabled="updating === order.orderNo"
                        @click="setTopupStatus(order, 'cancelled')"
                      >
                        取消订单
                      </button>
                    </div>
                    <span v-else class="ra-muted">—</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-else-if="loading" class="ra-state">
            <span class="ra-spinner" aria-hidden="true"></span>
            正在加载订单…
          </p>
          <p v-else-if="loaded" class="ra-state">当前筛选下没有充值订单。</p>
          <p v-else class="ra-state">输入管理员令牌后加载数据。</p>
        </template>
      </section>
    </div>
  </main>
</template>

<style scoped>
.relay-admin {
  min-height: 100vh;
  padding: 60px 0 0;
  color: var(--ink);
  background: var(--bg);
  font-family: var(--font-sans);
}

.relay-admin,
.relay-admin * {
  box-sizing: border-box;
}

.ra-wrap {
  width: 100%;
  max-width: 1080px;
  margin: 0 auto;
  padding: 56px 24px 72px;
}

.ra-head {
  margin-bottom: 24px;
}


.ra-title {
  margin: 0 0 8px;
  color: var(--ink);
  font-size: 28px;
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.2;
}

.ra-desc {
  margin: 0;
  max-width: 640px;
  color: var(--r-muted, var(--muted));
  font-size: 14px;
  line-height: 1.7;
}



.ra-token {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  max-width: 560px;
}







.ra-input {
  flex: 1 1 240px;
  min-width: 0;
  height: 38px;
  padding: 0 12px;
  border: 1px solid var(--line-strong);
  border-radius: 6px;
  background: var(--bg);
  color: var(--ink);
  font: inherit;
  font-size: 14px;
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.ra-input::placeholder {
  color: var(--muted-2);
}

.ra-input:focus {
  border-color: var(--r-primary, var(--ink));
  box-shadow: none;
}

.ra-input:disabled {
  background: var(--r-soft, var(--bg-subtle));
  cursor: not-allowed;
}

.ra-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 38px;
  padding: 0 16px;
  border: 1px solid transparent;
  border-radius: 6px;
  font: inherit;
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, opacity 0.15s ease;
}

.ra-btn:focus-visible {
  outline: none;
  box-shadow: none;
}

.ra-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.ra-btn--primary {
  background: var(--r-primary, var(--ink));
  color: var(--bg);
  box-shadow: none;
}

.ra-btn--primary:hover:not(:disabled) {
  background: var(--r-primary-dark, var(--ink));
}

.ra-btn--sm {
  height: 32px;
  padding: 0 12px;
  border-radius: 8px;
  font-size: 12.5px;
  box-shadow: none;
}

.ra-btn--ghost {
  border-color: var(--r-line, var(--line));
  background: var(--r-bg, var(--bg));
  color: var(--r-muted, var(--muted));
}

.ra-btn--ghost:hover:not(:disabled) {
  border-color: var(--line-strong);
  background: var(--bg-subtle);
  color: var(--r-danger, var(--danger));
}

.ra-alert {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-top: 16px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-left: 2px solid var(--danger);
  border-radius: 6px;
  color: var(--danger);
  font-size: 13px;
  line-height: 1.6;
}

.ra-alert__dot {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  margin-top: 1px;
  border-radius: 50%;
  background: var(--danger);
  color: var(--bg);
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
}

.ra-panel {
  position: relative;
  margin-top: 32px;
  border-top: 1px solid var(--line);
}

.ra-progress {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  overflow: hidden;
  background: var(--brand-soft);
}

.ra-progress span {
  display: block;
  width: 40%;
  height: 100%;
  border-radius: 2px;
  background: var(--r-primary, var(--ink));
  animation: ra-progress 1.1s ease-in-out infinite;
}

@keyframes ra-progress {
  0% {
    transform: translateX(-110%);
  }
  100% {
    transform: translateX(360%);
  }
}

.ra-panel__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border-bottom: 1px solid var(--line);
}

.ra-tabs {
  display: inline-flex;
  gap: 24px;
}

.ra-tab {
  margin-bottom: -1px;
  padding: 14px 0 12px;
  border: 0;
  border-bottom: 1px solid transparent;
  border-radius: 0;
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-size: 14px;
  cursor: pointer;
  transition: color 0.15s ease, border-color 0.15s ease;
}

.ra-tab:hover {
  color: var(--r-text, var(--ink));
}

.ra-tab:focus-visible {
  outline: none;
  box-shadow: none;
}

.ra-tab--active {
  border-bottom-color: var(--ink);
  color: var(--ink);
}

.ra-count {
  color: var(--r-muted, var(--muted));
  font-size: 13px;
  font-weight: 500;
}

.ra-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  padding: 16px 0 4px;
}

.ra-chip {
  padding: 2px 0;
  border: 0;
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  transition: color 0.15s ease;
}

.ra-chip:hover {
  color: var(--ink);
}

.ra-chip:focus-visible {
  outline: none;
  box-shadow: none;
}

.ra-chip--active {
  color: var(--ink);
  font-weight: 500;
}

.ra-table-wrap {
  width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  margin-top: 8px;
}

.ra-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.ra-table--users {
  min-width: 720px;
}

.ra-table--topups {
  min-width: 940px;
}

.ra-table th {
  padding: 10px 16px 10px 0;
  border-bottom: 1px solid var(--line);
  color: var(--muted);
  font-size: 12px;
  font-weight: 500;
  text-align: left;
  white-space: nowrap;
}

.ra-table td {
  padding: 12px 16px 12px 0;
  border-bottom: 1px solid var(--line);
  color: var(--ink);
  vertical-align: middle;
  white-space: nowrap;
}

.ra-table tbody tr:last-child td {
  border-bottom: 0;
}

.ra-table tbody tr {
  transition: background-color 0.14s ease;
}

.ra-table tbody tr:hover {
  background: var(--bg);
}

.ra-table__email {
  font-weight: 500;
}

.ra-table__order {
  color: var(--r-muted, var(--muted));
  font-family: var(--font-mono);
  font-size: 12.5px;
}

.ra-money {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}

.ra-money--paid {
  color: var(--r-success, var(--ok));
}

.ra-sub {
  display: block;
  margin-top: 3px;
  color: var(--r-muted, var(--muted));
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.ra-time {
  color: var(--r-muted, var(--muted));
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}

.ra-muted {
  color: var(--muted-2);
}

.ra-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  line-height: 1.5;
}

.ra-status::before {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  content: "";
}

.ra-status--pending {
  color: var(--warn);
}

.ra-status--paid {
  color: var(--ok);
}

.ra-status--cancelled {
  color: var(--muted);
}

.ra-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ra-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin: 0;
  padding: 56px 20px;
  border-top: 1px solid var(--r-line, var(--line));
  color: var(--r-muted, var(--muted));
  font-size: 13.5px;
  text-align: center;
}

.ra-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid var(--line);
  border-top-color: var(--r-primary, var(--ink));
  border-radius: 50%;
  animation: ra-spin 0.8s linear infinite;
}

@keyframes ra-spin {
  to {
    transform: rotate(360deg);
  }
}


@media (max-width: 640px) {
  .ra-wrap {
    padding: 32px 16px 48px;
  }

  .ra-title {
    font-size: 24px;
  }

  .ra-token .ra-btn {
    width: 100%;
  }

  .ra-actions {
    flex-wrap: nowrap;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ra-spinner,
  .ra-progress span {
    animation-duration: 1.6s;
  }
}
</style>
