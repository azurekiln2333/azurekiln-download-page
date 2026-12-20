<script setup>
/**
 * AdminFilesPage — 管理后台「文件管理」页
 *
 * 对照旧版 admin.js 的 renderFilesPage / renderFileTable / onFileListClick /
 * openFileEditor：文件表格、行内启停与删除、编辑弹窗（文件信息 / 存储链接 / IP 访客）。
 */
import { computed, ref } from "vue";
import AppIcon from "../../components/AppIcon.vue";
import FileEditModal from "../../components/admin/FileEditModal.vue";
import {
  adminRequest,
  adminState,
  handleAuthError,
  refreshDashboard
} from "../../composables/useAdminStore.js";
import { formatDate } from "../../utils/format.js";

const files = computed(() => adminState.files || []);
const activeCount = computed(() => files.value.filter((file) => file.isActive).length);

const togglingIds = ref({});
const deletingIds = ref({});
const openingIds = ref({});

const editorOpen = ref(false);
const editingFile = ref(null);
const editingVisitors = ref([]);

async function refresh() {
  await refreshDashboard({ silent: true });
}

function isBusy(id) {
  return Boolean(togglingIds.value[id] || deletingIds.value[id] || openingIds.value[id]);
}

async function toggleFile(file) {
  const id = String(file.id);
  if (isBusy(id)) {
    return;
  }
  togglingIds.value[id] = true;
  try {
    await adminRequest(`/admin/files/${encodeURIComponent(file.id)}`, {
      method: "PUT",
      body: { isActive: !file.isActive }
    });
    await refreshDashboard({ silent: true });
  } catch (error) {
    if (!handleAuthError(error)) {
      window.alert(error.message);
    }
  } finally {
    togglingIds.value[id] = false;
  }
}

async function deleteFile(file) {
  const id = String(file.id);
  if (isBusy(id)) {
    return;
  }
  if (
    !window.confirm(
      `确定删除「${file.title}」？该文件的所有链接与点击记录会一并删除，且无法恢复。`
    )
  ) {
    return;
  }
  deletingIds.value[id] = true;
  try {
    await adminRequest(`/admin/files/${encodeURIComponent(file.id)}`, {
      method: "DELETE"
    });
    await refreshDashboard({ silent: true });
  } catch (error) {
    if (!handleAuthError(error)) {
      window.alert(error.message);
    }
  } finally {
    deletingIds.value[id] = false;
  }
}

async function openEditor(file) {
  const id = String(file.id);
  if (isBusy(id)) {
    return;
  }
  openingIds.value[id] = true;
  try {
    const [filePayload, visitorsPayload] = await Promise.all([
      adminRequest(`/admin/files/${encodeURIComponent(file.id)}`),
      adminRequest(`/admin/files/${encodeURIComponent(file.id)}/visitors`)
    ]);
    editingFile.value = filePayload?.file || null;
    editingVisitors.value = visitorsPayload?.visitors || [];
    editorOpen.value = true;
  } catch (error) {
    if (!handleAuthError(error)) {
      window.alert(error.message);
    }
  } finally {
    openingIds.value[id] = false;
  }
}

function closeEditor() {
  editorOpen.value = false;
}

function handleEditorUpdated(payload) {
  if (!payload) {
    return;
  }
  if (payload.file) {
    editingFile.value = payload.file;
  }
  if (Array.isArray(payload.visitors)) {
    editingVisitors.value = payload.visitors;
  }
}

function fileSubline(file) {
  return `${file.id} · 更新于 ${formatDate(file.updatedAt)}`;
}
</script>

