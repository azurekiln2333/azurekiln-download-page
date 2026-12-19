<script setup>
import { computed, onBeforeUnmount, ref } from "vue";
import AppIcon from "../AppIcon.vue";
import { copyToClipboard } from "../../utils/format.js";

const props = defineProps({
  group: { type: Object, required: true }
});

const emit = defineEmits(["open"]);

const copiedId = ref("");
let copiedTimer = 0;

const availableLinks = computed(() => (props.group.links || []).filter((link) => Boolean(link.url)));
const disabled = computed(() => availableLinks.value.length === 0);

function linkLabel(link) {
  if (!link.url) {
    return "未配置";
  }
  return link.note || "打开";
}

function openLink(link) {
  if (!link.url) {
    return;
  }
  emit("open", link);
}

function linkKey(link, index) {
  return link.id || `${props.group.storageKey}-${index}`;
}

async function copyCode(link, index) {
  try {
    await copyToClipboard(link.extractCode);
  } catch {
    return;
  }
  copiedId.value = linkKey(link, index);
  window.clearTimeout(copiedTimer);
  copiedTimer = window.setTimeout(() => {
    copiedId.value = "";
  }, 1400);
}

onBeforeUnmount(() => {
  window.clearTimeout(copiedTimer);
});
</script>

<template>
  <article class="file-card" :class="{ 'file-card--disabled': disabled }">
    <div class="file-card__header">
      <div class="file-card__icon">
        <AppIcon :icon="group.icon || 'cloud_download'" size="lg" />
      </div>
      <div class="file-card__title">
        <h3 :title="group.name">{{ group.name }}</h3>
        <p>{{ (group.links || []).length }} 个链接</p>
      </div>
      <span class="ak-sr-only">{{ group.storageKey }}</span>
    </div>
    <div class="file-card__links">
      <template v-for="(link, index) in group.links" :key="linkKey(link, index)">
        <button
          v-if="!link.extractCode"
          class="file-card__button file-card__button--plain"
          type="button"
          :disabled="!link.url"
          @click="openLink(link)"
        >
          <AppIcon icon="open_in_new" size="sm" />
          <span>{{ linkLabel(link) }}</span>
        </button>
        <div v-else class="file-card__link-row">
          <button class="file-card__button" type="button" :disabled="!link.url" @click="openLink(link)">
            <AppIcon icon="open_in_new" size="sm" />
            <span>{{ linkLabel(link) }}</span>
          </button>
          <button class="extract-code-button" type="button" @click="copyCode(link, index)">
            <AppIcon icon="content_copy" size="sm" />
            <span>{{ copiedId === linkKey(link, index) ? "已复制" : `提取码 ${link.extractCode}` }}</span>
          </button>
        </div>
      </template>
    </div>
  </article>
</template>

<style scoped>
.file-card {
  display: grid;
  gap: 14px;
  padding: 16px;
  break-inside: avoid;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-md);
  background: var(--ak-surface);
}

.file-card--disabled {
  opacity: 0.62;
}

.file-card__header {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 12px;
  align-items: start;
}

.file-card__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex: 0 0 auto;
  border-radius: var(--ak-radius-sm);
  background: var(--ak-primary-soft);
  color: var(--ak-primary-text);
  font-size: 20px;
}

.file-card__title {
  min-width: 0;
}

.file-card__title h3 {
  margin: 0 0 3px;
  overflow: hidden;
  color: var(--ak-ink);
  font-size: 17px;
  font-weight: 650;
  line-height: 24px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-card__title p {
  margin: 0;
  color: var(--ak-muted);
  font-size: var(--ak-fs-xs);
  font-weight: 600;
  line-height: 16px;
}

.file-card__links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.file-card__link-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  flex: 1 0 100%;
  gap: 8px;
}

.file-card__button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 40px;
  padding: 8px 14px;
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

.file-card__button:hover:not(:disabled) {
  border-color: var(--ak-primary);
  background: var(--ak-primary);
  color: var(--ak-on-primary);
}

.file-card__button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.file-card__button--plain {
  flex: 1 1 128px;
}

.extract-code-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 40px;
  padding: 6px 10px;
  border: 1px solid var(--ak-border-strong);
  border-radius: var(--ak-radius-sm);
  background: var(--ak-surface-2);
  color: var(--ak-ink-2);
  font-size: var(--ak-fs-xs);
  font-weight: 650;
  line-height: 16px;
  cursor: pointer;
  transition:
    background-color var(--ak-motion-base) var(--ak-ease),
    border-color var(--ak-motion-base) var(--ak-ease),
    color var(--ak-motion-base) var(--ak-ease);
}

.extract-code-button:hover {
  border-color: var(--ak-primary);
  background: var(--ak-hover);
  color: var(--ak-primary-text);
}

@media (max-width: 640px) {
  .file-card__link-row {
    grid-template-columns: 1fr;
  }

  .file-card__button,
  .extract-code-button {
    width: 100%;
  }
}
</style>
