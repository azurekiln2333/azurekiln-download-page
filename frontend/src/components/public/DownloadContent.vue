<script setup>
import { computed, onBeforeUnmount, ref } from "vue";
import AppIcon from "../AppIcon.vue";
import StorageGroupCard from "./StorageGroupCard.vue";
import { buildLongShareUrl, copyToClipboard, formatBytes, formatDate } from "../../utils/format.js";

const HASH_CHECK_TOOL_URL = "https://azurekiln.cn/hashchecktool";

const props = defineProps({
  file: { type: Object, required: true },
  fileId: { type: String, default: "" }
});

const emit = defineEmits(["track", "open"]);

const copiedKey = ref("");
let copiedTimer = 0;

const links = computed(() => props.file.storageLinks || []);
const availableLinks = computed(() => links.value.filter((link) => link.url));
const storageGroups = computed(() => groupStorageLinks(links.value));
const longShareUrl = computed(() => buildLongShareUrl(props.file.id || props.fileId || ""));
const shortShareUrl = computed(() => props.file.shortUrl || "");
const invalidLinkMailto = computed(() => buildInvalidLinkMailto(props.file, longShareUrl.value));
const sizeText = computed(() => props.file.sizeLabel || formatBytes(props.file.sizeBytes));

function groupStorageLinks(sourceLinks) {
  const groups = new Map();
  for (const link of sourceLinks) {
    const key = link.storageKey || link.id;
    if (!groups.has(key)) {
      groups.set(key, {
        storageKey: key,
        name: link.name,
        icon: link.icon,
        links: []
      });
    }
    groups.get(key).links.push(link);
  }
  return Array.from(groups.values());
}

