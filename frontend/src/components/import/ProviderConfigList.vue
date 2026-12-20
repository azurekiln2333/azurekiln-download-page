<script setup>
/**
 * 网盘图标配置列表：逐行编辑并保存到 `PUT /admin/storage-providers`。
 *
 * 组件只负责渲染与行级表单状态；请求由父级（`ImportPage`）发起，
 * 保存成功后父级重载配置，本组件通过 `providers` prop 同步最新数据。
 */
import { reactive, ref, watch } from "vue";
import AppIcon from "../AppIcon.vue";

const props = defineProps({
  providers: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  error: { type: String, default: "" },
  hasToken: { type: Boolean, default: false },
  savingKey: { type: String, default: "" }
});

const emit = defineEmits(["save"]);

const drafts = reactive({});
const rowErrors = reactive({});
const savedKeys = ref(new Set());

function toDraft(provider) {
  return {
    storageKey: provider.storageKey || "",
    displayName: provider.displayName || "",
    iconUrl: provider.iconUrl || "",
    sortOrder: provider.sortOrder ?? 0,
    active: Boolean(provider.active)
  };
}

function rowsFromProviders(providers) {
  for (const key of Object.keys(drafts)) {
    delete drafts[key];
  }
  for (const key of Object.keys(rowErrors)) {
    delete rowErrors[key];
  }
  for (const provider of providers || []) {
    if (!provider?.storageKey) {
      continue;
    }
    drafts[provider.storageKey] = toDraft(provider);
  }
}

/**
 * 配置重载后只保留仍存在的条目的“已保存”标记。
 * 父级在 `await` 重载后立即调用 `setSaved()`，重载触发的 watch 会晚于它执行，
 * 这里若整体清空会把刚点亮的提示抹掉。
 */
function pruneSavedMark(providers) {
  if (!savedKeys.value.size) {
    return;
  }
  const alive = new Set((providers || []).filter((item) => item?.storageKey).map((item) => item.storageKey));
  const next = new Set([...savedKeys.value].filter((key) => alive.has(key)));
  if (next.size === savedKeys.value.size) {
    return;
  }
  savedKeys.value = next;
}

function setDraft(provider) {
  const next = toDraft(provider);
  if (drafts[provider.storageKey]) {
    Object.assign(drafts[provider.storageKey], next);
    return;
  }
  drafts[provider.storageKey] = next;
}

watch(
  () => props.providers,
  (providers) => {
    // 仅在结构变化（条目增删）时重建草稿，避免局部刷新覆盖正在编辑的字段
    const nextKeys = (providers || []).filter((item) => item?.storageKey).map((item) => item.storageKey);
    const currentKeys = Object.keys(drafts);
    if (nextKeys.length !== currentKeys.length || nextKeys.some((key, index) => key !== currentKeys[index])) {
      rowsFromProviders(providers);
    } else {
      for (const provider of providers || []) {
        if (provider?.storageKey && !drafts[provider.storageKey]) {
          setDraft(provider);
        }
      }
    }
    pruneSavedMark(providers);
  },
  { immediate: true }
);

watch(
  () => props.savingKey,
  (key) => {
    if (!key) {
      return;
    }
    delete rowErrors[key];
    if (savedKeys.value.has(key)) {
      const next = new Set(savedKeys.value);
      next.delete(key);
      savedKeys.value = next;
    }
  }
);

function markEdited(storageKey) {
  if (!savedKeys.value.has(storageKey)) {
    return;
  }
  const next = new Set(savedKeys.value);
  next.delete(storageKey);
  savedKeys.value = next;
}

function rowSaving(storageKey) {
  return props.savingKey === storageKey;
}

function rowSaved(storageKey) {
  return savedKeys.value.has(storageKey);
}

function submitRow(provider) {
  const storageKey = provider.storageKey;
  const draft = drafts[storageKey];
  if (!draft || rowSaving(storageKey)) {
    return;
  }
  const displayName = String(draft.displayName || "").trim();
  if (!displayName) {
    rowErrors[storageKey] = "名称不能为空";
    return;
  }
  delete rowErrors[storageKey];
  const rawSort = String(draft.sortOrder ?? "").trim();
  const sortOrder = rawSort === "" ? 0 : Number(rawSort);
  emit("save", {
    storageKey,
    payload: {
      storageKey,
      displayName,
      iconUrl: String(draft.iconUrl || "").trim(),
      sortOrder: Number.isFinite(sortOrder) ? Math.floor(sortOrder) : 0,
      active: Boolean(draft.active)
    }
  });
}

function setSaved(storageKey) {
  savedKeys.value = new Set([...savedKeys.value, storageKey]);
}

function setRowError(storageKey, message) {
  rowErrors[storageKey] = message || "";
}

defineExpose({ setSaved, setRowError });
</script>

