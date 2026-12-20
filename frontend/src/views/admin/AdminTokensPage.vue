<script setup>
/**
 * AdminTokensPage — 管理后台「令牌管理」页
 *
 * 对照旧版 admin.js 的 renderTokensPage / renderTokenList / renderTokenRow /
 * onTokenListClick / loadAdminTokens / replaceToken / removeToken：列表、新建、
 * 重命名、启停、删除与一次性明文展示。
 */
import { computed, onMounted, ref } from "vue";
import AppIcon from "../../components/AppIcon.vue";
import TokenModal from "../../components/admin/TokenModal.vue";
import {
  adminRequest,
  adminState,
  handleAuthError,
  loadAdminTokens,
  removeAdminToken,
  replaceAdminToken
} from "../../composables/useAdminStore.js";
import { formatDate, formatDateTime } from "../../utils/format.js";

const tokens = computed(() => adminState.tokens || []);
const loading = computed(() => Boolean(adminState.tokensLoading));
const error = computed(() => adminState.tokensError || "");

const togglingIds = ref({});
const deletingIds = ref({});

const modalOpen = ref(false);
const modalMode = ref("create");
const modalToken = ref(null);

onMounted(() => {
  if (!adminState.tokens.length && !adminState.tokensLoading && !adminState.tokensError) {
    loadAdminTokens();
  }
});

function openCreate() {
  modalMode.value = "create";
  modalToken.value = null;
  modalOpen.value = true;
}

function openRename(token) {
  modalMode.value = "rename";
  modalToken.value = token;
  modalOpen.value = true;
}

function closeModal() {
  modalOpen.value = false;
  modalToken.value = null;
}

function reload() {
  loadAdminTokens();
}

function isEnvToken(token) {
  return Boolean(token?.isEnvToken);
}

function isActive(token) {
  return token?.isActive !== false;
}

function tokenId(token) {
  return String(token.id);
}

function createdLabel(token) {
  if (token.createdAt) {
    return formatDate(token.createdAt);
  }
  return isEnvToken(token) ? "随环境变量配置" : "未知日期";
}

function lastUsedLabel(token) {
  if (token?.lastUsedLabel) {
    return token.lastUsedLabel;
  }
  if (token.lastUsedAt) {
    return formatDateTime(token.lastUsedAt);
  }
  return "从未使用";
}

async function toggleToken(token) {
  const id = tokenId(token);
  if (togglingIds.value[id] || deletingIds.value[id] || isEnvToken(token)) {
    return;
  }
  togglingIds.value[id] = true;
  try {
    const payload = await adminRequest(`/admin/tokens/${encodeURIComponent(token.id)}`, {
      method: "PUT",
      body: { isActive: !isActive(token) }
    });
    if (payload?.item) {
      replaceAdminToken(payload.item);
    }
  } catch (err) {
    if (!handleAuthError(err)) {
      window.alert(err.message);
    }
  } finally {
    togglingIds.value[id] = false;
  }
}

async function deleteToken(token) {
  const id = tokenId(token);
  if (togglingIds.value[id] || deletingIds.value[id] || isEnvToken(token)) {
    return;
  }
  if (!window.confirm(`确定删除令牌「${token.name}」？使用该令牌的脚本会立即失效。`)) {
    return;
  }
  deletingIds.value[id] = true;
  try {
    await adminRequest(`/admin/tokens/${encodeURIComponent(token.id)}`, {
      method: "DELETE"
    });
    removeAdminToken(token.id);
  } catch (err) {
    if (!handleAuthError(err)) {
      window.alert(err.message);
    }
  } finally {
    deletingIds.value[id] = false;
  }
}
</script>

