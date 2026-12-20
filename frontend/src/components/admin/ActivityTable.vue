<template>
  <p v-if="!safeEntries.length" class="activity-empty">暂无访问记录。</p>
  <div v-else class="ak-table-scroll">
    <table class="ak-table">
      <thead>
        <tr>
          <th scope="col">事件</th>
          <th scope="col">文件</th>
          <th scope="col">详情</th>
          <th scope="col">来源 IP</th>
          <th scope="col" class="is-right">时间</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(entry, index) in safeEntries" :key="entryKey(entry, index)">
          <td>
            <span class="ak-badge" :class="isClick(entry) ? 'is-primary' : ''">
              <span class="ak-badge-dot" aria-hidden="true" />
              <span>{{ isClick(entry) ? "点击" : "访问" }}</span>
            </span>
          </td>
          <td>
            <span class="ak-cell-strong" :title="fileTitle(entry)">{{ fileTitle(entry) }}</span>
          </td>
          <td>
            <span class="ak-cell-sub">{{ detailText(entry) }}</span>
          </td>
          <td>
            <span class="ak-mono">{{ entry.ip || "—" }}</span>
          </td>
          <td class="is-right">
            <span class="ak-cell-sub">{{ formatDateTime(entry.createdAt) }}</span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup>
import { computed } from "vue";
import { formatDateTime } from "../../utils/format.js";

const props = defineProps({
  entries: { type: Array, default: () => [] }
});

const safeEntries = computed(() => (Array.isArray(props.entries) ? props.entries : []));

function isClick(entry) {
  return entry?.event === "click";
}

function fileTitle(entry) {
  return entry?.fileTitle || entry?.fileId || "—";
}

function detailText(entry) {
  if (isClick(entry)) {
    const name = entry.linkName || entry.storageKey || "链接";
    return `点击「${name}」`;
  }
  return "打开了分享页";
}

function entryKey(entry, index) {
  return entry?.id || `${entry?.createdAt || "entry"}-${index}`;
}
</script>

<style scoped>
.activity-empty {
  margin: 0;
  padding: 28px 0;
  color: var(--ak-muted);
  font-size: 13px;
  text-align: center;
}

.ak-table td .ak-cell-strong {
  display: inline-block;
  max-width: 260px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: bottom;
}
</style>