<template>
  <div class="provider-config" aria-live="polite">
    <p v-if="error" class="ak-alert is-danger" role="alert">
      <AppIcon icon="alert" size="sm" />
      <span>{{ error }}</span>
    </p>

    <div v-else-if="loading" class="ak-status">
      <AppIcon icon="loader" size="sm" spin />
      <span class="ak-status-text">正在加载网盘配置...</span>
    </div>

    <div v-else-if="!providers.length" class="ak-empty provider-config__empty">
      <div class="ak-empty-icon">
        <AppIcon :icon="hasToken ? 'settings' : 'key'" size="lg" />
      </div>
      <p class="ak-empty-title">{{ hasToken ? "还没有网盘配置。" : "输入后台导入密钥后加载配置。" }}</p>
    </div>

    <div v-else class="provider-config__list">
      <form
        v-for="provider in providers"
        v-show="drafts[provider.storageKey]"
        :key="provider.storageKey"
        class="provider-config__row"
        @submit.prevent="submitRow(provider)"
      >
        <div class="provider-config__icon">
          <AppIcon :icon="(drafts[provider.storageKey]?.iconUrl || 'download')" size="md" />
        </div>

        <div class="ak-field provider-config__key">
          <span class="ak-label">key</span>
          <input
            class="ak-input is-mono"
            type="text"
            name="storageKey"
            :value="provider.storageKey"
            aria-label="key"
            readonly
          />
        </div>

        <div class="ak-field">
          <label class="ak-label" :for="`provider-name-${provider.storageKey}`">名称</label>
          <input
            :id="`provider-name-${provider.storageKey}`"
            v-model="drafts[provider.storageKey].displayName"
            class="ak-input"
            type="text"
            name="displayName"
            required
            @input="markEdited(provider.storageKey)"
          />
        </div>

        <div class="ak-field provider-config__url">
          <label class="ak-label" :for="`provider-icon-${provider.storageKey}`">icon URL</label>
          <input
            :id="`provider-icon-${provider.storageKey}`"
            v-model="drafts[provider.storageKey].iconUrl"
            class="ak-input"
            type="url"
            name="iconUrl"
            placeholder="https://example.com/icon.png"
            @input="markEdited(provider.storageKey)"
          />
        </div>

        <div class="ak-field provider-config__sort">
          <label class="ak-label" :for="`provider-sort-${provider.storageKey}`">排序</label>
          <input
            :id="`provider-sort-${provider.storageKey}`"
            v-model="drafts[provider.storageKey].sortOrder"
            class="ak-input"
            type="number"
            name="sortOrder"
            @input="markEdited(provider.storageKey)"
          />
        </div>

        <label class="provider-config__toggle">
          <input
            v-model="drafts[provider.storageKey].active"
            class="ak-switch"
            type="checkbox"
            name="active"
            @change="markEdited(provider.storageKey)"
          />
          <span class="ak-label">启用</span>
        </label>

        <div class="provider-config__actions">
          <button class="ak-btn is-secondary is-sm" type="submit" :disabled="rowSaving(provider.storageKey)">
            <AppIcon :icon="rowSaving(provider.storageKey) ? 'loader' : 'save'" size="sm" :spin="rowSaving(provider.storageKey)" />
            <span>{{ rowSaving(provider.storageKey) ? "保存中..." : "保存" }}</span>
          </button>
        </div>

        <p v-if="rowErrors[provider.storageKey]" class="provider-config__status is-error" role="alert">
          {{ rowErrors[provider.storageKey] }}
        </p>
        <p v-else-if="rowSaved(provider.storageKey)" class="provider-config__status is-saved">
          <AppIcon icon="check-circle" size="sm" />
          <span>已保存</span>
        </p>
      </form>
    </div>
  </div>
</template>

<style scoped>
.provider-config {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.provider-config__empty {
  padding: 26px 20px;
}

.provider-config__list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.provider-config__row {
  display: grid;
  grid-template-columns:
    38px
    minmax(96px, 0.7fr)
    minmax(120px, 1fr)
    minmax(180px, 1.6fr)
    76px
    auto
    auto;
  align-items: end;
  gap: 10px;
  padding: 12px;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-md);
  background: var(--ak-surface-2);
  transition: border-color var(--ak-motion-fast) ease;
}

.provider-config__row:focus-within {
  border-color: var(--ak-border-hover);
}

.provider-config__icon {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  align-self: end;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-sm);
  background: var(--ak-surface);
  color: var(--ak-primary-text);
}

.provider-config__toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: var(--ak-control-h);
  cursor: pointer;
}

.provider-config__actions {
  display: flex;
  justify-content: flex-end;
}

.provider-config__status {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: var(--ak-fs-xs);
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.provider-config__status.is-error {
  color: var(--ak-danger);
}

.provider-config__status.is-saved {
  color: var(--ak-success);
}

@media (max-width: 1099.98px) {
  .provider-config__row {
    grid-template-columns: 38px repeat(2, minmax(0, 1fr));
  }

  .provider-config__key,
  .provider-config__url,
  .provider-config__sort {
    grid-column: auto;
  }
}

@media (max-width: 767.98px) {
  .provider-config__row {
    grid-template-columns: 38px minmax(0, 1fr);
  }

  .provider-config__key,
  .provider-config__url,
  .provider-config__sort,
  .provider-config__actions {
    grid-column: 1 / -1;
  }

  .provider-config__actions {
    justify-content: flex-start;
  }
}
</style>
