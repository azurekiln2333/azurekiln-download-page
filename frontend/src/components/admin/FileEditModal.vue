<script setup>
/**
 * FileEditModal — 分享文件编辑弹窗（文件信息 / 存储链接 / IP 访客）
 *
 * 功能对照旧版 admin.js（renderDialogContent / renderDialogPanels / saveFileForm /
 * saveLinkRow / addLink / reloadEditingFile）：全部字段、API 载荷、确认提示、
 * 防重复提交与 401 处理均已保留。
 */
import { computed, reactive, ref, watch } from "vue";
import AkModal from "../AkModal.vue";
import AppIcon from "../AppIcon.vue";
import {
  adminRequest,
  handleAuthError,
  refreshDashboard
} from "../../composables/useAdminStore.js";
import {
  buildShareUrl,
  formatDate,
  formatDateTime,
  toLocalInputValue
} from "../../utils/format.js";

const props = defineProps({
  open: {
    type: Boolean,
    default: false
  },
  file: {
    type: Object,
    default: null
  },
  visitors: {
    type: Array,
    default: () => []
  }
});

const emit = defineEmits(["close", "updated"]);

const activeTab = ref("info");

/* ---------------------------------------------------------------- *
 * 分区 1：文件信息
 * ---------------------------------------------------------------- */

const infoForm = reactive({
  title: "",
  fileName: "",
  sizeLabel: "",
  expiresAt: "",
  description: "",
  accessCode: "",
  isActive: true,
  clearAccessCode: false
});
const infoError = ref("");
const infoPending = ref(false);
const infoNotice = ref("");
let noticeTimer = null;

function clearNotice() {
  if (noticeTimer) {
    window.clearTimeout(noticeTimer);
    noticeTimer = null;
  }
  infoNotice.value = "";
}

function showNotice(text) {
  clearNotice();
  infoNotice.value = text;
  noticeTimer = window.setTimeout(() => {
    infoNotice.value = "";
    noticeTimer = null;
  }, 2400);
}

function hydrateInfo(file) {
  if (!file) {
    return;
  }
  infoForm.title = file.title || "";
  infoForm.fileName = file.name || "";
  infoForm.sizeLabel = file.sizeLabel || "";
  infoForm.expiresAt = toLocalInputValue(file.expiresAt);
  infoForm.description = file.description || "";
  infoForm.accessCode = "";
  infoForm.isActive = file.isActive !== false;
  infoForm.clearAccessCode = false;
  infoError.value = "";
}

/* ---------------------------------------------------------------- *
 * 分区 2：存储链接
 * ---------------------------------------------------------------- */

const linkDrafts = ref({});
const linkErrors = ref({});
const linkPending = ref({});
const linkDeleting = ref({});

const addForm = reactive({
  url: "",
  storageName: "",
  extractCode: "",
  note: ""
});
const addError = ref("");
const addPending = ref(false);

const links = computed(() => props.file?.links || []);

function linkKey(id) {
  return String(id);
}

function buildLinkDraft(link) {
  return {
    url: link.url || "",
    storageName: link.name || "",
    extractCode: link.extractCode || "",
    note: link.note || "",
    sortOrder: link.sortOrder ?? "",
    isActive: link.isActive !== false
  };
}

/** 为每条链接准备可编辑草稿；已存在的草稿保持不动。 */
function syncLinkDrafts() {
  const drafts = {};
  links.value.forEach((link) => {
    const key = linkKey(link.id);
    drafts[key] = linkDrafts.value[key] || buildLinkDraft(link);
  });
  linkDrafts.value = drafts;
  const errors = {};
  const pending = {};
  const deleting = {};
  links.value.forEach((link) => {
    const key = linkKey(link.id);
    if (linkErrors.value[key]) {
      errors[key] = linkErrors.value[key];
    }
    if (linkPending.value[key]) {
      pending[key] = true;
    }
    if (linkDeleting.value[key]) {
      deleting[key] = true;
    }
  });
  linkErrors.value = errors;
  linkPending.value = pending;
  linkDeleting.value = deleting;
}

const linkRows = computed(() =>
  links.value.map((link) => ({
    link,
    key: linkKey(link.id),
    draft: linkDrafts.value[linkKey(link.id)] || buildLinkDraft(link)
  }))
);

function resetAddForm() {
  addForm.url = "";
  addForm.storageName = "";
  addForm.extractCode = "";
  addForm.note = "";
  addError.value = "";
}

