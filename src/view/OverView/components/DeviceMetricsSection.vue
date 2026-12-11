<template>
  <section class="section">
    <div class="section-title">
      <span>实时指标</span>
      <span v-if="!state.online && state.value !== null" class="frozen-hint">离线保留值</span>
    </div>

    <div class="metric-list">
      <div
        v-for="item in items"
        :key="item.key"
        class="metric-card"
        :class="{ offline: !state.online, alert: state.online && item.alert }"
      >
        <div class="metric-head">
          <span class="label">{{ item.label }}</span>
          <span v-if="item.derived" class="derived-tag">前端计算</span>
        </div>

        <div class="metric-value mono" :class="valueClass(item)">
          <span>{{ item.valueText }}</span>
          <span v-if="item.unit" class="unit">{{ item.unit }}</span>
        </div>

        <div v-if="item.percent !== null" class="bar-track">
          <div class="bar-fill" :class="tone" :style="{ width: `${item.percent}%` }" />
        </div>

        <div v-if="item.extras?.length" class="extras">
          <div v-for="extra in item.extras" :key="extra.label" class="extra-item">
            <span class="extra-label">{{ extra.label }}</span>
            <span class="extra-value mono" :class="{ danger: state.online && extra.danger }">
              {{ extra.value }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { DeviceInfo } from '@/domain/rules'
import type { DeviceState } from '@/stores/devices'
import { metricItemsOf, type MetricCardItem, type VisualTone } from '../deviceView'

const props = defineProps<{
  state: Readonly<DeviceState>
  info: DeviceInfo
  tone: VisualTone
}>()

const items = computed(() => metricItemsOf(props.state, props.info))

function valueClass(item: MetricCardItem): string {
  if (props.state.value === null || !props.state.online) return 'muted'
  if (item.alert || props.tone === 'alarm') return 'alarm'
  if (props.tone === 'warn') return 'warn'
  return ''
}
</script>

<style scoped lang="less">
@border: rgba(5, 5, 5, 0.06);
@text: rgba(0, 0, 0, 0.88);
@muted: rgba(0, 0, 0, 0.45);
@mono: ui-monospace, 'Cascadia Mono', Consolas, SFMono-Regular, Menlo, monospace;

.section {
  padding: 12px 16px;
  border-bottom: 1px solid @border;
}

.section-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 22px;
  margin-bottom: 8px;
  font-size: 12px;
  font-weight: 600;
  color: @muted;

  .frozen-hint {
    font-size: 11px;
    font-weight: 400;
    color: @muted;
  }
}

.metric-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.metric-card {
  padding: 10px 12px;
  background: #fafafa;
  border: 1px solid @border;
  border-radius: 6px;

  &.alert {
    background: #fff2f0;
    border-color: #ffccc7;
  }

  &.offline {
    opacity: 0.82;
  }
}

.metric-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: @muted;
}

.derived-tag {
  padding: 0 5px;
  font-size: 10px;
  line-height: 16px;
  color: @muted;
  background: rgba(0, 0, 0, 0.04);
  border-radius: 3px;
}

.metric-value {
  display: flex;
  gap: 4px;
  align-items: baseline;
  margin-top: 4px;
  font-size: 22px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1.25;
  color: @text;

  &.muted {
    color: @muted;
  }

  &.alarm {
    color: #cf1322;
  }

  &.warn {
    color: #d48806;
  }

  .unit {
    font-size: 12px;
    font-weight: 400;
    color: @muted;
  }
}

.bar-track {
  height: 5px;
  margin-top: 8px;
  overflow: hidden;
  background: rgba(0, 0, 0, 0.06);
  border-radius: 3px;
}

.bar-fill {
  height: 100%;
  border-radius: 3px;
  transition: width 0.2s ease, background-color 0.2s ease;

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
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid @border;
}

.extra-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.extra-label {
  font-size: 11px;
  color: @muted;
}

.extra-value {
  font-size: 12px;
  font-weight: 500;
  color: @text;

  &.danger {
    color: #cf1322;
  }
}

.mono {
  font-family: @mono;
}
</style>
