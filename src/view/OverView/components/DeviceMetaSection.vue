<template>
  <section class="section">
    <div class="section-title">阈值规则</div>
    <ul class="rules">
      <li v-for="rule in allRules" :key="`${rule.label}-${rule.text}`">
        <a-tag class="rule-tag" :color="ruleColor(rule.label)" :bordered="false">
          {{ rule.label }}
        </a-tag>
        <span class="rule-text">{{ rule.text }}</span>
      </li>
    </ul>
  </section>

  <section class="section">
    <div class="section-title">数据来源</div>
    <dl class="kv">
      <dt>传感器</dt>
      <dd>{{ info.source.sensor }}</dd>
      <dt>采集节点</dt>
      <dd class="mono" :class="{ muted: !info.source.node }">{{ info.source.node ?? '—' }}</dd>
      <dt>上报频率</dt>
      <dd class="mono">{{ formatRate(info.source.rateHz) }}</dd>
      <dt>所属网关</dt>
      <dd class="mono" :class="{ muted: !state.gatewayId }">{{ state.gatewayId ?? '—' }}</dd>
      <dt>3D 绑定</dt>
      <dd class="mono" :class="{ muted: !info.binding }">
        {{ info.binding ? info.binding.root : '仅页面展示' }}
      </dd>
    </dl>
  </section>
</template>

<script setup lang="ts">
import { OFFLINE_RULE, type DeviceInfo } from '@/domain/rules'
import type { DeviceState } from '@/stores/devices'
import { formatRate } from '../deviceView'

const props = defineProps<{
  state: Readonly<DeviceState>
  info: DeviceInfo
}>()

const allRules = computed(() => [...props.info.rules, OFFLINE_RULE])

function ruleColor(label: string): string {
  if (label.includes('告警')) return 'error'
  if (label.includes('预警')) return 'warning'
  if (label.includes('恢复')) return 'success'
  return 'default'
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
  min-height: 22px;
  margin-bottom: 8px;
  font-size: 12px;
  font-weight: 600;
  color: @muted;
}

.rules {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    font-size: 12px;
    line-height: 20px;
  }

  .rule-tag {
    flex: none;
    margin: 0;
    font-size: 11px;
    line-height: 18px;
  }

  .rule-text {
    color: @text;
    overflow-wrap: anywhere;
  }
}

.kv {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr);
  gap: 6px 10px;
  margin: 0;
  font-size: 12px;

  dt {
    color: @muted;
  }

  dd {
    margin: 0;
    color: @text;
    overflow-wrap: anywhere;
  }
}

.mono {
  font-family: @mono;
}

.muted {
  color: @muted;
}
</style>
