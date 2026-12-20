<script setup>
/**
 * 导入分享链接页（`?admin=import` / `/import`）
 *
 * 旧 `main.js` 中 `renderImportPage()` 的 Vue 重构：
 *   - 粘贴 BBCode 链接 → 实时解析预览 → 弹窗确认文件信息 → `POST /admin/import`
 *   - 网盘图标配置加载 / 逐行保存，保存后自动重载并刷新预览图标
 *   - 后台导入密钥保存在 `sessionStorage["azurekilnshare:admin-token"]`
 */
import { computed, reactive, ref } from "vue";
import PublicShell from "../components/PublicShell.vue";
import AppIcon from "../components/AppIcon.vue";
import ImportDetailsModal from "../components/import/ImportDetailsModal.vue";
import ProviderConfigList from "../components/import/ProviderConfigList.vue";
import { requestJson } from "../utils/api.js";
import { parseImportLinks, toProviderMap } from "../utils/importParser.js";

const ADMIN_TOKEN_STORAGE_KEY = "azurekilnshare:admin-token";

const rawLinks = ref("");
const adminToken = ref(readStoredToken());

const providers = ref([]);
const providersLoading = ref(false);
const providersError = ref("");
const savingKey = ref("");

const detailsModal = ref(null);
const providerList = ref(null);

const modalOpen = ref(false);
const pending = ref(false);

const importState = reactive({
  adminToken: "",
  rawLinks: "",
  linkCount: 0
});

const resultState = reactive({
  pending: false,
  error: "",
  importedLinks: 0,
  shareUrl: "",
  shortUrl: ""
});

const providerMap = computed(() => toProviderMap(providers.value));
const previewLinks = computed(() => parseImportLinks(rawLinks.value, providerMap.value));