<template>
  <section class="ak-card files-card">
    <div class="ak-card-head">
      <div class="head-titles">
        <h2 class="ak-card-title">分享文件</h2>
        <p class="head-subtitle">
          共 {{ files.length }} 个文件，{{ activeCount }} 个启用中
        </p>
      </div>
      <div class="ak-card-actions">
        <a class="ak-btn is-sm" href="/?admin=import">
          <AppIcon icon="upload" />
          <span>导入分享</span>
        </a>
        <button class="ak-btn is-sm" type="button" @click="refresh">
          <AppIcon icon="refresh" />
          <span>刷新</span>
        </button>
      </div>
    </div>

    <!-- 空态 -->
    <div v-if="!files.length" class="ak-empty empty-block">
      <span class="ak-empty-icon">
        <AppIcon icon="folder" size="lg" />
      </span>
      <p>还没有分享文件，先去导入一个吧。</p>
      <a class="ak-btn is-primary is-sm" href="/?admin=import">
        <AppIcon icon="upload" />
        <span>导入分享</span>
      </a>
    </div>

    <!-- 文件表格 -->
    <div v-else class="ak-table-scroll">
      <table class="ak-table">
        <thead>
          <tr>
            <th scope="col">文件</th>
            <th scope="col" class="is-right is-numeric">访问</th>
            <th scope="col" class="is-right is-numeric">点击</th>
            <th scope="col" class="is-right is-numeric">访客 IP</th>
            <th scope="col" class="is-right is-numeric">链接</th>
            <th scope="col">状态</th>
            <th scope="col" class="is-right">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="file in files"
            :key="file.id"
            :class="{ 'is-muted': !file.isActive }"
          >
            <td>
              <div class="file-cell">
                <span class="file-cell-icon">
                  <AppIcon :icon="file.icon" />
                </span>
                <div class="file-cell-main">
                  <strong class="ak-truncate" :title="file.title">{{ file.title }}</strong>
                  <small class="ak-truncate">{{ fileSubline(file) }}</small>
                </div>
              </div>
            </td>
            <td class="is-right is-numeric">{{ Number(file.viewCount || 0).toLocaleString("zh-CN") }}</td>
            <td class="is-right is-numeric">{{ Number(file.clickCount || 0).toLocaleString("zh-CN") }}</td>
            <td class="is-right is-numeric">{{ Number(file.visitorCount || 0).toLocaleString("zh-CN") }}</td>
            <td class="is-right is-numeric">{{ Number(file.storageCount || 0).toLocaleString("zh-CN") }}</td>
            <td>
              <span class="ak-badge" :class="{ 'is-success': file.isActive }">
                {{ file.isActive ? "已启用" : "已停用" }}
              </span>
            </td>
            <td>
              <div class="ak-row-actions">
                <button
                  class="ak-btn is-sm"
                  type="button"
                  :disabled="isBusy(file.id)"
                  @click="openEditor(file)"
                >
                  <AppIcon icon="edit" />
                  <span>编辑</span>
                </button>
                <button
                  class="ak-btn is-sm"
                  type="button"
                  :disabled="isBusy(file.id)"
                  @click="toggleFile(file)"
                >
                  <span>{{ file.isActive ? "停用" : "启用" }}</span>
                </button>
                <button
                  class="ak-btn is-danger is-sm"
                  type="button"
                  :disabled="isBusy(file.id)"
                  @click="deleteFile(file)"
                >
                  <AppIcon icon="trash" />
                  <span>删除</span>
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <FileEditModal
      :open="editorOpen"
      :file="editingFile"
      :visitors="editingVisitors"
      @close="closeEditor"
      @updated="handleEditorUpdated"
    />
  </section>
</template>

<style scoped>
.files-card {
  overflow: hidden;
}

.head-titles {
  min-width: 0;
}

.head-subtitle {
  margin: 2px 0 0;
  color: var(--ak-muted);
  font-size: var(--ak-fs-small);
}

.empty-block {
  margin: 16px 18px;
}

.file-cell {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.file-cell-icon {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  flex: none;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-sm);
  background: var(--ak-surface-2);
  color: var(--ak-muted);
}

.file-cell-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.file-cell-main strong {
  color: var(--ak-ink);
  font-size: var(--ak-fs-base);
  font-weight: 600;
}

.file-cell-main small {
  color: var(--ak-muted);
  font-size: var(--ak-fs-xs);
}
</style>
