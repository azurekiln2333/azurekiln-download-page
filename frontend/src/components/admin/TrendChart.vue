<template>
  <p v-if="!daily.length" class="trend-empty">暂无统计数据。</p>
  <div v-else class="trend" role="img" :aria-label="ariaLabel">
    <div v-for="day in normalized" :key="day.date" class="trend-bar" :title="day.title">
      <div class="trend-stack">
        <span
          v-if="day.total"
          class="trend-fill is-click"
          :style="{ height: `${day.clickHeight}%` }"
        />
        <span
          v-if="day.total"
          class="trend-fill is-view"
          :style="{ height: `${day.viewHeight}%` }"
        />
        <span v-else class="trend-fill is-empty" />
      </div>
      <span class="trend-day">{{ day.label }}</span>
    </div>
  </div>
</template>

<script setup>
import { computed } from "vue";

const props = defineProps({
  daily: { type: Array, default: () => [] }
});

const normalized = computed(() => {
  const days = Array.isArray(props.daily) ? props.daily : [];
  const max = Math.max(
    1,
    ...days.map((day) => Number(day?.views || 0) + Number(day?.clicks || 0))
  );
  return days.map((day) => {
    const views = Number(day?.views || 0);
    const clicks = Number(day?.clicks || 0);
    const total = views + clicks;
    const height = total ? Math.max(8, Math.round((total / max) * 100)) : 6;
    const clickHeight = total
      ? Math.max(total > views ? 8 : 0, Math.round((clicks / total) * height))
      : 0;
    const viewHeight = Math.max(0, height - clickHeight);
    const date = String(day?.date || "");
    return {
      date,
      label: date.slice(5),
      total,
      clickHeight,
      viewHeight,
      title: `${date}：访问 ${views} 次 / 点击 ${clicks} 次`
    };
  });
});

const ariaLabel = computed(() => {
  return normalized.value
    .map((day) => day.title)
    .join("；");
});
</script>

<style scoped>
.trend-empty {
  margin: 0;
  padding: 28px 0;
  color: var(--ak-muted);
  font-size: 13px;
  text-align: center;
}

.trend {
  display: flex;
  align-items: flex-end;
  gap: 6px;
  height: 168px;
  min-width: 0;
  padding: 8px 2px 0;
}

.trend-bar {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  min-width: 0;
  height: 100%;
  justify-content: flex-end;
}

.trend-stack {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  justify-content: flex-end;
  width: 100%;
  max-width: 34px;
  min-height: 0;
  overflow: hidden;
  border-radius: var(--ak-radius-xs);
  background: var(--ak-chart-track);
}

.trend-fill {
  display: block;
  width: 100%;
}

.trend-fill.is-click {
  background: var(--ak-chart-sky);
}

.trend-fill.is-view {
  background: var(--ak-chart-primary);
}

.trend-fill.is-empty {
  height: 100%;
  background: var(--ak-chart-track);
}

.trend-day {
  color: var(--ak-muted);
  font-family: var(--ak-font-mono);
  font-size: 10.5px;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  white-space: nowrap;
}

@media (max-width: 767.98px) {
  .trend {
    gap: 3px;
    height: 140px;
  }

  .trend-day {
    font-size: 9.5px;
  }
}
</style>