function readStoredToken() {
  try {
    return window.sessionStorage.getItem(ADMIN_TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

function writeStoredToken(token) {
  try {
    if (token) {
      window.sessionStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
    } else {
      window.sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    }
  } catch {
    /* 无法持久化时仅本次会话生效 */
  }
}

function currentToken() {
  const token = String(adminToken.value || "").trim();
  if (token !== adminToken.value) {
    adminToken.value = token;
  }
  return token;
}

async function loadStorageProviders(token) {
  const value = String(token || "").trim();
  if (!value) {
    return;
  }
  providersLoading.value = true;
  providersError.value = "";
  try {
    const payload = await requestJson("/admin/storage-providers", { adminToken: value });
    providers.value = Array.isArray(payload?.providers) ? payload.providers : [];
  } catch (error) {
    providers.value = [];
    providersError.value = error?.message || "加载网盘配置失败";
  } finally {
    providersLoading.value = false;
  }
}

async function onTokenChange() {
  const token = currentToken();
  writeStoredToken(token);
  if (!token) {
    providers.value = [];
    providersError.value = "";
    providersLoading.value = false;
    return;
  }
  await loadStorageProviders(token);
}

async function onLoadProviders() {
  const token = currentToken();
  if (!token) {
    providersError.value = "请先填写后台导入密钥";
    return;
  }
  writeStoredToken(token);
  await loadStorageProviders(token);
}

async function onSaveProvider({ storageKey, payload }) {
  const token = currentToken();
  if (!token) {
    providerList.value?.setRowError(storageKey, "请先填写后台导入密钥");
    return;
  }
  writeStoredToken(token);
  savingKey.value = storageKey;
  providerList.value?.setRowError(storageKey, "");
  try {
    await requestJson("/admin/storage-providers", {
      method: "PUT",
      adminToken: token,
      body: payload
    });
    await loadStorageProviders(token);
    providerList.value?.setSaved(storageKey);
  } catch (error) {
    providerList.value?.setRowError(storageKey, error?.message || "保存失败");
  } finally {
    savingKey.value = "";
  }
}

function resetResult() {
  resultState.pending = false;
  resultState.error = "";
  resultState.importedLinks = 0;
  resultState.shareUrl = "";
  resultState.shortUrl = "";
}

function onParseSubmit() {
  const links = parseImportLinks(rawLinks.value, providerMap.value);
  if (!links.length) {
    resetResult();
    resultState.error = "没有识别到可导入的链接";
    return;
  }

  resetResult();
  importState.adminToken = currentToken();
  importState.rawLinks = rawLinks.value;
  importState.linkCount = links.length;
  detailsModal.value?.nextFileId();
  modalOpen.value = true;
}

function closeModal() {
  if (pending.value) {
    return;
  }
  modalOpen.value = false;
}

async function onSubmitDetails(form) {
  if (pending.value) {
    return;
  }
  const sourceRawLinks = importState.rawLinks;
  if (!sourceRawLinks) {
    modalOpen.value = false;
    return;
  }

  pending.value = true;
  resultState.pending = true;
  resultState.error = "";
  resultState.importedLinks = 0;
  resultState.shareUrl = "";
  resultState.shortUrl = "";

  try {
    const payload = await requestJson("/admin/import", {
      method: "POST",
      adminToken: importState.adminToken,
      body: {
        fileId: form.fileId,
        title: form.title,
        fileName: form.fileName,
        accessCode: form.accessCode,
        sizeLabel: form.sizeLabel,
        description: form.description,
        expiresAt: form.expiresAt,
        rawLinks: sourceRawLinks
      }
    });
    resultState.importedLinks = Number(payload?.importedLinks ?? 0);
    resultState.shareUrl = `${window.location.origin}/?file=${encodeURIComponent(payload?.fileId || form.fileId)}`;
    resultState.shortUrl = payload?.shortLink?.shortUrl || "";
    modalOpen.value = false;
    importState.rawLinks = "";
    importState.linkCount = 0;
    detailsModal.value?.resetForm();
  } catch (error) {
    resultState.error = error?.message || "写入数据库失败";
  } finally {
    pending.value = false;
    resultState.pending = false;
  }
}

if (adminToken.value) {
  void loadStorageProviders(adminToken.value);
}
</script>

<template>
  <PublicShell>
    <div class="import-page">
      <section class="ak-card">
        <header class="ak-card-head">
          <div class="import-heading">
            <h1 class="ak-card-title">导入分享链接</h1>
            <p class="import-subtitle">粘贴 BBCode 链接列表，解析后写入下载数据库。</p>
          </div>
          <span class="ak-badge is-primary">
            <AppIcon icon="database" size="sm" />
            <span>Admin</span>
          </span>
        </header>

        <div class="ak-card-body">
          <form class="import-form" @submit.prevent="onParseSubmit">
            <div class="ak-field">
              <label class="ak-label" for="import-admin-token">后台导入密钥</label>
              <input
                id="import-admin-token"
                v-model="adminToken"
                class="ak-input"
                type="password"
                name="adminToken"
                autocomplete="off"
                required
                @change="onTokenChange"
              />
            </div>

            <div class="ak-field">
              <label class="ak-label" for="raw-links">链接文本</label>
              <textarea
                id="raw-links"
                v-model="rawLinks"
                class="ak-textarea import-textarea"
                name="rawLinks"
                rows="10"
                required
                placeholder="[*][url=miuibatchunlock658109lz]蓝奏云（推荐）[/url]
[*][url=miuibatchunlock658109123]123云盘[/url]
[*][url=miuibatchunlock658109bd]百度云盘[/url]"
              ></textarea>
            </div>

            <div class="import-actions">
              <button class="ak-btn is-primary is-lg import-submit" type="submit" :disabled="pending">
                <AppIcon icon="search" size="md" />
                <span>解析链接</span>
              </button>
            </div>
          </form>
        </div>
      </section>

      <section class="ak-card">
        <header class="ak-card-head">
          <h2 class="ak-card-title">解析预览</h2>
          <span class="ak-badge">{{ previewLinks.length }} 条</span>
        </header>

        <div class="ak-card-body import-preview">
          <div v-if="!previewLinks.length" class="ak-empty import-empty">
            <div class="ak-empty-icon">
              <AppIcon icon="search" size="lg" />
            </div>
            <p class="ak-empty-title">还没有识别到链接。</p>
          </div>

          <ul v-else class="preview-list">
            <li v-for="(link, index) in previewLinks" :key="`${link.url}-${index}`" class="preview-row">
              <span class="preview-icon">
                <AppIcon :icon="link.icon || 'download'" size="md" />
              </span>
              <div class="preview-main">
                <strong class="preview-name">{{ link.name }}</strong>
                <small class="preview-meta">
                  {{ link.key }} · {{ link.label }}
                  <template v-if="link.code"> · 访问码 {{ link.code }}</template>
                </small>
                <code class="preview-url">{{ link.url }}</code>
              </div>
            </li>
          </ul>

          <div class="import-result" aria-live="polite">
            <p v-if="resultState.pending" class="ak-status">
              <AppIcon icon="loader" size="sm" spin />
              <span class="ak-status-text">正在写入数据库...</span>
            </p>

            <p v-else-if="resultState.error" class="ak-alert is-danger" role="alert">
              <AppIcon icon="alert" size="sm" />
              <span>{{ resultState.error }}</span>
            </p>

            <div v-else-if="resultState.shareUrl" class="ak-note is-success import-success">
              <p class="ak-note-title import-success__title">
                <AppIcon icon="check-circle" size="sm" />
                <span>已导入 {{ resultState.importedLinks }} 条链接</span>
              </p>
              <div class="import-success__links">
                <a :href="resultState.shareUrl" target="_blank" rel="noopener noreferrer">{{ resultState.shareUrl }}</a>
                <a
                  v-if="resultState.shortUrl"
                  :href="resultState.shortUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                >短链：{{ resultState.shortUrl }}</a>
                <span v-else class="import-success__note">短链未创建，可稍后重试或手动创建。</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="ak-card">
        <header class="ak-card-head">
          <h2 class="ak-card-title">网盘图标配置</h2>
          <button class="ak-btn is-secondary is-sm" type="button" :disabled="providersLoading" @click="onLoadProviders">
            <AppIcon :icon="providersLoading ? 'loader' : 'refresh'" size="sm" :spin="providersLoading" />
            <span>加载配置</span>
          </button>
        </header>

        <div class="ak-card-body">
          <ProviderConfigList
            ref="providerList"
            :providers="providers"
            :loading="providersLoading"
            :error="providersError"
            :has-token="Boolean(adminToken.trim())"
            :saving-key="savingKey"
            @save="onSaveProvider"
          />
        </div>
      </section>
    </div>

    <ImportDetailsModal
      ref="detailsModal"
      :open="modalOpen"
      :link-count="importState.linkCount"
      :pending="pending"
      :error="modalOpen ? resultState.error : ''"
      @close="closeModal"
      @submit="onSubmitDetails"
    />
  </PublicShell>
</template>

<style scoped>
.import-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
  max-width: 960px;
  min-width: 0;
  margin: 0 auto;
}

.import-heading {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.import-subtitle {
  color: var(--ak-muted);
  font-size: var(--ak-fs-small);
  line-height: 1.55;
}

.import-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.import-textarea {
  min-height: 180px;
  font-family: var(--ak-font-mono);
  font-size: var(--ak-fs-small);
  line-height: 1.6;
}

.import-actions {
  display: flex;
  justify-content: flex-end;
}

.import-submit {
  min-width: 148px;
}

.import-preview {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.import-empty {
  padding: 26px 20px;
}

.preview-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.preview-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-sm);
  background: var(--ak-surface-2);
}

.preview-icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-sm);
  background: var(--ak-surface);
  color: var(--ak-primary-text);
}

.preview-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.preview-name {
  color: var(--ak-ink);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.45;
}

.preview-meta {
  color: var(--ak-muted);
  font-size: var(--ak-fs-xs);
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.preview-url {
  color: var(--ak-ink-2);
  font-family: var(--ak-font-mono);
  font-size: var(--ak-fs-xs);
  line-height: 1.5;
  overflow-wrap: anywhere;
  word-break: break-all;
}

.import-result:empty {
  display: none;
}

.import-success {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.import-success__title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
}

.import-success__links {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  font-size: var(--ak-fs-xs);
  overflow-wrap: anywhere;
}

.import-success__links a {
  color: inherit;
  font-family: var(--ak-font-mono);
  font-size: var(--ak-fs-xs);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.import-success__note {
  color: var(--ak-muted);
}

@media (max-width: 767.98px) {
  .import-actions {
    justify-content: stretch;
  }

  .import-submit {
    width: 100%;
  }
}
</style>
