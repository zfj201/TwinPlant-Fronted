<template>
  <section class="section">
    <div class="section-title">阈值规则</div>
    <ul class="lines">
      <li v-for="rule in allRules" :key="`${rule.label}-${rule.text}`">
        <span class="rule-label">{{ rule.label }}：</span>
        <span class="line-val">{{ rule.text }}</span>
      </li>
    </ul>
  </section>

  <section class="section">
    <div class="section-title">数据源</div>
    <ul class="lines">
      <li>
        <span class="src-label">传感器：</span>
        <span class="line-val">{{ info.source.sensor }}</span>
      </li>
      <li>
        <span class="src-label">采集节点：</span>
        <span class="line-val mono">{{ info.source.node ?? '—' }}</span>
      </li>
      <li>
        <span class="src-label">上报频率：</span>
        <span class="line-val mono">{{ formatRate(info.source.rateHz) }}</span>
      </li>
      <li>
        <span class="src-label">最后更新：</span>
        <span class="line-val mono">{{ state.lastSeen ? formatClock(state.lastSeen) : '—' }}</span>
      </li>
      <li>
        <span class="src-label">所属网关：</span>
        <span class="line-val mono">{{ state.gatewayId ?? '—' }}</span>
      </li>
      <li>
        <span class="src-label">3D 绑定：</span>
        <span class="line-val mono">
          {{ info.binding ? `${info.binding.root} / ${info.binding.lamp}` : '仅页面展示' }}
        </span>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { OFFLINE_RULE, type DeviceInfo } from '@/domain/rules'
import type { DeviceState } from '@/stores/devices'
import { formatClock } from '@/utils/format'
import { formatRate } from '../deviceView'

const props = defineProps<{
  state: Readonly<DeviceState>
  info: DeviceInfo
}>()

const allRules = computed(() => [...props.info.rules, OFFLINE_RULE])
</script>

<style scoped lang="less">
.section {
  padding: 14px 20px;
}

.section-title {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 12px;
  font-size: 13px;
  font-weight: 500;
  color: #262626;

  &::before {
    flex: none;
    width: 3px;
    height: 13px;
    content: '';
    background: #1677ff;
    border-radius: 2px;
  }

  &::after {
    flex: 1;
    height: 1px;
    content: '';
    background: #f0f0f0;
  }
}

.lines {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 13px;
  line-height: 1.55;

  li {
    overflow-wrap: anywhere;
  }

  .rule-label,
  .src-label {
    color: var(--tp-muted);
  }

  .line-val {
    color: var(--tp-text-body);
  }
}

.mono {
  font-family: var(--tp-mono);
}
</style>