/* ---------------------------------------------------------------- *
 * 生命周期
 * ---------------------------------------------------------------- */

watch(
  () => props.open,
  (open) => {
    if (!open) {
      clearNotice();
      infoPending.value = false;
      addPending.value = false;
      linkPending.value = {};
      linkDeleting.value = {};
      return;
    }
    activeTab.value = "info";
    hydrateInfo(props.file);
    linkDrafts.value = {};
    linkErrors.value = {};
    linkPending.value = {};
    linkDeleting.value = {};
    syncLinkDrafts();
    resetAddForm();
  },
  { immediate: true }
);

// 父组件（重新）载入编辑中的文件后同步草稿，保持当前 Tab 与提示不变。
watch(
  () => props.file,
  (file) => {
    if (!props.open || !file) {
      return;
    }
    syncLinkDrafts();
  }
);

watch(links, () => {
  if (props.open) {
    syncLinkDrafts();
  }
});

const shareUrl = computed(() =>
  props.file?.id ? buildShareUrl(props.file.id) : ""
);

const accessCodePlaceholder = computed(() =>
  props.file?.protected ? "已设置，留空保持不变" : "未设置"
);

const tabs = computed(() => [
  { id: "info", label: "文件信息", count: null },
  { id: "links", label: "存储链接", count: links.value.length },
  { id: "visitors", label: "IP 访客", count: props.visitors.length }
]);

/* ---------------------------------------------------------------- *
 * 操作
 * ---------------------------------------------------------------- */

function selectTab(id) {
  activeTab.value = id;
}

async function submitInfo() {
  if (infoPending.value || !props.file?.id) {
    return;
  }
  infoError.value = "";
  infoPending.value = true;
  const body = {
    title: infoForm.title,
    fileName: infoForm.fileName,
    description: infoForm.description,
    sizeLabel: infoForm.sizeLabel,
    expiresAt: infoForm.expiresAt || "",
    isActive: Boolean(infoForm.isActive),
    clearAccessCode: Boolean(infoForm.clearAccessCode)
  };
  const accessCode = String(infoForm.accessCode || "").trim();
  if (accessCode) {
    body.accessCode = accessCode;
  }
  try {
    const payload = await adminRequest(
      `/admin/files/${encodeURIComponent(props.file.id)}`,
      { method: "PUT", body }
    );
    const savedFile = payload?.file || null;
    if (savedFile) {
      emit("updated", { file: savedFile, visitors: props.visitors });
    }
    // 表单保持当前值（弹窗不关闭、Tab 不变），仅重置提取码输入。
    infoForm.accessCode = "";
    infoForm.clearAccessCode = false;
    infoForm.expiresAt = toLocalInputValue(savedFile?.expiresAt ?? infoForm.expiresAt);
    infoNotice.value = "";
    await refreshDashboard({ silent: true });
    showNotice("文件信息已保存。");
  } catch (error) {
    if (handleAuthError(error)) {
      return;
    }
    infoError.value = error.message;
  } finally {
    infoPending.value = false;
  }
}

async function saveLink(row) {
  if (linkPending.value[row.key] || linkDeleting.value[row.key] || !props.file?.id) {
    return;
  }
  linkErrors.value[row.key] = "";
  linkPending.value[row.key] = true;
  const draft = row.draft;
  const body = {
    storageName: draft.storageName,
    url: draft.url,
    extractCode: draft.extractCode || "",
    note: draft.note || "",
    sortOrder: draft.sortOrder,
    isActive: Boolean(draft.isActive)
  };
  try {
    await adminRequest(`/admin/links/${encodeURIComponent(row.link.id)}`, {
      method: "PUT",
      body
    });
    await reloadEditingFile();
    await refreshDashboard({ silent: true });
  } catch (error) {
    if (handleAuthError(error)) {
      return;
    }
    linkErrors.value[row.key] = error.message;
  } finally {
    linkPending.value[row.key] = false;
  }
}

async function deleteLink(row) {
  if (linkDeleting.value[row.key] || linkPending.value[row.key] || !props.file?.id) {
    return;
  }
  if (!window.confirm(`确定删除链接「${row.link.name}」？该链接的点击记录会保留在文件统计里。`)) {
    return;
  }
  linkDeleting.value[row.key] = true;
  try {
    await adminRequest(`/admin/links/${encodeURIComponent(row.link.id)}`, {
      method: "DELETE"
    });
    await reloadEditingFile();
    await refreshDashboard({ silent: true });
  } catch (error) {
    if (handleAuthError(error)) {
      return;
    }
    window.alert(error.message);
  } finally {
    linkDeleting.value[row.key] = false;
  }
}

