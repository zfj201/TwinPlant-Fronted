<template>
  <button
    type="button"
    class="device-item"
    :class="{ selected, offline: !state.online }"
    @click="emit('select', state.id)"
  >
    <span
      class="lamp-dot"
      :class="{ blink: meta.blink }"
      :style="{ backgroundColor: dotColor }"
    />
    <span class="name">{{ info.name }}</span>
    <span class="reading mono" :class="meta.tone">{{ reading }}</span>
  </button>
</template>

<script setup lang="ts">
import { deviceInfo } from '@/domain/rules'
import type { DeviceId } from '@/services/mqtt/type'
import type { DeviceState } from '@/stores/devices'
import { statusMetaOf, summaryTextOf } from '../deviceView'

const props = defineProps<{
  state: Readonly<DeviceState>
  selected: boolean
}>()

const emit = defineEmits<{
  select: [id: DeviceId]
}>()

const info = computed(() => deviceInfo(props.state.id))
const meta = computed(() => statusMetaOf(props.state))
const reading = computed(() => summaryTextOf(props.state))

// 参考稿柔和标准色圆点
const dotColor = computed(() => {
  if (!props.state.online) return '#bfbfbf'
  if (props.state.level === 'alarm') return '#ff4d4f'
  if (props.state.level === 'warn') return '#faad14'
  return '#52c41a'
})
</script>

<style scoped lang="less">
.device-item {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
  height: 36px;
  padding: 0 10px;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: none;
  border-radius: 6px;
  transition: background 0.15s ease;

  &:hover {
    background: #f5f5f5;
  }

  &.selected {
    background: #e6f4ff;

    .name {
      font-weight: 500;
      color: #111827;
    }
  }

  &.offline {
    .name {
      color: #8c8c8c;
    }
  }

  .lamp-dot {
    flex: none;
    width: 6px;
    height: 6px;
    border-radius: 50%;

    &.blink {
      animation: lamp-blink 0.55s steps(2, start) infinite;
    }
  }

  .name {
    overflow: hidden;
    font-size: 13px;
    color: var(--tp-text);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .reading {
    flex: none;
    margin-left: auto;
    font-size: 12.5px;
    font-variant-numeric: tabular-nums;
    color: var(--tp-muted);

    &.normal {
      color: #389e0d;
    }

    &.warn {
      color: #d48806;
    }

    &.alarm {
      color: #cf1322;
    }

    &.offline {
      color: #8c8c8c;
    }
  }

  .mono {
    font-family: var(--tp-mono);
  }
}

@keyframes lamp-blink {
  50% {
    opacity: 0.2;
  }
}
</style>
