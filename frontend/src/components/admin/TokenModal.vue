<script setup>
/**
 * TokenModal — 新建 / 重命名管理令牌弹窗，创建成功后切换为一次性明文展示视图
 *
 * 对照旧版 admin.js 的 openTokenDialog / renderTokenDialogContent /
 * renderCreatedTokenPanel / onTokenDialogSubmit / onTokenDialogClick。
 * 安全要求：弹窗关闭时立即清空组件内保存的明文。
 */
import { computed, nextTick, ref, watch } from "vue";
import AkModal from "../AkModal.vue";
import AppIcon from "../AppIcon.vue";
import {
  adminRequest,
  handleAuthError,
  prependCreatedToken,
  replaceAdminToken
} from "../../composables/useAdminStore.js";
import { copyToClipboard } from "../../utils/format.js";

const props = defineProps({
  /** "create" | "rename" */
  mode: {
    type: String,
    default: "create"
  },
  open: {
    type: Boolean,
    default: false
  },
  /** 重命名时的目标令牌 */
  token: {
    type: Object,
    default: null
  }
});

const emit = defineEmits(["close"]);

const isRenameMode = computed(() => props.mode === "rename");

const view = ref("form");
const name = ref("");
const error = ref("");
const pending = ref(false);
const createdToken = ref("");
const copied = ref(false);
const nameInput = ref(null);
const copyButton = ref(null);

const modalTitle = computed(() => {
  if (view.value === "created") {
    return "令牌已创建";
  }
  return isRenameMode.value ? "重命名令牌" : "新建管理令牌";
});

const modalSubtitle = computed(() => {
  if (view.value === "created") {
    return "明文只显示这一次，关闭后无法再次查看。";
  }
  return isRenameMode.value
    ? `当前前缀 ${props.token?.tokenPrefix || ""}…`
    : "给令牌起一个便于识别的名字，例如 ci-bot 或 监控脚本。";
});

const submitLabel = computed(() => (isRenameMode.value ? "保存名称" : "创建令牌"));

function focusNameInput() {
  nextTick(() => {
    const input = nameInput.value;
    if (input) {
      input.focus();
      input.select();
    }
  });
}

function resetState() {
  view.value = "form";
  error.value = "";
  pending.value = false;
  createdToken.value = "";
  copied.value = false;
  name.value = isRenameMode.value ? props.token?.name || "" : "";
}

watch(
  () => props.open,
  (open) => {
    if (!open) {
      // 关闭时立即清空一次性明文，绝不残留在内存中
      createdToken.value = "";
      copied.value = false;
      view.value = "form";
      error.value = "";
      pending.value = false;
      return;
    }
    resetState();
    focusNameInput();
  },
  { immediate: true }
);

async function submit() {
  if (pending.value) {
    return;
  }
  error.value = "";
  const trimmed = String(name.value || "").trim();
  if (!trimmed) {
    error.value = "令牌名称不能为空。";
    return;
  }
  pending.value = true;
  try {
    if (isRenameMode.value) {
      if (!props.token?.id) {
        error.value = "令牌不存在，请刷新后重试。";
        return;
      }
      const payload = await adminRequest(
        `/admin/tokens/${encodeURIComponent(props.token.id)}`,
        { method: "PUT", body: { name: trimmed } }
      );
      if (payload?.item) {
        replaceAdminToken(payload.item);
      }
      emit("close");
      return;
    }

    const payload = await adminRequest("/admin/tokens", {
      method: "POST",
      body: { name: trimmed }
    });
    if (payload?.item) {
      prependCreatedToken(payload.item);
    }
    createdToken.value = payload?.token || "";
    copied.value = false;
    view.value = "created";
    nextTick(() => copyButton.value?.focus?.());
  } catch (err) {
    if (handleAuthError(err)) {
      return;
    }
    error.value = err.message || "操作失败，请稍后重试。";
  } finally {
    pending.value = false;
  }
}

async function copySecret() {
  const value = createdToken.value;
  if (!value) {
    window.alert("令牌已不可见，请关闭弹窗后重新创建。");
    return;
  }
  try {
    await copyToClipboard(value);
    copied.value = true;
  } catch {
    window.alert("复制失败，请手动选择令牌文本复制。");
  }
}

function close() {
  // 先清空明文再通知父组件关闭，确保 DOM 与内存都不残留
  createdToken.value = "";
  copied.value = false;
  view.value = "form";
  emit("close");
}
</script>

<template>
  <AkModal :open="open" size="sm" :title="modalTitle" :subtitle="modalSubtitle" @close="close">
    <!-- 创建 / 重命名表单 -->
    <form v-if="view === 'form'" class="ak-stack" @submit.prevent="submit">
      <label class="ak-field">
        <span class="ak-label">令牌名称</span>
        <input
          ref="nameInput"
          v-model="name"
          class="ak-input"
          type="text"
          required
          maxlength="128"
          autocomplete="off"
          placeholder="例如 ci-bot"
        />
      </label>
      <p v-if="error" class="ak-field-error" role="alert">{{ error }}</p>
    </form>

    <!-- 一次性明文展示 -->
    <div v-else class="ak-stack">
      <div class="ak-reveal-once">
        <code class="ak-reveal-secret">{{ createdToken }}</code>
        <button
          ref="copyButton"
          class="ak-btn is-sm"
          type="button"
          @click="copySecret"
        >
          <AppIcon icon="copy" />
          <span>{{ copied ? "已复制" : "复制" }}</span>
        </button>
      </div>
      <p class="secret-note">请把令牌发给需要使用它的脚本，并妥善保管。</p>
    </div>

    <template #footer>
      <!-- 表单态底部按钮 -->
      <template v-if="view === 'form'">
        <button class="ak-btn" type="button" :disabled="pending" @click="close">取消</button>
        <button class="ak-btn is-primary" type="button" :disabled="pending" @click="submit">
          <AppIcon :icon="isRenameMode ? 'save' : 'key'" />
          <span>{{ submitLabel }}</span>
        </button>
      </template>
      <!-- 明文态底部按钮 -->
      <template v-else>
        <button class="ak-btn is-primary" type="button" @click="close">我已保存</button>
      </template>
    </template>
  </AkModal>
</template>

<style scoped>
.secret-note {
  margin: 0;
  color: var(--ak-muted);
  font-size: var(--ak-fs-small);
  line-height: 1.55;
}
</style>