<template>
  <section class="ak-card">
    <div class="ak-card-head">
      <div class="head-titles">
        <h2 class="ak-card-title">管理令牌</h2>
        <p class="head-subtitle">
          调用 <code class="inline-code">/api/admin/*</code> 的凭证；明文只在创建时显示一次
        </p>
      </div>
      <div class="ak-card-actions">
        <button class="ak-btn is-primary is-sm" type="button" @click="openCreate">
          <AppIcon icon="plus" />
          <span>新建令牌</span>
        </button>
      </div>
    </div>

    <!-- 加载中 -->
    <p v-if="loading" class="state-line" aria-live="polite">
      <AppIcon icon="loader" spin />
      <span>正在加载令牌...</span>
    </p>

    <!-- 错误态 -->
    <div v-else-if="error" class="state-block">
      <div class="ak-alert is-danger" role="alert">{{ error }}</div>
      <button class="ak-btn is-sm" type="button" @click="reload">
        <AppIcon icon="refresh" />
        <span>重试</span>
      </button>
    </div>

    <!-- 空态 -->
    <p v-else-if="!tokens.length" class="ak-empty empty-block">
      还没有可管理的令牌，点击「新建令牌」生成一个。
    </p>

    <!-- 令牌列表 -->
    <ul v-else class="token-list">
      <li
        v-for="token in tokens"
        :key="token.id"
        class="token-row"
        :class="{ 'is-inactive': !isActive(token) }"
      >
        <span class="token-icon">
          <AppIcon :icon="isEnvToken(token) ? 'shield-check' : 'key'" size="lg" />
        </span>

        <div class="token-main">
          <div class="token-title">
            <strong class="ak-truncate">{{ token.name }}</strong>
            <span v-if="isEnvToken(token)" class="ak-badge is-primary">环境变量</span>
            <span class="ak-badge" :class="{ 'is-success': isActive(token) }">
              {{ isActive(token) ? "已启用" : "已停用" }}
            </span>
          </div>
          <code class="token-prefix">{{ token.tokenPrefix || "" }}…</code>
          <small class="token-meta">
            <span>创建于 {{ createdLabel(token) }}</span>
            <span>最近使用 {{ lastUsedLabel(token) }}</span>
          </small>
        </div>

        <div class="token-actions">
          <span v-if="isEnvToken(token)" class="token-readonly">只读</span>
          <template v-else>
            <button class="ak-btn is-sm" type="button" @click="openRename(token)">
              <AppIcon icon="edit" />
              <span>重命名</span>
            </button>
            <button
              class="ak-btn is-sm"
              type="button"
              :disabled="togglingIds[tokenId(token)] || deletingIds[tokenId(token)]"
              @click="toggleToken(token)"
            >
              <span>{{ isActive(token) ? "停用" : "启用" }}</span>
            </button>
            <button
              class="ak-btn is-danger is-sm"
              type="button"
              :disabled="deletingIds[tokenId(token)] || togglingIds[tokenId(token)]"
              @click="deleteToken(token)"
            >
              <AppIcon icon="trash" />
              <span>删除</span>
            </button>
          </template>
        </div>
      </li>
    </ul>

    <TokenModal
      :open="modalOpen"
      :mode="modalMode"
      :token="modalToken"
      @close="closeModal"
    />
  </section>
</template>

<style scoped>
.head-titles {
  min-width: 0;
}

.head-subtitle {
  margin: 2px 0 0;
  color: var(--ak-muted);
  font-size: var(--ak-fs-small);
}

.inline-code {
  padding: 1px 4px;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-xs);
  background: var(--ak-surface-2);
  font-family: var(--ak-font-mono);
  font-size: var(--ak-fs-xs);
}

.state-line {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 18px;
  color: var(--ak-muted);
  font-size: var(--ak-fs-small);
}

.state-block {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 16px 18px;
}

.state-block .ak-alert {
  flex: 1 1 260px;
}

.empty-block {
  margin: 16px 18px;
}

.token-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.token-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 14px;
  padding: 14px 18px;
  border-bottom: 1px solid var(--ak-border);
}

.token-row:last-child {
  border-bottom: 0;
}

.token-row.is-inactive {
  color: var(--ak-faint);
}

.token-icon {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex: none;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-sm);
  background: var(--ak-surface-2);
  color: var(--ak-muted);
}

.token-main {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1 1 260px;
  min-width: 0;
}

.token-title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.token-title strong {
  color: var(--ak-ink);
  font-size: var(--ak-fs-base);
  font-weight: 600;
}

.token-prefix {
  color: var(--ak-muted);
  font-family: var(--ak-font-mono);
  font-size: var(--ak-fs-xs);
  overflow-wrap: anywhere;
}

.token-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  color: var(--ak-faint);
  font-size: var(--ak-fs-xs);
}

.token-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  margin-left: auto;
}

.token-readonly {
  color: var(--ak-muted);
  font-size: var(--ak-fs-xs);
}
</style>