async function addLink() {
  if (addPending.value || !props.file?.id) {
    return;
  }
  addError.value = "";
  const url = String(addForm.url || "").trim();
  if (!url) {
    addError.value = "链接 URL 不能为空。";
    return;
  }
  addPending.value = true;
  const body = {
    storageName: addForm.storageName || "",
    url,
    extractCode: addForm.extractCode || "",
    note: addForm.note || ""
  };
  try {
    await adminRequest(
      `/admin/files/${encodeURIComponent(props.file.id)}/links`,
      { method: "POST", body }
    );
    resetAddForm();
    linkErrors.value = {};
    await reloadEditingFile();
    await refreshDashboard({ silent: true });
  } catch (error) {
    if (handleAuthError(error)) {
      return;
    }
    addError.value = error.message;
  } finally {
    addPending.value = false;
  }
}

/** 重新载入当前编辑中的文件与访客列表（保存链接后停留在 links Tab）。 */
async function reloadEditingFile() {
  if (!props.file?.id) {
    return;
  }
  const [filePayload, visitorsPayload] = await Promise.all([
    adminRequest(`/admin/files/${encodeURIComponent(props.file.id)}`),
    adminRequest(`/admin/files/${encodeURIComponent(props.file.id)}/visitors`)
  ]);
  if (filePayload?.file) {
    emit("updated", {
      file: filePayload.file,
      visitors: visitorsPayload?.visitors || []
    });
    syncLinkDrafts();
    linkErrors.value = {};
  }
}

function lastClickedTitle(link) {
  const value = formatDateTime(link.lastClickedAt);
  return `最近点击：${value && value !== "—" ? value : "暂无"}`;
}
</script>

