<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import PublicShell from "../components/PublicShell.vue";
import AccessCodeGate from "../components/public/AccessCodeGate.vue";
import DownloadContent from "../components/public/DownloadContent.vue";
import AppIcon from "../components/AppIcon.vue";
import { requestJson, trackFileEvent } from "../utils/api.js";
import { normalizeDownloadUrl } from "../utils/format.js";

const params = new URLSearchParams(window.location.search);
const fileId = params.get("file") || params.get("share") || "";
const autoAccessCode = params.get("pwd") || params.get("code") || "";

const tokenKey = `azurekilnshare:${fileId}:token`;
const viewedKey = `azurekilnshare:viewed:${fileId}`;

const publicFile = ref(null);
const file = ref(null);
const token = ref(window.sessionStorage.getItem(tokenKey) || "");
const error = ref("");
const fatalError = ref("");
const pending = ref(false);
const loading = ref(true);

const storageLinks = computed(() => file.value?.storageLinks || []);
let openTimers = [];

function clearOpenTimers() {
  openTimers.forEach((timer) => window.clearTimeout(timer));
  openTimers = [];
}

function trackView() {
  if (!fileId || window.sessionStorage.getItem(viewedKey)) {
    return;
  }
  window.sessionStorage.setItem(viewedKey, "1");
  trackFileEvent(fileId, { event: "view" });
}

async function verifyCode(code, options = {}) {
  pending.value = true;
  error.value = "";

  try {
    const payload = await requestJson(`/files/${encodeURIComponent(fileId)}/verify`, {
      method: "POST",
      body: { code }
    });
    token.value = payload.accessToken;
    file.value = payload.file;
    window.sessionStorage.setItem(tokenKey, token.value);
    publicFile.value = payload.file;
    loading.value = false;
  } catch (verifyError) {
    error.value = verifyError.message;
    loading.value = false;
  } finally {
    pending.value = false;
  }
}

async function loadContent() {
  try {
    const payload = await requestJson(`/files/${encodeURIComponent(fileId)}/content`, {
      token: token.value
    });
    file.value = payload.file;
    loading.value = false;
  } catch (contentError) {
    window.sessionStorage.removeItem(tokenKey);
    token.value = "";
    file.value = null;
    error.value = contentError.message;
    loading.value = false;
  }
}

async function init() {
  if (!fileId) {
    fatalError.value = "缺少分享参数";
    loading.value = false;
    return;
  }

  try {
    const payload = await requestJson(`/files/${encodeURIComponent(fileId)}`);
    publicFile.value = payload.file;
    trackView();

    if (!payload.file.protected) {
      await loadContent();
      return;
    }

    if (token.value) {
      await loadContent();
      return;
    }

    if (autoAccessCode) {
      await verifyCode(autoAccessCode, { silent: true });
      return;
    }

    loading.value = false;
  } catch (initError) {
    fatalError.value = initError.message;
    loading.value = false;
  }
}

function onTrack(payload) {
  trackFileEvent(fileId, payload);
}

function onOpen(link) {
  const targets = [link].filter((item) => item.url);
  clearOpenTimers();
  targets.forEach((item, index) => {
    const timer = window.setTimeout(() => {
      const anchor = document.createElement("a");
      anchor.href = normalizeDownloadUrl(item.url);
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    }, index * 180);
    openTimers.push(timer);
  });
}

onMounted(init);

onBeforeUnmount(clearOpenTimers);
</script>

<template>
  <PublicShell :centered="loading || Boolean(fatalError) || !file">
    <section v-if="loading" class="loading-panel" aria-live="polite">
      <AppIcon icon="progress_activity" size="xl" spin class="loading-panel__icon" />
      <span>正在加载分享信息...</span>
    </section>

    <section v-else-if="fatalError" class="access-card access-card--error">
      <div class="access-card__icon access-card__icon--error" aria-hidden="true">
        <AppIcon icon="error" size="xl" />
      </div>
      <div class="access-card__header">
        <h1>无法打开分享</h1>
        <p>{{ fatalError }}</p>
      </div>
    </section>

    <DownloadContent
      v-else-if="file"
      :file="file"
      :file-id="fileId"
      @track="onTrack"
      @open="onOpen"
    />

    <AccessCodeGate
      v-else
      :title="publicFile?.title || '受保护的文件分享'"
      :error="error"
      :pending="pending"
      @submit="verifyCode"
    />
  </PublicShell>
</template>

<style scoped>
.loading-panel {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  width: min(100%, 480px);
  min-height: 164px;
  padding: 32px;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-lg);
  background: var(--ak-surface);
  box-shadow: var(--ak-shadow-card);
  color: var(--ak-muted);
  font-size: 15px;
  line-height: 24px;
}

.loading-panel__icon {
  color: var(--ak-primary-text);
}

.access-card {
  width: min(100%, 480px);
  padding: 40px;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-lg);
  background: var(--ak-surface);
  box-shadow: var(--ak-shadow-card);
}

.access-card__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  margin: 0 auto 24px;
  border-radius: var(--ak-radius-md);
  background: var(--ak-primary-soft);
  color: var(--ak-primary-text);
  font-size: 40px;
}

.access-card__icon--error {
  background: var(--ak-danger-soft);
  color: var(--ak-danger);
}

.access-card__header {
  text-align: center;
}

.access-card__header h1 {
  margin: 0 0 8px;
  color: var(--ak-ink);
  font-size: 28px;
  font-weight: 650;
  line-height: 36px;
}

.access-card__header p {
  margin: 0;
  color: var(--ak-muted);
  font-size: 15px;
  line-height: 24px;
}

@media (max-width: 640px) {
  .access-card {
    padding: 32px 24px;
  }

  .access-card__header h1 {
    font-size: 24px;
    line-height: 32px;
  }
}
</style>
