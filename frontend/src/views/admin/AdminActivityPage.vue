<template>
  <section class="ak-card">
    <div class="ak-card-head">
      <div class="activity-title">
        <h2 class="ak-card-title">最近 {{ recent.length }} 条记录</h2>
        <p class="activity-sub">{{ viewCount }} 次访问 · {{ clickCount }} 次点击</p>
      </div>
      <div class="ak-segmented" role="group" aria-label="按事件筛选">
        <button
          v-for="option in filters"
          :key="option.value"
          type="button"
          :class="{ 'is-active': adminState.activityFilter === option.value }"
          :aria-pressed="adminState.activityFilter === option.value"
          @click="selectFilter(option.value)"
        >
          {{ option.label }} ({{ option.count }})
        </button>
      </div>
    </div>
    <ActivityTable :entries="visible" />
  </section>
</template>

<script setup>
import { computed } from "vue";
import ActivityTable from "../../components/admin/ActivityTable.vue";
import { adminState, navigateAdminPage } from "../../composables/useAdminStore.js";

const recent = computed(() => adminState.stats?.recent || []);

const clickCount = computed(() => recent.value.filter((entry) => entry?.event === "click").length);
const viewCount = computed(() => recent.value.length - clickCount.value);

const filters = computed(() => [
  { value: "all", label: "全部", count: recent.value.length },
  { value: "view", label: "访问", count: viewCount.value },
  { value: "click", label: "点击", count: clickCount.value }
]);

const visible = computed(() => {
  const filter = adminState.activityFilter;
  if (filter === "view" || filter === "click") {
    return recent.value.filter((entry) => entry?.event === filter);
  }
  return recent.value;
});

function selectFilter(value) {
  navigateAdminPage("activity", value === "all" ? "" : `filter=${value}`);
}
</script>

<style scoped>
.activity-title {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.activity-sub {
  color: var(--ak-muted);
  font-size: var(--ak-fs-xs);
  line-height: 1.5;
}
</style>