function buildInvalidLinkMailto(file, shareUrl) {
  const subject = `下载链接失效反馈：${file.title || file.name || file.id || ""}`;
  const body = [
    "帖子链接：",
    shareUrl,
    "",
    "失效的下载链接：",
    "请填写网盘名称和按钮名称，例如：123云盘 / 备用1",
    "",
    "补充说明："
  ].join("\n");
  return `mailto:azurekiln@foxmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

async function copyValue(key, value) {
  if (!value) {
    return;
  }
  try {
    await copyToClipboard(value);
  } catch {
    return;
  }
  copiedKey.value = key;
  window.clearTimeout(copiedTimer);
  copiedTimer = window.setTimeout(() => {
    copiedKey.value = "";
  }, 1400);
}

function onOpenLink(link) {
  emit("track", { event: "click", linkId: link.id });
  emit("open", link);
}

onBeforeUnmount(() => {
  window.clearTimeout(copiedTimer);
});
</script>

<template>
  <div class="download-layout">
    <section class="file-summary-card">
      <div class="file-summary-card__icon">
        <AppIcon :icon="file.icon || 'folder_zip'" size="xl" />
      </div>
      <div class="file-summary-card__body">
        <h1>{{ file.title }}</h1>
        <div class="chips">
          <span class="chip">
            <AppIcon icon="database" size="sm" />
            <span>{{ sizeText }}</span>
          </span>
          <span class="chip">
            <AppIcon icon="cloud_download" size="sm" />
            <span>{{ file.storageCount }} 个链接</span>
          </span>
          <span class="chip">
            <AppIcon icon="event" size="sm" />
            <span>{{ formatDate(file.updatedAt) }}</span>
          </span>
          <span v-if="file.protected" class="chip chip--protected">
            <AppIcon icon="lock_person" size="sm" />
            <span>受保护</span>
          </span>
        </div>
        <p v-if="file.description">{{ file.description }}</p>
      </div>
    </section>

    <div class="download-content">
      <section class="section-block section-block--primary">
        <div class="section-heading">
          <h2>
            <AppIcon icon="cloud_download" size="lg" />
            <span>存储链接</span>
          </h2>
        </div>
        <div class="file-grid">
          <StorageGroupCard v-for="group in storageGroups" :key="group.storageKey" :group="group" @open="onOpenLink" />
        </div>
      </section>

      <aside class="download-sidebar">
        <section class="side-panel">
          <div class="side-panel__heading">
            <h2>
              <AppIcon icon="ios_share" size="lg" />
              <span>分享</span>
            </h2>
          </div>
          <div class="share-copy-actions share-copy-actions--stacked">
            <button class="copy-button" type="button" @click="copyValue('long', longShareUrl)">
              <AppIcon icon="content_copy" size="sm" />
              <span>{{ copiedKey === "long" ? "已复制" : "复制长链接" }}</span>
            </button>
            <button
              class="copy-button"
              type="button"
              :disabled="!shortShareUrl"
              @click="copyValue('short', shortShareUrl)"
            >
              <AppIcon icon="link" size="sm" />
              <span>{{ copiedKey === "short" ? "已复制" : shortShareUrl ? "复制短链接" : "短链接未生成" }}</span>
            </button>
          </div>
        </section>

        <section class="side-panel">
          <div class="side-panel__heading">
            <h2>
              <AppIcon icon="info" size="lg" />
              <span>文件信息</span>
            </h2>
          </div>
          <dl class="detail-list">
            <div>
              <dt>文件名</dt>
              <dd>{{ file.name || file.title }}</dd>
            </div>
            <div>
              <dt>文件大小</dt>
              <dd>{{ sizeText }}</dd>
            </div>
            <div>
              <dt>更新时间</dt>
              <dd>{{ formatDate(file.updatedAt) }}</dd>
            </div>
            <div v-if="file.expiresAt">
              <dt>过期时间</dt>
              <dd>{{ formatDate(file.expiresAt) }}</dd>
            </div>
            <div>
              <dt>链接数</dt>
              <dd>{{ availableLinks.length }}</dd>
            </div>
          </dl>
        </section>

        <section class="download-help">
          <div class="download-help__item">
            <span class="download-help__icon" aria-hidden="true">
              <AppIcon icon="report" size="md" />
            </span>
            <div>
              <strong>遇到下载链接失效？</strong>
              <p>发送帖子链接并说明哪条下载链接失效。</p>
            </div>
            <a class="help-button" :href="invalidLinkMailto">
              <AppIcon icon="mail" size="sm" />
              <span>邮件反馈</span>
            </a>
          </div>
          <div class="download-help__item">
            <span class="download-help__icon" aria-hidden="true">
              <AppIcon icon="verified" size="md" />
            </span>
            <div>
              <strong>文件下载好了，如何获取文件校验值？</strong>
              <p>使用校验工具计算文件 Hash。</p>
            </div>
            <a class="help-button" :href="HASH_CHECK_TOOL_URL" target="_blank" rel="noopener noreferrer">
              <AppIcon icon="open_in_new" size="sm" />
              <span>传送门</span>
            </a>
          </div>
        </section>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.download-layout {
  display: grid;
  gap: 24px;
  width: 100%;
  max-width: 1120px;
  margin: 0 auto;
}

.file-summary-card {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 20px;
  align-items: center;
  padding: 28px;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-md);
  background: var(--ak-surface);
}

.file-summary-card__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 84px;
  height: 84px;
  border-radius: var(--ak-radius-md);
  background: var(--ak-primary-soft);
  color: var(--ak-primary-text);
  font-size: 44px;
}

.file-summary-card__body {
  min-width: 0;
}

.file-summary-card__body h1 {
  margin: 0 0 10px;
  overflow-wrap: anywhere;
  color: var(--ak-ink);
  font-size: 28px;
  font-weight: 650;
  line-height: 36px;
}

.file-summary-card__body p {
  max-width: 820px;
  margin: 12px 0 0;
  color: var(--ak-ink-2);
  font-size: 15px;
  line-height: 24px;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 28px;
  padding: 5px 10px;
  border: 1px solid var(--ak-primary-line);
  border-radius: var(--ak-radius-badge);
  background: var(--ak-primary-soft);
  color: var(--ak-primary-text);
  font-size: var(--ak-fs-xs);
  font-weight: 650;
  line-height: 16px;
}

.chip--protected {
  border-color: var(--ak-warning-line);
  background: var(--ak-warning-soft);
  color: var(--ak-warning);
}

.download-content {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 328px;
  gap: 20px;
  align-items: start;
}

.section-block {
  display: grid;
  gap: 16px;
}

.section-block--primary {
  min-width: 0;
}

.section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 4px;
}

.section-heading h2 {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  color: var(--ak-ink);
  font-size: 19px;
  font-weight: 650;
  line-height: 28px;
}

.section-heading h2 :deep(.ak-ico) {
  color: var(--ak-primary-text);
}

.file-grid {
  columns: 2;
  column-gap: 12px;
}

.file-grid > * {
  margin-bottom: 12px;
}

.download-sidebar {
  position: sticky;
  top: 92px;
  display: grid;
  gap: 12px;
}

.side-panel {
  display: grid;
  gap: 14px;
  padding: 16px;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-md);
  background: var(--ak-surface);
}

.side-panel__heading h2 {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  color: var(--ak-ink);
  font-size: 15px;
  font-weight: 650;
  line-height: 24px;
}

.side-panel__heading h2 :deep(.ak-ico) {
  color: var(--ak-primary-text);
}

.share-copy-actions--stacked {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
}

.copy-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 40px;
  padding: 8px 12px;
  border: 1px solid var(--ak-primary-line);
  border-radius: var(--ak-radius-sm);
  background: var(--ak-primary-soft);
  color: var(--ak-primary-text);
  font-size: 14px;
  font-weight: 650;
  line-height: 20px;
  cursor: pointer;
  transition:
    background-color var(--ak-motion-base) var(--ak-ease),
    border-color var(--ak-motion-base) var(--ak-ease),
    color var(--ak-motion-base) var(--ak-ease);
}

.copy-button:hover:not(:disabled) {
  border-color: var(--ak-primary);
  background: var(--ak-primary);
  color: var(--ak-on-primary);
}

.copy-button:disabled {
  border-color: var(--ak-border);
  background: var(--ak-surface-2);
  color: var(--ak-faint);
  cursor: not-allowed;
}

.detail-list {
  display: grid;
  gap: 0;
  margin: 0;
}

.detail-list div {
  display: grid;
  grid-template-columns: 76px minmax(0, 1fr);
  gap: 12px;
  padding: 10px 0;
  border-top: 1px solid var(--ak-border);
}

.detail-list div:first-child {
  padding-top: 0;
  border-top: 0;
}

.detail-list div:last-child {
  padding-bottom: 0;
}

.detail-list dt,
.detail-list dd {
  margin: 0;
  font-size: 13px;
  line-height: 18px;
}

.detail-list dt {
  color: var(--ak-muted);
  font-weight: 600;
}

.detail-list dd {
  min-width: 0;
  overflow-wrap: anywhere;
  color: var(--ak-ink);
  font-weight: 650;
}

.download-help {
  display: grid;
  gap: 12px;
}

.download-help__item {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 12px;
  align-items: start;
  padding: 14px;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-md);
  background: var(--ak-surface);
}

.download-help__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: var(--ak-radius-sm);
  background: var(--ak-primary-soft);
  color: var(--ak-primary-text);
}

.download-help__item strong {
  display: block;
  color: var(--ak-ink);
  font-size: 14px;
  font-weight: 650;
  line-height: 20px;
}

.download-help__item p {
  margin: 2px 0 0;
  color: var(--ak-muted);
  font-size: var(--ak-fs-xs);
  font-weight: 500;
  line-height: 17px;
}

.help-button {
  grid-column: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: fit-content;
  min-height: 36px;
  padding: 6px 12px;
  border: 1px solid var(--ak-border-strong);
  border-radius: var(--ak-radius-sm);
  background: var(--ak-surface-2);
  color: var(--ak-primary-text);
  font-size: 13px;
  font-weight: 650;
  line-height: 20px;
  text-decoration: none;
  white-space: nowrap;
  transition:
    background-color var(--ak-motion-base) var(--ak-ease),
    border-color var(--ak-motion-base) var(--ak-ease);
}

.help-button:hover {
  border-color: var(--ak-primary);
  background: var(--ak-hover);
  text-decoration: none;
}

@media (max-width: 1024px) {
  .download-content {
    grid-template-columns: minmax(0, 1fr);
  }

  .download-sidebar {
    position: static;
  }
}

@media (max-width: 640px) {
  .file-summary-card {
    grid-template-columns: 1fr;
    padding: 24px;
  }

  .file-summary-card__body h1 {
    font-size: 24px;
    line-height: 32px;
  }

  .file-grid {
    columns: 1;
  }

  .section-heading {
    align-items: flex-start;
    flex-direction: column;
    gap: 4px;
  }
}
</style>
