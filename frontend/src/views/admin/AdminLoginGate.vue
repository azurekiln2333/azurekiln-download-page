<template>
  <div v-if="mode === 'loading'" class="ak-boot-screen" role="status" aria-live="polite">
    <AppIcon icon="loader" spin size="lg" />
    <span>正在加载管理数据...</span>
  </div>

  <div v-else-if="mode === 'fatal'" class="ak-gate">
    <section class="ak-gate-card gate-card">
      <header class="ak-gate-head">
        <span class="ak-gate-mark is-danger" aria-hidden="true">
          <AppIcon icon="alert" size="lg" />
        </span>
        <div class="ak-gate-copy">
          <h1 class="ak-gate-title">管理后台</h1>
          <p class="ak-gate-sub">{{ fatalMessage }}</p>
        </div>
      </header>
      <button class="ak-btn is-primary is-block" type="button" :disabled="busy" @click="onRetry">
        <AppIcon icon="refresh" />
        <span>{{ busy ? "重试中..." : "重试" }}</span>
      </button>
    </section>
  </div>

  <div v-else class="ak-gate">
    <section class="ak-gate-card gate-card">
      <header class="ak-gate-head">
        <span class="ak-gate-mark" aria-hidden="true">
          <AppIcon icon="shield-check" size="lg" />
        </span>
        <div class="ak-gate-copy">
          <h1 class="ak-gate-title">管理后台</h1>
          <p class="ak-gate-sub">输入后台管理密钥，查看访问统计并管理分享文件。</p>
        </div>
      </header>

      <form class="ak-stack" @submit.prevent="onSubmit">
        <label class="ak-sr-only" for="admin-token-input">后台管理密钥</label>
        <div class="ak-input-wrap has-leading">
          <span class="ak-input-leading" aria-hidden="true">
            <AppIcon icon="key" />
          </span>
          <input
            id="admin-token-input"
            ref="inputRef"
            v-model="tokenInput"
            class="ak-input"
            name="adminToken"
            type="password"
            autocomplete="current-password"
            placeholder="输入后台管理密钥"
            autofocus
            required
          />
        </div>

        <div v-if="errorMessage" class="ak-alert is-danger" role="alert">
          <span>{{ errorMessage }}</span>
        </div>

        <button class="ak-btn is-primary is-lg is-block" type="submit" :disabled="adminState.loginPending">
          <AppIcon v-if="adminState.loginPending" icon="loader" spin />
          <AppIcon v-else icon="shield-check" />
          <span>{{ adminState.loginPending ? "验证中..." : "登录后台" }}</span>
        </button>
      </form>
    </section>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from "vue";
import AppIcon from "../../components/AppIcon.vue";
import { adminState, loginAdmin, refreshDashboard } from "../../composables/useAdminStore.js";

const props = defineProps({
  mode: { type: String, default: "login" },
  error: { type: String, default: "" }
});

const tokenInput = ref("");
const inputRef = ref(null);

const busy = computed(() => props.mode === "fatal" ? adminState.loading : adminState.loginPending);
const errorMessage = computed(() => {
  if (props.mode === "fatal") {
    return props.error || adminState.fatalError || "加载管理数据失败";
  }
  return props.error || adminState.loginError || "";
});
const fatalMessage = computed(() => props.error || adminState.fatalError || "加载管理数据失败");

function focusInput() {
  if (props.mode !== "login") {
    return;
  }
  nextTick(() => {
    inputRef.value?.focus();
    inputRef.value?.select?.();
  });
}

function onSubmit() {
  const value = String(tokenInput.value || "").trim();
  if (!value || adminState.loginPending) {
    return;
  }
  loginAdmin(value);
}

function onRetry() {
  if (adminState.loading) {
    return;
  }
  adminState.fatalError = "";
  refreshDashboard({ silent: false });
}

watch(() => props.mode, focusInput);
onMounted(focusInput);
</script>

<style scoped>
.gate-card {
  gap: 20px;
}

.ak-gate-head {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.ak-gate-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: var(--ak-radius-md);
  background: var(--ak-primary-soft);
  color: var(--ak-primary-text);
}

.ak-gate-mark.is-danger {
  background: var(--ak-danger-soft);
  color: var(--ak-danger);
}

.ak-gate-copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.ak-gate-title {
  color: var(--ak-ink);
  font-size: 18px;
  font-weight: 650;
  letter-spacing: -0.01em;
  line-height: 1.35;
}

.ak-gate-sub {
  color: var(--ak-muted);
  font-size: 13px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
</style>
