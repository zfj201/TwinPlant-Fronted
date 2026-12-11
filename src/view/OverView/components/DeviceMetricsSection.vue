<template>
  <section class="section">
    <div class="section-title">
      <span class="title-text">实时值</span>
      <span class="title-line" />
      <span v-if="!state.online && state.value !== null" class="sub-hint">离线保留值</span>
    </div>

    <div class="metric-list">
      <div v-for="item in items" :key="item.key" class="metric-block">
        <div class="metric-label">
          <span>{{ item.label }}</span>
          <span v-if="item.derived" class="derived-hint">· 前端计算</span>
        </div>

        <div class="metric-value" :class="{ muted: !state.online || state.value === null }">
          <span>{{ item.valueText }}</span>
          <span v-if="item.unit" class="unit">{{ item.unit }}</span>
        </div>

        <div v-if="item.percent !== null" class="bar-track">
          <div class="bar-fill" :class="tone" :style="{ width: `${item.percent}%` }" />
        </div>

        <div v-if="item.extras?.length" class="extras">
          <template v-for="(extra, idx) in item.extras" :key="extra.label">
            <span v-if="idx > 0" class="sep">·</span>
            <span class="extra-label">{{ extra.label }}</span>
            <span class="extra-val mono" :class="{ danger: state.online && extra.danger }">
              {{ extra.value }}
            </span>
          </template>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { DeviceInfo } from '@/domain/rules'
import type { DeviceState } from '@/stores/devices'
import { metricItemsOf, type VisualTone } from '../deviceView'

const props = defineProps<{
  state: Readonly<DeviceState>
  info: DeviceInfo
  tone: VisualTone
}>()

const items = computed(() => metricItemsOf(props.state, props.info))
</script>

<style scoped lang="less">
.section {
  padding: 16px 20px;
}

.section-title {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 14px;

  &::before {
    flex: none;
    width: 3px;
    height: 13px;
    content: '';
    background: #1677ff;
    border-radius: 2px;
  }

  .title-text {
    flex: none;
    font-size: 13px;
    font-weight: 500;
    color: #262626;
  }

  .title-line {
    flex: 1;
    height: 1px;
    background: #f0f0f0;
  }

  .sub-hint {
    flex: none;
    font-size: 12px;
    font-weight: 400;
    color: var(--tp-muted);
  }
}

.metric-list {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.metric-label {
  font-size: 12px;
  color: var(--tp-muted);

  .derived-hint {
    margin-left: 4px;
  }
}

.metric-value {
  display: flex;
  gap: 4px;
  align-items: baseline;
  margin-top: 6px;
  font-size: 26px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  line-height: 1.25;
  color: #1f2937;

  &.muted {
    color: var(--tp-muted);
  }

  .unit {
    font-size: 18px;
    font-weight: 400;
    color: #434343;
  }
}

.bar-track {
  height: 6px;
  margin-top: 12px;
  overflow: hidden;
  background: #f0f0f0;
  border-radius: 3px;
}

.bar-fill {
  height: 100%;
  border-radius: 3px;
  transition:
    width 0.2s ease,
    background-color 0.2s ease;

  &.normal {
    background: #52c41a;
  }

  &.warn {
    background: #faad14;
  }

  &.alarm {
    background: #ff4d4f;
  }

  &.offline {
    background: #bfbfbf;
  }
}

.extras {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin-top: 10px;
  font-size: 12px;
  color: var(--tp-muted);

  .extra-val {
    color: var(--tp-text-body);

    &.danger {
      font-weight: 500;
      color: #cf1322;
    }
  }
}

.mono {
  font-family: var(--tp-mono);
}
</style>
