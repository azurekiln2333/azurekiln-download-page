<template>
  <div class="overview">
    <section class="overview-stats" aria-label="统计摘要">
      <article v-for="item in summaryCards" :key="item.label" class="ak-card overview-stat">
        <div class="overview-stat-head">
          <span class="overview-stat-icon" aria-hidden="true">
            <AppIcon :icon="item.icon" />
          </span>
          <span class="overview-stat-label">{{ item.label }}</span>
        </div>
        <span class="overview-stat-value ak-mono">{{ formatNumber(item.value) }}</span>
        <dl class="overview-stat-details">
          <div v-for="detail in item.details" :key="detail.label">
            <dt>{{ detail.label }}</dt>
            <dd>{{ detail.value }}</dd>
          </div>
        </dl>
      </article>
    </section>

    <section class="ak-card">
      <div class="ak-card-head">
        <div class="overview-card-title">
          <h2 class="ak-card-title">近 14 天趋势</h2>
          <p class="overview-card-sub">每天的访问与链接点击量</p>
        </div>
        <div class="overview-legend" aria-hidden="true">
          <span class="overview-legend-item">
            <i class="overview-swatch is-view" />访问
          </span>
          <span class="overview-legend-item">
            <i class="overview-swatch is-click" />点击
          </span>
        </div>
      </div>
      <div class="ak-card-body">
        <TrendChart :daily="daily" />
      </div>
    </section>

    <section class="ak-card overview-recent">
      <div class="ak-card-head">
        <div class="overview-card-title">
          <h2 class="ak-card-title">最近动态</h2>
          <p class="overview-card-sub">最新的访问与点击记录</p>
        </div>
        <button class="ak-link" type="button" @click="navigateAdminPage('activity')">
          <span>查看全部</span>
          <AppIcon icon="chevron-right" size="sm" />
        </button>
      </div>
      <ActivityTable :entries="recent.slice(0, 8)" />
    </section>
  </div>
</template>

<script setup>
import { computed } from "vue";
import AppIcon from "../../components/AppIcon.vue";
import ActivityTable from "../../components/admin/ActivityTable.vue";
import TrendChart from "../../components/admin/TrendChart.vue";
import { adminState, navigateAdminPage } from "../../composables/useAdminStore.js";

const stats = computed(() => adminState.stats || {});
const totals = computed(() => stats.value.totals || {});
const daily = computed(() => stats.value.daily || []);
const recent = computed(() => stats.value.recent || []);

const linkTotal = computed(() =>
  adminState.files.reduce((sum, file) => sum + Number(file?.storageCount || 0), 0)
);
const activeLinks = computed(() =>
  adminState.files.reduce(
    (sum, file) => sum + Number(file?.activeStorageCount ?? file?.storageCount ?? 0),
    0
  )
);
const coveredFiles = computed(
  () => adminState.files.filter((file) => Number(file?.storageCount || 0) > 0).length
);
const inactiveFiles = computed(() =>
  Math.max(0, Number(totals.value.files ?? 0) - Number(totals.value.activeFiles ?? 0))
);

const summaryCards = computed(() => [
  {
    icon: "folder",
    label: "分享文件总数",
    value: totals.value.files,
    details: [
      { label: "启用中", value: `${totals.value.activeFiles ?? 0} 个` },
      { label: "已停用", value: `${inactiveFiles.value} 个` }
    ]
  },
  {
    icon: "eye",
    label: "页面访问量",
    value: totals.value.views,
    details: [
      { label: "今日", value: `${totals.value.todayViews ?? 0} 次` },
      { label: "独立 IP", value: `${totals.value.visitors ?? 0} 个` }
    ]
  },
  {
    icon: "activity",
    label: "链接点击量",
    value: totals.value.clicks,
    details: [
      { label: "今日", value: `${totals.value.todayClicks ?? 0} 次` },
      { label: "今日访客 IP", value: `${totals.value.todayVisitors ?? 0} 个` }
    ]
  },
  {
    icon: "link",
    label: "存储链接总数",
    value: linkTotal.value,
    details: [
      { label: "启用中", value: `${activeLinks.value} 条` },
      { label: "覆盖文件", value: `${coveredFiles.value} 个` }
    ]
  }
]);

function formatNumber(value) {
  return Number(value || 0).toLocaleString("zh-CN");
}
</script>

<style scoped>
.overview {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}
.overview-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  min-width: 0;
}

.overview-stat {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  padding: 14px 16px;
}

.overview-stat-head {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.overview-stat-icon {
  display: inline-flex;
  flex: none;
  color: var(--ak-faint);
  font-size: 15px;
}

.overview-stat-label {
  min-width: 0;
  overflow: hidden;
  color: var(--ak-muted);
  font-size: var(--ak-fs-small);
  font-weight: 550;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.overview-stat-value {
  color: var(--ak-ink);
  font-size: 24px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  line-height: 1.15;
}

.overview-stat-details {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 18px;
  margin: 0;
  padding-top: 10px;
  border-top: 1px solid var(--ak-border);
}

.overview-stat-details > div {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
}

.overview-stat-details dt {
  color: var(--ak-faint);
  font-size: 11.5px;
  white-space: nowrap;
}

.overview-stat-details dd {
  margin: 0;
  color: var(--ak-ink-2);
  font-size: var(--ak-fs-small);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.overview-card-title {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.overview-card-sub {
  color: var(--ak-muted);
  font-size: var(--ak-fs-xs);
  line-height: 1.5;
}

.overview-legend {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  color: var(--ak-muted);
  font-size: var(--ak-fs-xs);
}

.overview-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}

.overview-swatch {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 2px;
}

.overview-swatch.is-view {
  background: var(--ak-chart-primary);
}

.overview-swatch.is-click {
  background: var(--ak-chart-sky);
}

@media (max-width: 1279.98px) {
  .overview-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 639.98px) {
  .overview-stats {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
