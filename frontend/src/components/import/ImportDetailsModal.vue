<script setup>
/**
 * 写入文件信息弹窗：确认 fileId 与文件元信息后提交 `POST /admin/import`。
 * 表单字段与旧的 `<dialog class="import-dialog">` 完全对齐。
 */
import { nextTick, reactive, ref, watch } from "vue";
import AkModal from "../AkModal.vue";
import AppIcon from "../AppIcon.vue";
import { generateClientFileId } from "../../utils/importParser.js";

const props = defineProps({
  open: { type: Boolean, default: false },
  linkCount: { type: Number, default: 0 },
  pending: { type: Boolean, default: false },
  error: { type: String, default: "" }
});

const emit = defineEmits(["close", "submit"]);

const titleInput = ref(null);
const fileIdInput = ref(null);

const form = reactive({
  fileId: generateClientFileId(),
  accessCode: "",
  title: "",
  fileName: "",
  sizeLabel: "",
  expiresAt: "",
  description: ""
});

/** 重新生成 fileId（保留其余字段） */
function nextFileId() {
  form.fileId = generateClientFileId();
  return form.fileId;
}

/** 生成新 fileId 并聚焦到 fileId 输入框（弹窗内“重新生成”按钮） */
function regenerateFileId() {
  nextFileId();
  nextTick(() => {
    fileIdInput.value?.focus();
  });
}

/** 提交成功后重置整个表单 */
function resetForm() {
  form.fileId = generateClientFileId();
  form.accessCode = "";
  form.title = "";
  form.fileName = "";
  form.sizeLabel = "";
  form.expiresAt = "";
  form.description = "";
}

function requestClose() {
  emit("close");
}

function onSubmit() {
  if (props.pending || props.linkCount <= 0) {
    return;
  }
  emit("submit", { ...form });
}

watch(
  () => props.open,
  (open) => {
    if (!open) {
      return;
    }
    if (!form.fileId) {
      form.fileId = generateClientFileId();
    }
    nextTick(() => {
      titleInput.value?.focus();
    });
  }
);

defineExpose({ resetForm, nextFileId, regenerateFileId });
</script>

<template>
  <AkModal
    :open="open"
    title="写入文件信息"
    subtitle="确认文件信息和 fileId 后，一并写入数据库。"
    size="lg"
    :close-on-backdrop="true"
    @close="requestClose"
  >
    <form id="import-details-form" class="import-details" @submit.prevent="onSubmit">
      <div class="ak-grid-2">
        <div class="ak-field">
          <label class="ak-label" for="import-file-id">fileId</label>
          <div class="import-details__inline">
            <input
              id="import-file-id"
              ref="fileIdInput"
              v-model.trim="form.fileId"
              class="ak-input is-mono"
              type="text"
              name="fileId"
              minlength="6"
              maxlength="64"
              pattern="[A-Za-z0-9]{6,64}"
              autocomplete="off"
              required
            />
            <button
              class="ak-icon-btn"
              type="button"
              aria-label="重新生成 fileId"
              title="重新生成 fileId"
              @click="regenerateFileId"
            >
              <AppIcon icon="refresh" size="sm" />
            </button>
          </div>
        </div>

        <div class="ak-field">
          <label class="ak-label" for="import-access-code">页面提取码</label>
          <input
            id="import-access-code"
            v-model.trim="form.accessCode"
            class="ak-input"
            type="text"
            name="accessCode"
            autocomplete="off"
            placeholder="访问此分享页需要的提取码，可留空"
          />
        </div>
      </div>

      <div class="ak-grid-2">
        <div class="ak-field">
          <label class="ak-label" for="import-title">文件标题</label>
          <input
            id="import-title"
            ref="titleInput"
            v-model="form.title"
            class="ak-input"
            type="text"
            name="title"
            placeholder="例如 MIUI Batch Unlock"
            required
          />
        </div>

        <div class="ak-field">
          <label class="ak-label" for="import-file-name">文件名</label>
          <input
            id="import-file-name"
            v-model="form.fileName"
            class="ak-input"
            type="text"
            name="fileName"
            placeholder="留空则使用标题"
          />
        </div>
      </div>

      <div class="ak-grid-2">
        <div class="ak-field">
          <label class="ak-label" for="import-size-label">大小标签</label>
          <input
            id="import-size-label"
            v-model="form.sizeLabel"
            class="ak-input"
            type="text"
            name="sizeLabel"
            placeholder="例如 1.2 GB"
          />
        </div>

        <div class="ak-field">
          <label class="ak-label" for="import-expires-at">过期时间</label>
          <input
            id="import-expires-at"
            v-model="form.expiresAt"
            class="ak-input"
            type="datetime-local"
            name="expiresAt"
          />
        </div>
      </div>

      <div class="ak-field">
        <label class="ak-label" for="import-description">说明</label>
        <input
          id="import-description"
          v-model="form.description"
          class="ak-input"
          type="text"
          name="description"
          placeholder="显示在下载页的文件说明"
        />
      </div>

      <p class="import-details__count">{{ linkCount }} 条链接将写入数据库</p>

      <p v-if="error" class="ak-alert is-danger import-details__error" role="alert">
        <AppIcon icon="alert" size="sm" />
        <span>{{ error }}</span>
      </p>
    </form>

    <template #footer>
      <button class="ak-btn is-secondary" type="button" @click="requestClose">取消</button>
      <button class="ak-btn is-primary" type="submit" form="import-details-form" :disabled="pending">
        <AppIcon :icon="pending ? 'loader' : 'upload'" size="sm" :spin="pending" />
        <span>{{ pending ? "正在写入..." : "写入数据库" }}</span>
      </button>
    </template>
  </AkModal>
</template>

<style scoped>
.import-details {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.import-details__inline {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.import-details__inline .ak-input {
  flex: 1 1 auto;
  min-width: 0;
}

.import-details__inline .ak-icon-btn {
  flex: 0 0 auto;
  border: 1px solid var(--ak-border-strong);
  background: var(--ak-surface-2);
}

.import-details__inline .ak-icon-btn:hover:not(:disabled) {
  border-color: var(--ak-border-hover);
  background: var(--ak-surface-3);
}

.import-details__count {
  padding: 9px 12px;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-sm);
  background: var(--ak-surface-2);
  color: var(--ak-muted);
  font-size: var(--ak-fs-small);
  font-variant-numeric: tabular-nums;
}

.import-details__error {
  margin: 0;
}

@media (max-width: 767.98px) {
  .import-details {
    gap: 12px;
  }
}
</style>