<template>
  <AkModal :open="open" size="lg" @close="emit('close')">
    <template #header>
      <div v-if="file" class="modal-identity">
        <span class="modal-identity-icon">
          <AppIcon :icon="file.icon" size="lg" />
        </span>
        <div class="modal-identity-text">
          <h2 class="ak-modal-title">{{ file.title }}</h2>
          <p class="ak-modal-subtitle">
            {{ file.id }} · 更新于 {{ formatDate(file.updatedAt) }}
          </p>
        </div>
      </div>
      <h2 v-else class="ak-modal-title">编辑文件</h2>
    </template>

    <div v-if="file" class="ak-stack">
      <div class="ak-tabs" role="tablist" aria-label="编辑弹窗分区">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          class="ak-tab"
          :class="{ 'is-active': activeTab === tab.id }"
          type="button"
          role="tab"
          :aria-selected="activeTab === tab.id"
          @click="selectTab(tab.id)"
        >
          <span>{{ tab.label }}</span>
          <span v-if="tab.count !== null" class="ak-tab-count">{{ tab.count }}</span>
        </button>
      </div>

      <Transition name="ak-tab-fade" mode="out-in">
        <!-- 分区 1：文件信息 -->
        <form
          v-if="activeTab === 'info'"
          key="info"
          class="ak-stack"
          @submit.prevent="submitInfo"
        >
          <p v-if="infoNotice" class="ak-alert is-success" role="status">{{ infoNotice }}</p>

          <div class="ak-grid-2">
            <label class="ak-field">
              <span class="ak-label">标题</span>
              <input v-model="infoForm.title" class="ak-input" type="text" required />
            </label>
            <label class="ak-field">
              <span class="ak-label">文件名</span>
              <input v-model="infoForm.fileName" class="ak-input" type="text" />
            </label>
          </div>

          <div class="ak-grid-2">
            <label class="ak-field">
              <span class="ak-label">大小标签</span>
              <input
                v-model="infoForm.sizeLabel"
                class="ak-input"
                type="text"
                placeholder="例如 1.2 GB"
              />
            </label>
            <label class="ak-field">
              <span class="ak-label">过期时间</span>
              <input v-model="infoForm.expiresAt" class="ak-input" type="datetime-local" />
            </label>
          </div>

          <label class="ak-field">
            <span class="ak-label">说明</span>
            <input
              v-model="infoForm.description"
              class="ak-input"
              type="text"
              placeholder="显示在下载页的文件说明"
            />
          </label>

          <div class="ak-grid-2">
            <label class="ak-field">
              <span class="ak-label">提取码</span>
              <input
                v-model="infoForm.accessCode"
                class="ak-input"
                type="text"
                :placeholder="accessCodePlaceholder"
                autocomplete="new-password"
              />
            </label>
            <label class="switch-field">
              <span class="ak-label">启用分享</span>
              <input v-model="infoForm.isActive" class="ak-switch" type="checkbox" />
            </label>
          </div>

          <label class="check-row">
            <input v-model="infoForm.clearAccessCode" class="ak-checkbox" type="checkbox" />
            <span>清除提取码（访问页面将不再需要提取码）</span>
          </label>

          <div class="share-urls">
            <code class="share-url">{{ shareUrl }}</code>
            <code v-if="file.shortUrl" class="share-url">{{ file.shortUrl }}</code>
            <code v-else class="share-url is-muted">短链未生成</code>
          </div>

          <p v-if="infoError" class="ak-field-error" role="alert">{{ infoError }}</p>

          <div class="form-actions">
            <button class="ak-btn is-primary" type="submit" :disabled="infoPending">
              <AppIcon icon="save" />
              <span>{{ infoPending ? "保存中..." : "保存文件信息" }}</span>
            </button>
          </div>
        </form>

        <!-- 分区 2：存储链接 -->
        <div v-else-if="activeTab === 'links'" key="links" class="ak-stack">
          <p v-if="!linkRows.length" class="ak-empty">还没有存储链接。</p>

          <template v-else>
            <form
              v-for="row in linkRows"
              :key="row.key"
              class="ak-card"
              @submit.prevent="saveLink(row)"
            >
              <div class="link-head">
                <div class="link-title">
                  <AppIcon :icon="row.link.icon || 'link'" />
                  <strong class="ak-truncate">{{ row.link.name }}</strong>
                </div>
                <span class="ak-badge" :title="lastClickedTitle(row.link)">
                  <AppIcon icon="activity" />
                  <span>{{ row.link.clickCount || 0 }} 次点击</span>
                </span>
              </div>

              <div class="ak-card-body ak-stack">
                <label class="ak-field">
                  <span class="ak-label">链接 URL</span>
                  <input v-model="row.draft.url" class="ak-input" type="text" required />
                </label>

                <div class="ak-grid-2">
                  <label class="ak-field">
                    <span class="ak-label">网盘名称</span>
                    <input
                      v-model="row.draft.storageName"
                      class="ak-input"
                      type="text"
                      required
                    />
                  </label>
                  <label class="ak-field">
                    <span class="ak-label">提取码</span>
                    <input v-model="row.draft.extractCode" class="ak-input" type="text" />
                  </label>
                </div>

                <div class="ak-grid-2">
                  <label class="ak-field">
                    <span class="ak-label">说明（按钮文字）</span>
                    <input v-model="row.draft.note" class="ak-input" type="text" />
                  </label>
                  <label class="ak-field">
                    <span class="ak-label">排序</span>
                    <input v-model="row.draft.sortOrder" class="ak-input" type="number" />
                  </label>
                </div>

                <div class="link-foot">
                  <label class="switch-field is-inline">
                    <span class="ak-label">启用</span>
                    <input v-model="row.draft.isActive" class="ak-switch" type="checkbox" />
                  </label>
                  <code class="link-key">{{ row.link.storageKey }}</code>
                  <div class="link-actions">
                    <button
                      class="ak-btn is-danger is-sm"
                      type="button"
                      :disabled="linkDeleting[row.key] || linkPending[row.key]"
                      @click="deleteLink(row)"
                    >
                      <AppIcon icon="trash" />
                      <span>删除</span>
                    </button>
                    <button
                      class="ak-btn is-primary is-sm"
                      type="submit"
                      :disabled="linkPending[row.key] || linkDeleting[row.key]"
                    >
                      <AppIcon icon="save" />
                      <span>{{ linkPending[row.key] ? "保存中..." : "保存" }}</span>
                    </button>
                  </div>
                </div>

                <p v-if="linkErrors[row.key]" class="ak-field-error" role="alert">
                  {{ linkErrors[row.key] }}
                </p>
              </div>
            </form>
          </template>

          <form class="ak-card" @submit.prevent="addLink">
            <div class="ak-card-head">
              <span class="ak-card-title">新增链接</span>
            </div>
            <div class="ak-card-body ak-stack">
              <label class="ak-field">
                <span class="ak-label">链接 URL</span>
                <input
                  v-model="addForm.url"
                  class="ak-input"
                  type="text"
                  required
                  placeholder="https://..."
                />
              </label>
              <div class="ak-grid-2">
                <label class="ak-field">
                  <span class="ak-label">网盘名称</span>
                  <input
                    v-model="addForm.storageName"
                    class="ak-input"
                    type="text"
                    placeholder="例如 123云盘，留空自动识别"
                  />
                </label>
                <label class="ak-field">
                  <span class="ak-label">提取码</span>
                  <input
                    v-model="addForm.extractCode"
                    class="ak-input"
                    type="text"
                    placeholder="可留空"
                  />
                </label>
              </div>
              <label class="ak-field">
                <span class="ak-label">说明（按钮文字）</span>
                <input
                  v-model="addForm.note"
                  class="ak-input"
                  type="text"
                  placeholder="留空显示为 打开"
                />
              </label>
              <p v-if="addError" class="ak-field-error" role="alert">{{ addError }}</p>
              <div class="form-actions">
                <button class="ak-btn" type="submit" :disabled="addPending">
                  <AppIcon icon="link" />
                  <span>{{ addPending ? "添加中..." : "添加链接" }}</span>
                </button>
              </div>
            </div>
          </form>
        </div>

        <!-- 分区 3：IP 访客 -->
        <div v-else key="visitors" class="ak-stack">
          <p v-if="!visitors.length" class="ak-empty">暂无访客记录。</p>
          <div v-else class="ak-table-scroll">
            <table class="ak-table">
              <thead>
                <tr>
                  <th scope="col">IP 地址</th>
                  <th scope="col" class="is-right is-numeric">访问</th>
                  <th scope="col" class="is-right is-numeric">点击</th>
                  <th scope="col" class="is-right">最近访问</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="visitor in visitors" :key="visitor.ip">
                  <td class="ak-mono">{{ visitor.ip }}</td>
                  <td class="is-right is-numeric">
                    {{ Number(visitor.viewCount || 0).toLocaleString("zh-CN") }}
                  </td>
                  <td class="is-right is-numeric">
                    {{ Number(visitor.clickCount || 0).toLocaleString("zh-CN") }}
                  </td>
                  <td
                    class="is-right visitor-seen"
                    :title="`首次访问：${formatDateTime(visitor.firstSeenAt)}`"
                  >
                    {{ formatDateTime(visitor.lastSeenAt) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </Transition>
    </div>
  </AkModal>
</template>

<style scoped>
.modal-identity {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.modal-identity-icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  flex: none;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-sm);
  background: var(--ak-primary-soft);
  color: var(--ak-primary-text);
}

.modal-identity-text {
  min-width: 0;
}

.modal-identity-text .ak-modal-title,
.modal-identity-text .ak-modal-subtitle {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.switch-field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  align-self: end;
  min-height: var(--ak-control-h);
  padding-bottom: 2px;
}

.switch-field.is-inline {
  align-self: center;
  gap: 8px;
  min-height: 0;
  padding-bottom: 0;
}

.check-row {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--ak-ink-2);
  font-size: var(--ak-fs-base);
  cursor: pointer;
}

.share-urls {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-sm);
  background: var(--ak-surface-2);
}

.share-url {
  font-family: var(--ak-font-mono);
  font-size: var(--ak-fs-small);
  color: var(--ak-ink);
  overflow-wrap: anywhere;
}

.share-url.is-muted {
  color: var(--ak-muted);
}

.form-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}

.link-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  padding: 12px 16px;
  border-bottom: 1px solid var(--ak-border);
}

.link-title {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  color: var(--ak-ink);
}

.link-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  padding-top: 10px;
  border-top: 1px solid var(--ak-border);
}

.link-key {
  padding: 2px 6px;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-xs);
  background: var(--ak-surface-2);
  color: var(--ak-muted);
  font-family: var(--ak-font-mono);
  font-size: var(--ak-fs-xs);
}

.link-actions {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 6px;
  margin-left: auto;
}

.visitor-seen {
  color: var(--ak-muted);
}
</style>
